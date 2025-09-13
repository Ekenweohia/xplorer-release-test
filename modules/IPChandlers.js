const { app } = require('electron');
const configManager = require('./configmanager');
const deviceManager = require('./devicemanager');
const apiManager = require('./apimanager');
const securityManager = require('./securitymanager');
const tabManager = require('./tabmanager');
const schedulerManager = require('./schedulermanager');

module.exports = function setupIpcHandlers(ipcMain) {
  // Device management handlers
  ipcMain.handle('register-device', async () => {
    //console.log('IPC: register-device called');
    const result = await deviceManager.registerDevice();
    if (result.success) {
      schedulerManager.startConfigPolling();
      schedulerManager.scheduleStartup();
      schedulerManager.setupOSLevelScheduler();
    }
    return result;
  });

  ipcMain.handle('get-device-config', async () => {
    //console.log('IPC: get-device-config called');
    return { success: true, config: configManager.getConfig() };
  });

  ipcMain.handle('get-device-info', () => {
   // console.log('IPC: get-device-info called');
    return {
      deviceId: configManager.getDeviceId(),
      deviceName: configManager.getConfig().deviceName,
      apiToken: apiManager.getApiToken(),
      hasApiToken: !!apiManager.getApiToken()
    };
  });

  ipcMain.handle('set-api-token', (_e, token) => {
    //console.log('IPC: set-api-token called');
    return apiManager.setApiToken(token);
  });

  // Security handlers
  ipcMain.handle('get-whitelist', () => {
    //console.log('IPC: get-whitelist called');
    return securityManager.getWhitelist();
  });

  ipcMain.handle('update-whitelist', async () => {
   //console.log('IPC: update-whitelist called');
    return securityManager.updateWhitelist(apiManager.getApiToken());
  });

  // Application control handlers
  ipcMain.handle('kill-app', () => { 
    //console.log('IPC: kill-app called');
    app.exit(0); 
    return true; 
  });

  ipcMain.handle('force-config-check', async () => {
    //console.log('IPC: force-config-check called');
    try {
      if (apiManager.getApiToken()) {
        const loggedInUser = await deviceManager.getLoggedInUser();
        if (loggedInUser.success) {
          const isScholar = true; // loggedInUser.data.roles.includes("scholar")
          if (isScholar) {
            const scholarId = 200; // loggedInUser.data.scholar.id
            await deviceManager.fetchDeviceConfig(scholarId);
          }
        }
      }
      schedulerManager.setupAutoShutdown();
      schedulerManager.scheduleStartup();
      schedulerManager.setupOSLevelScheduler();
      return { success: true };
    } catch (error) {
      //console.error('Error in force-config-check:', error);
      return { success: false, error: error.message };
    }
  });

  // Tab management handlers
  ipcMain.handle('create-tab', async (_e, url) => {
    return tabManager.createTab(url);
  });

  ipcMain.handle('switch-tab', (_e, viewId) => {
    return tabManager.switchTab(viewId);
  });

  ipcMain.handle('close-tab', (_e, viewId) => {
    return tabManager.closeTab(viewId);
  });

  ipcMain.on('navigate', (_e, { viewId, action, url }) => {
    tabManager.navigate(viewId, action, url);
  });
};


