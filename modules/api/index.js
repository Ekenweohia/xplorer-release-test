const os = require('os');
const fetch = require('node-fetch');
const keytar = require('keytar');
const { machineIdSync } = require('node-machine-id');
const fs = require('fs').promises;
const path = require('path');
const APPDATA = process.env.APPDATA || (os.homedir() + '/AppData/Roaming');
const SCHEDULE_DIR = path.join(APPDATA, 'LockdownBrowser');
const SCHEDULE_PATH = path.join(SCHEDULE_DIR, 'schedule.json');
const {showKillButtonNow} = require('../killButtonManager')
const {getMainWindow} = require('../windowManager')
const KEYTAR_SERVICE = 'SparkXplorer';
const API_TOKEN = 'apiToken';
const LOGGED_IN_USER = 'loggedInUser'
const DEVICE_ID = machineIdSync()
const API_BASE_URL = process.env.XPLORER_API_BASE_URL || 'https://api.sparkbridges.com/staging/api/v1/';
const REGISTER_DEVICE_URL = `${API_BASE_URL}devices`;
const LOGGEDIN_USER_URL = `${API_BASE_URL}users/me`;
const DEVICE_COMMAND_URL = `${API_BASE_URL}devices/commands`;
const GET_CONFIG_URL = `${API_BASE_URL}devices/settings`;
const {scheduler} = require('../scheduler')
const {startCountdown} = require("../countdown")

