const os = require('os');
const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');
const { app } = require('electron');

const TOKEN_FILE = path.join(app.getPath('userData'), 'access-token.txt');
const API_TOKEN_FILE = path.join(app.getPath('userData'), 'api-token.txt');

const API_BASE_URL = 'https://api.sparkbridges.com/staging/api/v1/';
const REGISTER_DEVICE_URL = `${API_BASE_URL}devices`;
const LOGGEDIN_USER_URL = `${API_BASE_URL}users/me`;
const GET_CONFIG_URL = `${API_BASE_URL}devices/settings`;

let apiToken = null;


function initialize() {
  //console.log('Loading API token from:', API_TOKEN_FILE);
  try {
    apiToken = fs.existsSync(API_TOKEN_FILE) 
      ? fs.readFileSync(API_TOKEN_FILE, 'utf8').trim()
      : null;
  } catch (error) {
    console.error('Error loading API token:', error);
  }
}

function getApiToken() {
  return apiToken;
}

function setApiToken(token) {
  if (!token || typeof token !== 'string' || token.length < 5) {
  //  console.warn('⚠️ Invalid API token provided, ignoring.');
    return false;
  }

  apiToken = token;
  try {
    fs.writeFileSync(API_TOKEN_FILE, token);
   // console.log('✅ API Token saved to:', API_TOKEN_FILE);
    return true;
  } catch (error) {
    //console.error('Error saving API token:', error);
    return false;
  }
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
  const response = await fetch(LOGGEDIN_USER_URL, {
    headers: { 'Authorization': `Bearer ${apiToken}` },
  });
  return response.json();
}


async function fetchDeviceConfig(scholarId) {
  const response = await fetch(`${GET_CONFIG_URL}/${scholarId}`, {
    headers: { 'Authorization': `Bearer ${apiToken}` },
  });
  return response.json();
}


function setupRequestMonitoring(session) {
  //console.log('🔍 Setting up request monitoring for token capture...');

  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    try {
      const { pathname } = new URL(details.url);
      if (pathname === "/xplorer/api/v1/users/me") {
        const authHeader = details.requestHeaders['Authorization'];
        if (authHeader) {
          const token = authHeader.split(" ")[1];
          if (token) {
            console.log("🔑 Captured API Token:", token);
            setApiToken(token);
          }
        }
      }
    } catch (err) {
      //console.error('Request monitoring error:', err);
    } finally {
      callback({ requestHeaders: details.requestHeaders });
    }
  });
}

module.exports = {
  initialize,
  getApiToken,
  setApiToken,
  registerDevice,
  getLoggedInUser,
  fetchDeviceConfig,
  setupRequestMonitoring
};
