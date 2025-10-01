const { app, BrowserWindow, session, Menu, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { exec } = require("child_process");
const os = require("os");
const { autoUpdater } = require("electron-updater");

// ✅ Added electron-log
const log = require("electron-log");
autoUpdater.logger = log;
autoUpdater.logger.transports.file.level = "info";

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
let allowQuit = false; // ✅ allow quitting only for updater

initializeModules();

function killExplorer() {
  exec("taskkill /F /IM explorer.exe", (err, stdout, stderr) => {
    if (err) {
      if (stderr && stderr.includes("not found")) {
        console.log("Explorer.exe already stopped.");
      } else {
        console.error("Failed to kill Explorer:", stderr || err);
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

function safeRestartExplorer() {
  try {
    restartExplorer();
  } catch (e) {
    console.error("safeRestartExplorer error:", e);
  }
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
      let match = (input.key || "").toLowerCase() === (k.key || "").toLowerCase();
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

    // Lockdown behavior: kill Explorer and check for updates
    killExplorer();
    autoUpdater.checkForUpdatesAndNotify();
  });

  setupApplicationMenu();
  requestMiddleware.setupRequestMonitoring(session);
  await startConfigPolling();
  await startUsageTracking();
}

// ✅ Auto-updater events
autoUpdater.on("checking-for-update", () => {
  console.log("🔍 Checking for update...");
});

autoUpdater.on("update-available", () => {
  if (win) win.webContents.send("message", "updates available. Downloading....");
  console.log("update available Downloading......");
});

autoUpdater.on("update-not-available", () => {
  console.log("No updates available");
});

autoUpdater.on("update-downloaded", () => {
  if (win) win.webContents.send("message", "Update downloaded. Installing...");
  console.log("Update downloaded. Installing...");
  allowQuit = true; // ✅ let updater close app
  setTimeout(() => {
    try {
      // ✅ Silent install, don’t force reopen
      autoUpdater.quitAndInstall(true, false);
    } catch (err) {
      console.error("quitAndInstall error:", err);
      allowQuit = true;
      safeRestartExplorer();
      process.exit(0);
    }
  }, 300);
});

autoUpdater.on("error", (err) => {
  console.error("Update error:", err);
});

// ✅ Added download-progress listener
autoUpdater.on("download-progress", (progress) => {
  const percent = Math.round(progress.percent);
  console.log(`Download progress: ${percent}% (${progress.transferred}/${progress.total})`);
  if (win) {
    win.webContents.send("update-progress", {
      percent,
      transferred: progress.transferred,
      total: progress.total,
    });
  }
});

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

  // ✅ Periodic hourly checks
  setInterval(() => {
    autoUpdater
      .checkForUpdatesAndNotify()
      .catch((e) => console.error("update check failed", e));
  }, 1000 * 60 * 60);
});

// Always restore Explorer on exit/crash
app.on("will-quit", () => {
  safeRestartExplorer();
});
app.on("quit", () => {
  safeRestartExplorer();
});
process.on("exit", () => {
  safeRestartExplorer();
});

// handle uncaught exceptions
process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught exception:", err);
  safeRestartExplorer();
  process.exit(1);
});

// Windows-specific SIGINT
if (process.platform === "win32") {
  try {
    const rl = require("readline").createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.on("SIGINT", () => {
      console.log("⚠️ Caught Ctrl+C on Windows");
      safeRestartExplorer();
      process.exit(0);
    });
  } catch (e) {
    console.warn("readline SIGINT hookup failed:", e);
  }
} else {
  process.on("SIGINT", () => {
    console.log("⚠️ SIGINT received");
    safeRestartExplorer();
    process.exit(0);
  });
  process.on("SIGTERM", () => {
    console.log("⚠️ SIGTERM received");
    safeRestartExplorer();
    process.exit(0);
  });
}

// Prevent forced quit/close
app.on("before-quit", (event) => {
  if (!allowQuit) {
    event.preventDefault();
    console.log("⛔ Quit prevented");
  }
});

app.on("window-all-closed", (event) => {
  event.preventDefault();
  console.log("⛔ Closing all windows prevented");
});

app.on("browser-window-created", (_, window) => {
  window.on("close", (event) => {
    if (!allowQuit) {
      event.preventDefault();
      console.log("⛔ Forced close prevented");
    }
  });
});
