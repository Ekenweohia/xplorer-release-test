const os = require('os');
const fetch = require('node-fetch');
const keytar = require('keytar');
const { machineIdSync } = require('node-machine-id');
const fs = require('fs');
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


async function fetchDeviceConfig(scholarId) {
  const token = await getApiToken()
  const response = await fetch(`${GET_CONFIG_URL}/${scholarId}`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  return response.json();
}

function saveUsageHoursSettingsToJSONFile(startHour, endHour) {
  console.log("Saving usage hours to JSON file:", startHour, endHour);
    const currentSetting = fetchUsageHoursSettingFromFile()

  let timeScheduled = endHour - startHour
    let timeUsed = currentSetting ? currentSetting.timeUsed : 0; 

    const schedule = { timeUsed, timeScheduled };

   if (!fs.existsSync(SCHEDULE_PATH)){
      fs.writeFileSync(SCHEDULE_PATH, JSON.stringify(schedule));
   }
  
}

function fetchUsageHoursSettingFromFile() {
  try {
    if (!fs.existsSync(SCHEDULE_PATH)) return {};
    const raw = fs.readFileSync(SCHEDULE_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('[Watchdog] Failed reading schedule:', err);
    return null;
  }
}

module.exports = {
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
