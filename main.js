const { app, BrowserWindow, session, Menu, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { exec } = require("child_process");
const os = require("os");


const userDataPath = path.join(
  process.env.APPDATA || process.env.HOME || process.env.USERPROFILE,
  "XplorerLockdownData"
);
app.setPath("userData", userDataPath);


const { initializeModules } = require("./modules");
const { startConfigPolling } = require("./modules/cron");
const { setMainWindow } = require("./modules/windowManager");
const tabManager = require("./modules/tabmanager");
const securityManager = require("./modules/securitymanager");
const { scheduler } = require("./modules/scheduler");
const requestMiddleware = require("./modules/middleware/request.middleware");
require("./modules/IPChandlers")(ipcMain);
const { bootScheduler } = require("./modules/scheduler/bootScheduler");
const { schedulerUtil } = require("./modules/scheduler/schedulerutil");
const { execPath } = require("process");
const { startUsageTracking } = require("./modules/usage_trackcron");

let win;

initializeModules();


function killExplorer() {
  exec("taskkill /F /IM explorer.exe", (err, stdout, stderr) => {
    if (err) {
      if (stderr.includes("not found")) {
        console.log("Explorer.exe already stopped.");
      } else {
        console.error("Failed to kill Explorer:", stderr);
      }
      return;
    }
    console.log("Explorer.exe killed.");
  });
}

function restartExplorer() {
  exec("start explorer.exe", (err) => {
    if (err) {
      console.error("Failed to restart Explorer:", err);
    } else {
      console.log("Explorer.exe restarted.");
    }
  });
}


function blockAppKeys(win) {
  const blockedKeys = [
    { key: "Escape" },
    { key: "Delete" },
    { key: "w", ctrl: true },
    { key: "F4", alt: true },
    { key: "F4", ctrl: true },
    { key: "q", ctrl: true },
    { key: "q", meta: true },
    { key: "w", meta: true },
    { key: "h", meta: true },
    { key: "m", meta: true },
  ];

  win.webContents.on("before-input-event", (event, input) => {
    for (const k of blockedKeys) {
      let match = input.key.toLowerCase() === (k.key || "").toLowerCase();
      if (!match) continue;
      if (
        (k.ctrl && !input.control) ||
        (k.alt && !input.alt) ||
        (k.shift && !input.shift) ||
        (k.meta && !input.meta)
      ) {
        match = false;
      }
      if (match) {
        event.preventDefault();
        console.log(
          `⛔ Blocked key: ${input.key} | ctrl:${input.control} alt:${input.alt} shift:${input.shift} meta:${input.meta}`
        );
        break;
      }
    }
  });
}

// ✅ Create main window
async function createWindow() {
  win = new BrowserWindow({
    fullscreen: true,
    kiosk: true,
    alwaysOnTop: true,
    frame: false,
    skipTaskbar: true,
    autoHideMenuBar: true,
    closable: false,
    minimizable: false,
    maximizable: false,
    movable: false,
    resizable: false,
    show: true,
    focusable: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  win.setMaxListeners(20);
  securityManager.setupWebRequestHandling(session);
  win.loadFile("index.html");

  win.once("ready-to-show", () => {
    tabManager.initialize(win);
    setMainWindow(win);
    blockAppKeys(win);
    win.show();
    win.focus();

    
    killExplorer();
  });

  setupApplicationMenu();
  requestMiddleware.setupRequestMonitoring(session);
  await startConfigPolling();
  await startUsageTracking();
}

// ✅ Application menu
function setupApplicationMenu() {
  const menu = Menu.buildFromTemplate([
    {
      label: "File",
      submenu: [
        {
          label: "New Tab",
          accelerator: "Ctrl+T",
          click() {
            win.webContents.send("menu-new-tab");
          },
        },
        {
          label: "Reload",
          accelerator: "Ctrl+R",
          click() {
            win.webContents.send("menu-reload");
          },
        },
        { role: "quit" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "toggledevtools" },
        { type: "separator" },
        { role: "zoomin" },
        { role: "zoomout" },
        { role: "resetzoom" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectall" },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

// ✅ App ready
app.whenReady().then(async () => {
  await createWindow();

  app.on("activate", async () => {
    if (!BrowserWindow.getAllWindows().length) await createWindow();
  });

  const appPath = schedulerUtil.getAppPath();
  bootScheduler.scheduleOnBoot(execPath);
  console.log("Scheduler set to run on boot with path:", appPath);
});

// ✅ Always restore Explorer on exit/crash
app.on("will-quit", () => restartExplorer());
app.on("before-quit", () => restartExplorer());
app.on("quit", () => restartExplorer());
process.on("exit", () => restartExplorer());
process.on("SIGINT", () => {
  restartExplorer();
  process.exit(0);
});
process.on("SIGTERM", () => {
  restartExplorer();
  process.exit(0);
});
process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught exception:", err);
  restartExplorer();
  process.exit(1);
});

// ✅ Prevent forced quit/close
app.on("before-quit", (event) => {
  event.preventDefault();
  console.log("⛔ Quit prevented");
});
app.on("window-all-closed", (event) => {
  event.preventDefault();
  console.log("⛔ Closing all windows prevented");
});
app.on("browser-window-close", (event) => {
  event.preventDefault();
  console.log("⛔ Window close prevented");
});
app.on("browser-window-created", (_, window) => {
  window.on("close", (event) => {
    event.preventDefault();
    console.log("⛔ Forced close prevented");
  });
});
