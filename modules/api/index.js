const os = require('os');
const fetch = require('node-fetch');
const keytar = require('keytar');

const KEYTAR_SERVICE = 'SparkXplorer';
const API_TOKEN = 'apiToken';
const LOGGED_IN_USER = 'loggedInUser'

const API_BASE_URL = process.env.XPLORER_API_BASE_URL || 'https://api.sparkbridges.com/staging/api/v1/';
const REGISTER_DEVICE_URL = `${API_BASE_URL}devices`;
const LOGGEDIN_USER_URL = `${API_BASE_URL}users/me`;
const GET_CONFIG_URL = `${API_BASE_URL}devices/settings`;

let apiToken = null;

async function getApiToken() {
  return await keytar.getPassword(KEYTAR_SERVICE, API_TOKEN);
}

async function saveApiToken(token) {
    await keytar.setPassword(KEYTAR_SERVICE, API_TOKEN, token);
}

async function saveLoggedInUser(user) {
    await keytar.setPassword(KEYTAR_SERVICE, LOGGED_IN_USER , user);
}

async function registerDevice(deviceId, deviceName = os.hostname()) {
  if (!apiToken) throw new Error('API token missing. Cannot register device.');

  const payload = {
    machine_id: deviceId,
    name: deviceName || os.hostname(),
  };

  console.log('📡 Registering device with payload:', payload);

  const response = await fetch(REGISTER_DEVICE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiToken}`
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Device registration failed [${response.status}]: ${errorText}`);
  }

  return response.json();
}


async function getLoggedInUser() {
  const token = await getApiToken()
  const response = await fetch(LOGGEDIN_USER_URL, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  })


  console.log('🔑 Captured from logged in user', response);
  
  return response.json();
}


async function fetchDeviceConfig(scholarId) {
  const response = await fetch(`${GET_CONFIG_URL}/${scholarId}`, {
    headers: { 'Authorization': `Bearer ${apiToken}` },
  });
  return response.json();
}

module.exports = {
  getApiToken,
  saveApiToken,
  registerDevice,
  getLoggedInUser,
  saveLoggedInUser,
  fetchDeviceConfig
};
