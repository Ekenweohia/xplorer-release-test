
const { initializeModules } = require('./modules');
initializeModules();

const { app, BrowserWindow, session, ipcMain, globalShortcut, Menu } = require('electron');
const path = require('path');
const configManager = require('./modules/configmanager');
const tabManager = require('./modules/tabmanager');
const apiManager = require('./modules/apimanager');
const securityManager = require('./modules/securitymanager');
const schedulerManager = require('./modules/schedulermanager');
const { scheduler } = require('./modules/scheduler');

let win;

function createWindow() {
  //console.log('Creating main window');
  win = new BrowserWindow({
    fullscreen: true,
    kiosk: true,
    frame: false,
    skipTaskbar: true,
    closable: false,
    minimizable: false,
    maximizable: false,
    movable: false,
    webPreferences: { 
      preload: path.join(__dirname, 'preload.js'), 
      contextIsolation: true, 
      sandbox: true,
      nodeIntegration: false
    }
  });

  win.setMaxListeners(20); // Increase max listeners to avoid warnings
  securityManager.setupWebRequestHandling(session);
  
  win.loadFile('index.html');

  // ✅ Initialize tabManager only when window is ready
  win.once('ready-to-show', () => {
    tabManager.initialize(win);
  });

  setupGlobalShortcuts();
  setupApplicationMenu();
  apiManager.setupRequestMonitoring(session);

  if (apiManager.getApiToken()) {
    schedulerManager.startConfigPolling();
  }
  
  schedulerManager.setupAutoShutdown();
  schedulerManager.scheduleStartup();
  schedulerManager.setupOSLevelScheduler();
}

function setupGlobalShortcuts() {
  ['Esc','Alt+Escape','Alt+F4','Ctrl+W','Command+W','Ctrl+Q','Command+Q','Ctrl+F4','CommandOrControl+W','CommandOrControl+Q']
    .forEach(accel => {
      //console.log('Registering global shortcut:', accel);
      globalShortcut.register(accel, () => {});
    });

  if (!app.isPackaged) {
    //console.log('Registering devtools shortcut');
    globalShortcut.register('Control+Shift+I', () => win.webContents.toggleDevTools());
  }
}

function setupApplicationMenu() {
  const menu = Menu.buildFromTemplate([
    { label: 'File', submenu: [
        { label: 'New Tab', accelerator: 'Ctrl+T', click() { win.webContents.send('menu-new-tab'); } },
        { label: 'Reload', accelerator: 'Ctrl+R', click() { win.webContents.send('menu-reload'); } },
        { role: 'quit' }
      ] },
    { label: 'View', submenu: [ { role: 'toggledevtools' }, { type: 'separator' }, { role: 'zoomin' }, { role: 'zoomout' }, { role: 'resetzoom' } ] },
    { label: 'Edit', submenu: [ { role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectall' } ] }
  ]);
  Menu.setApplicationMenu(menu);
}

require('./modules/IPChandlers')(ipcMain);

app.whenReady().then(() => {
  //console.log('App is ready, creating window');
  createWindow();
  app.on('activate', () => { 
    //console.log('App activated');
    if (!BrowserWindow.getAllWindows().length) createWindow(); 
  });

  // Example: Run every day at 08:30
  scheduler.appStartup("03", "25");
});

app.on('window-all-closed', () => {
  //console.log('All windows closed');
  schedulerManager.stopConfigPolling();
  schedulerManager.clearStartupTimeout();
});

app.on('will-quit', () => {
  //console.log('App will quit');
  schedulerManager.stopConfigPolling();
  schedulerManager.clearStartupTimeout();
  
  if (!configManager.getConfig().autoStartup) {
    schedulerManager.removeOSLevelScheduler();
  }
});
