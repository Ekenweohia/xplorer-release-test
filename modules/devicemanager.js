const configManager = require('./configmanager');
const apiManager = require('./apimanager');

async function registerDevice() {
  console.log('Registering device with server:', configManager.getConfig().deviceName);
  const token = apiManager.getApiToken();
  if (!token) {
    return { success: false, error: 'No API token available' };
  }

  try {
    const response = await apiManager.registerDevice(
      configManager.getDeviceId(),
      configManager.getDeviceName()
    );
    return response;
  } catch (error) {
   console.error('Error registering device:', error);
    return { success: false, error: error.message };
  }
}

async function getLoggedInUser() {
  const token = apiManager.getApiToken();
  if (!token) {
    return { success: false, error: 'No API token available' };
  }

  try {
    const response = await apiManager.getLoggedInUser();
    return response;
  } catch (error) {
    console.error('Error getting logged in user:', error);
    return { success: false, error: error.message };
  }
}

async function fetchDeviceConfig(scholarId) {
  const token = apiManager.getApiToken();
  if (!token) {
    //console.log("No API token available");
    return { success: false, error: 'No API token available' };
  }
  
  if (!scholarId) {
    //console.log("No scholar ID");
    return { success: false, error: 'No scholar ID provided' };
  
  }
  
  try {
    const config = await apiManager.fetchDeviceConfig(scholarId);
    return config;
  } catch (error) {
   // console.error('Error fetching device config:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  registerDevice,
  getLoggedInUser,
  fetchDeviceConfig
};