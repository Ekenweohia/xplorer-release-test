const { app, BrowserWindow, session, Menu, ipcMain } = require('electron');
const path = require('path');
const userDataPath = path.join(process.env.APPDATA || process.env.HOME || process.env.USERPROFILE, 'XplorerLockdownData');
app.setPath('userData', userDataPath);

const { initializeModules } = require('./modules');
const { startConfigPolling } = require('./modules/cron');
const { applyCtrlAltDelRestrictions, removeCtrlAltDelRestrictions } = require("./ctrlAltDelPolicies");
const { isElevated, relaunchAsAdmin } = require("./modules/adminPriviledge/adminHelper");

initializeModules();
const tabManager = require('./modules/tabmanager');
const securityManager = require('./modules/securitymanager');
const { scheduler } = require('./modules/scheduler');
require('./modules/IPChandlers')(ipcMain);
const { setupKillTimer, clearKillTimer } = require('./modules/killButtonManager');
const requestMiddleware = require('./modules/middleware/request.middleware');

let win;

function blockAppKeys(win) {
  const blockedKeys = [
    { key: 'Escape' },
    { key: 'Delete' },
    { key: 'w', ctrl: true },
    { key: 'F4', alt: true },
    { key: 'F4', ctrl: true },
    { key: 'q', ctrl: true },
    { key: 'q', meta: true }, 
    { key: 'w', meta: true },
    { key: 'h', meta: true },
    { key: 'm', meta: true }
  ];
  win.webContents.on('before-input-event', (event, input) => {
    for (const k of blockedKeys) {
      let match = input.key.toLowerCase() === (k.key || '').toLowerCase();
      if (!match) continue;
      if ((k.ctrl && !input.control) ||
          (k.alt && !input.alt) ||
          (k.shift && !input.shift) ||
          (k.meta && !input.meta)) {
        match = false;
      }
      if (match) {
        event.preventDefault();
        console.log(`Blocked key: ${input.key} | ctrl:${input.control} alt:${input.alt} shift:${input.shift} meta:${input.meta}`);
        break;
      }
    }
  });
}

async function createWindow() {
  win = new BrowserWindow({
    fullscreen: true,
    kiosk: false,
    alwaysOnTop: false,
    frame: false,
    skipTaskbar: false,
    autoHideMenuBar: false,
    closable: false,
    show: false,
    minimizable: false,
    maximizable: true,
    movable: false,
    webPreferences: { 
      preload: path.join(__dirname, 'preload.js'), 
      contextIsolation: true, 
      sandbox: true,
      nodeIntegration: false
    }
  });

  win.setMaxListeners(20);
  securityManager.setupWebRequestHandling(session);
  win.loadFile('index.html');

  win.once('ready-to-show', () => {
    tabManager.initialize(win);
    setupKillTimer(win, 60 * 1000);
    blockAppKeys(win);
    win.show();
    win.focus();
  });

  setupApplicationMenu();
  requestMiddleware.setupRequestMonitoring(session);
  await startConfigPolling();
}

function setupApplicationMenu() {
  const menu = Menu.buildFromTemplate([
    { label: 'File', submenu: [
        { label: 'New Tab', accelerator: 'Ctrl+T', click() { win.webContents.send('menu-new-tab'); } },
        { label: 'Reload', accelerator: 'Ctrl+R', click() { win.webContents.send('menu-reload'); } },
        { role: 'quit' }
      ] },
    { label: 'View', submenu: [
        { role: 'toggledevtools' }, 
        { type: 'separator' },
        { role: 'zoomin' },
        { role: 'zoomout' },
        { role: 'resetzoom' }
      ] },
    { label: 'Edit', submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectall' }
      ] }
  ]);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(async () => {
  await createWindow();

  app.on('activate', async () => { 
    if (!BrowserWindow.getAllWindows().length) await createWindow(); 
  });

  // Scheduler for auto-startup
  scheduler.appStartup("08", "15", () => {
    if (win) {
      win.show();
      win.focus();
    }
  });
});

app.on("ready", async () => {
  if (!isElevated()) {
    console.log("⚠️ Not running as admin. Restarting with elevation...");
    try {
      await relaunchAsAdmin();
      app.quit(); // quit current non-admin instance
      return;
    } catch (err) {
      console.error("❌ Failed to relaunch as admin:", err);
      app.quit();
      return;
    }
  }

  applyCtrlAltDelRestrictions(); // only runs if admin
  await createWindow();
});


app.on("will-quit", async () => {
  await cleanupRestrictions();
});

// Catch Ctrl+C in terminal
process.on("SIGINT", async () => {
  await cleanupRestrictions();
  process.exit(0);
});

// Catch kill signals
process.on("SIGTERM", async () => {
  await cleanupRestrictions();
  process.exit(0);
});

async function cleanupRestrictions() {
  clearKillTimer();

  if (isElevated()) {
    try {
      await removeCtrlAltDelRestrictions();
      console.log("🔓 Restrictions cleaned up on exit.");
    } catch (err) {
      console.error("❌ Failed to remove restrictions on exit:", err);
    }
  } else {
    console.warn("⚠️ Not admin at exit, cannot remove restrictions.");
  }
}
