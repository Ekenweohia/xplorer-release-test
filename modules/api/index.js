const os = require('os');
const fetch = require('node-fetch');
const keytar = require('keytar');
const { machineIdSync } = require('node-machine-id');
const fs = require('fs').promises;
const path = require('path');
const APPDATA = process.env.APPDATA || (os.homedir() + '/AppData/Roaming');
const SCHEDULE_DIR = path.join(APPDATA, 'LockdownBrowser');
const SCHEDULE_PATH = path.join(SCHEDULE_DIR, 'schedule.json');

const KEYTAR_SERVICE = 'SparkXplorer';
const API_TOKEN = 'apiToken';
const LOGGED_IN_USER = 'loggedInUser'
const DEVICE_ID = machineIdSync()
const API_BASE_URL = process.env.XPLORER_API_BASE_URL || 'https://api.sparkbridges.com/staging/api/v1/';
const REGISTER_DEVICE_URL = `${API_BASE_URL}devices`;
const LOGGEDIN_USER_URL = `${API_BASE_URL}users/me`;
const DEVICE_COMMAND_URL = `${API_BASE_URL}devices/commands`;
const GET_CONFIG_URL = `${API_BASE_URL}devices/settings`;

let apiToken = null;

async function getApiToken() {
  return await keytar.getPassword(KEYTAR_SERVICE, API_TOKEN);
}

async function getLoggedInUser() {
  const user = await keytar.getPassword(KEYTAR_SERVICE, LOGGED_IN_USER);
  return JSON.parse(user);
}

async function saveDeviceId(deviceId) {
    await keytar.setPassword(KEYTAR_SERVICE, DEVICE_ID, deviceId);
}

async function getDeviceId() {
    await keytar.getPassword(KEYTAR_SERVICE, DEVICE_ID);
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
  const deviceId = 2 //await getDeviceId()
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
  const roles = user?.data?.roles ?? [];
  const scholarId = 45 // user?.data?.scholar?.id;

  if(!Array.isArray(roles)){ // TODO: Replace with actual role check roles.includes('scholar')
    return false
  }

  if(!scholarId){
    return false
  }
  const scholarSettings = await fetchDeviceConfig(scholarId);

  if(!scholarSettings || !scholarSettings.data){
    return false
  }
  const usageSettings = scholarSettings.data.find(setting => setting.type == 'usage_period')

  if(usageSettings.type === 'usage_period'){
    apiManager.saveUsageHoursSettingsToJSONFile(usageSettings.value.from, usageSettings.value.to)
  }

  if(usageSettings.type === 'shutdown'){
    // make the kill button visible
  }
}

async function saveUsageHoursSettingsToJSONFile(startHour, endHour) {
  await createUsageHoursFile()
  const currentSetting = await fetchUsageHoursSettingFromFile();

  const timeScheduled = calculateScheduledHours(startHour, endHour);
  const timeUsed = currentSetting?.timeUsed ?? 0;

  const schedule = { startHour, endHour, timeUsed, timeScheduled };

  try {
    await fs.writeFile(SCHEDULE_PATH, JSON.stringify(schedule, null, 2));
    console.log("Schedule saved:", schedule);
  } catch (err) {
    console.error("Failed saving schedule:", err);
  }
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