async function getApiToken() {
  return await keytar.getPassword(KEYTAR_SERVICE, API_TOKEN);
}
async function getLoggedInUser() {
  const user = await keytar.getPassword(KEYTAR_SERVICE, LOGGED_IN_USER);
  return JSON.parse(user);
}
async function saveDeviceId(deviceId) {
    await keytar.setPassword(KEYTAR_SERVICE, DEVICE_ID, JSON.stringify(deviceId));
}
async function getDeviceId() {
    const deviceId = await keytar.getPassword(KEYTAR_SERVICE, DEVICE_ID);
    return JSON.parse(deviceId);
}
async function saveApiToken(token) {
    await keytar.setPassword(KEYTAR_SERVICE, API_TOKEN, token);
}
async function saveLoggedInUser(user) {  
    await keytar.setPassword(KEYTAR_SERVICE, LOGGED_IN_USER , JSON.stringify(user));
}
async function registerDevice(deviceId = machineIdSync(), deviceName = os.hostname()) {  
  const token = await getApiToken()
  if (!token) throw new Error('API token missing. Cannot register device.');
  const payload = {
    machine_id: deviceId,
    name: deviceName || os.hostname(),
  };
  const response = await fetch(REGISTER_DEVICE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    console.log(`Device registration failed [${response.status}]: ${errorText}`);
  }
  return response.json();
}
async function updateDeviceCommandToSuccessful(deviceId, deviceCommandId) {  
  const token = await getApiToken()
  if (!token) throw new Error('API token missing. Cannot update device command.');
  if (!deviceId) throw new Error('device id missing. Cannot update device command.');
  if (!deviceCommandId) throw new Error('device command id missing. Cannot update device command.');
  const payload = {
    device_id: deviceId,
    device_command_id: deviceCommandId,
    status: "successful"
  };
  console.log(payload);
  const response = await fetch(DEVICE_COMMAND_URL, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    console.log(`Device command update failed [${response.status}]: ${errorText}`);
  }
  return response.json();
}
async function fetchLoggedInUser() {
  const token = await getApiToken()
  console.log(token);
  
  const response = await fetch(LOGGEDIN_USER_URL, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  })
  return response.json();
}
async function fetchPendingDeviceCommands() {
  const token = await getApiToken()
  const deviceId = await getDeviceId()
  console.log('deviceId', deviceId, `${DEVICE_COMMAND_URL}?device_id=${deviceId}`);
  
  if(!deviceId || !token){
    return false
  }
  const response = await fetch(`${DEVICE_COMMAND_URL}?device_id=${deviceId}`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  })
  return response.json();
}
async function fetchDeviceConfig(scholarId) {
  const token = await getApiToken()
  const response = await fetch(`${GET_CONFIG_URL}/${scholarId}`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  return response.json();
}
async function processDeviceSettings(user) {
  const roles = user?.roles ?? [];
  const scholarId = user?.scholar?.id;
  console.log(roles);
  
  if(!Array.isArray(roles)){
    return false
  }
console.log(scholarId);
  if(!scholarId){
    return false
  }
  const scholarSettings = await fetchDeviceConfig(scholarId);
  if(!scholarSettings || !scholarSettings.data){
    return false
  }
  const usageSettings = scholarSettings.data.find(setting => setting.type == 'usage_period')
  const shutdownSettings = scholarSettings.data.find(setting => setting.type == 'lockdown')
  console.log(usageSettings);
  
  if(usageSettings){
    console.log("usage_period settings2", usageSettings);
      console.log("Starting countdown", usageSettings.value.from, usageSettings.value.to);
    const win = getMainWindow()
    const schedulerStartTime = usageSettings.value.from.toString()
    console.log(schedulerStartTime, "schedulerStartTime");
        scheduler.appStartup(schedulerStartTime, "00"); 

    startCountdown(win, usageSettings.value.from, usageSettings.value.to ); 
    await saveUsageHoursSettingsToJSONFile(usageSettings.value.from, usageSettings.value.to)
    await updateUsageTimeConfig(2000)
  }
  if(shutdownSettings){
    const win = getMainWindow();
    showKillButtonNow(win);
  }
}

async function updateUsagePeriodConfig(newStart, newEnd) {
  console.log("Updating usage hours to:", { newStart, newEnd });
  try {
    // Read current file
    const currentSetting = await fetchUsageHoursSettingFromFile()    
    console.log("Current JSON:", currentSetting);

    const newConfigData = {
      startTime: newStart,
      endTime: newEnd
    }
    // Write back to file
    await fs.writeFile(SCHEDULE_PATH, JSON.stringify(newConfigData, null, 2), "utf-8");
    console.log("Updated JSON:", currentSetting);
  } catch (err) {
    console.error("Error updating file:", err);
  }
}

async function updateUsageTimeConfig(usedTime) {
  console.log("Updating usage hours to:", usedTime);
  try {
    // Read current file
    const currentSetting = await fetchUsageHoursSettingFromFile()
    console.log(currentSetting);

    const newConfigData = {
      startTime: currentSetting.startTime,
      endTime: currentSetting.endTime,
      usedTime
    }
    console.log(newConfigData);
    
    // Write back to file
    await fs.writeFile(SCHEDULE_PATH, JSON.stringify(newConfigData, null, 2), "utf-8");
    console.log("Updated JSON:", currentSetting);
  } catch (err) {
    console.error("Error updating file:", err);
  }
}

async function saveUsageHoursSettingsToJSONFile(startHour, endHour) {
  console.log(SCHEDULE_PATH);
  
  console.log("Saving usage hours to file:", { startHour, endHour });
  await createUsageHoursFile()
  console.log("usage hours cheated");
  await updateUsagePeriodConfig(startHour, endHour)
}

async function fetchUsageHoursSettingFromFile() {
  try {
    const raw = await fs.readFile(SCHEDULE_PATH, 'utf8');    
    return JSON.parse(raw);
  } catch (err) {
    console.error('[Watchdog] Failed reading schedule:', err);
    return null;
  }
}
async function createUsageHoursFile() {
  try {
    // Ensure schedule directory exists
    await fs.mkdir(SCHEDULE_DIR, { recursive: true });
    // Check if schedule.json already exists
    try {
      await fs.access(SCHEDULE_PATH); // throws if not found
    } catch {
      // If it doesn't exist, create it with an empty object
      await fs.writeFile(SCHEDULE_PATH, JSON.stringify({}, null, 2), 'utf8');
      console.log('Created new usage hours file at:', SCHEDULE_PATH);
    }
  } catch (err) {
    console.error('Error occurred while creating schedule file:', err);
    return null;
  }
}

function calculateScheduledHours(startHour, endHour) {
  // Handles midnight wrap-around too
  if (endHour >= startHour) {
    return endHour - startHour;
  }
  return (24 - startHour) + endHour;
}

module.exports = {
  fetchPendingDeviceCommands,
  updateDeviceCommandToSuccessful,
  getDeviceId,
  processDeviceSettings,
  fetchLoggedInUser,
  getLoggedInUser,
  saveDeviceId,
  getApiToken,
  saveApiToken,
  registerDevice,
  getLoggedInUser,
  saveLoggedInUser,
  fetchDeviceConfig,
  saveUsageHoursSettingsToJSONFile,
  fetchUsageHoursSettingFromFile
};