const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { machineIdSync } = require('node-machine-id');

const ID_FILE = path.join(app.getPath('userData'), 'device-id.txt');
const CONFIG_FILE = path.join(app.getPath('userData'), 'device-config.json');

let deviceId;
let deviceName = os.hostname();
let deviceConfig = {
  deviceName: `SparkXplorer-${deviceId ? deviceId.slice(-6) : 'default'}`,
  startupTime: '08:00',
  shutdownTime: '18:00',
  autoShutdown: true,
  autoStartup: false,
  lastUpdated: null
};

function initialize() {
 // console.log('Loading device ID from:', ID_FILE);

  try {
    if (fs.existsSync(ID_FILE)) {
      const savedData = fs.readFileSync(ID_FILE, "utf8");
      try {
        const parsed = JSON.parse(savedData);
        deviceId = parsed.deviceId || parsed;
        deviceName = parsed.deviceName || os.hostname();
      } catch {
        deviceId = savedData.trim();
      }
    } else {
      deviceId = machineIdSync();
      saveDeviceId();
    }
  } catch (error) {
    //console.error("Error loading device ID:", error);
    deviceId = `fallback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    saveDeviceId();
  }

  //console.log('Loading device config from:', CONFIG_FILE);
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const savedConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      deviceConfig = { ...deviceConfig, ...savedConfig };
     // console.log('Loaded device config:', deviceConfig);
    } catch (error) {
    //  console.error('Error loading device config:', error);
    }
  }

  // Ensure config has correct deviceName & ID
  if (!deviceConfig.deviceName) {
    deviceConfig.deviceName = deviceName;
  }
  saveDeviceId();
}

function saveDeviceId() {
  try {
    fs.writeFileSync(ID_FILE, JSON.stringify({ deviceId, deviceName }, null, 2));
  } catch (error) {
    //console.error("Error saving device ID:", error);
  }
}

function getDeviceId() {
  return deviceId;
}

function getDeviceName() {
  return deviceName;
}

function getConfig() {
  return deviceConfig;
}

function updateConfig(newConfig) {
  deviceConfig = {
    ...deviceConfig,
    ...newConfig,
    lastUpdated: new Date().toISOString()
  };

  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(deviceConfig, null, 2));
    //console.log('Device config saved:', deviceConfig);
    return true;
  } catch (error) {
   // console.error('Error saving device config:', error);
    return false;
  }
}

module.exports = {
  initialize,
  getDeviceId,
  getDeviceName,
  getConfig,
  updateConfig
};
