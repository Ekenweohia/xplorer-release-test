const { app, BrowserWindow, session, Menu, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");


// Set custom userData path
const userDataPath = path.join(
    process.env.APPDATA || process.env.HOME || process.env.USERPROFILE,
    "XplorerLockdownData"
);
app.setPath("userData", userDataPath);

// Modules
const { initializeModules } = require("./modules");
const { startConfigPolling } = require("./modules/cron");
const { setMainWindow } = require("./modules/windowManager");
const tabManager = require("./modules/tabmanager");
const securityManager = require("./modules/securitymanager");
// const { startCountdown } = require("./modules/countdown"); // ✅ Import countdown function
const { scheduler } = require("./modules/scheduler"); // ✅ unified scheduler
// REMOVE require("./modules/countdown") here from main process
const requestMiddleware = require("./modules/middleware/request.middleware");
require("./modules/IPChandlers")(ipcMain);
const {bootScheduler} = require("./modules/scheduler/bootScheduler"); // Import bootScheduler
const {schedulerUtil} = require("./modules/scheduler/schedulerutil");
const { execPath } = require("process");

let win;

// Initialize modules
initializeModules();

// Block system and app keys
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
        { key: "m", meta: true }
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
                    `Blocked key: ${input.key} | ctrl:${input.control} alt:${input.alt} shift:${input.shift} meta:${input.meta}`
                );
                break;
            }
        }
    });
}

// Create main window
 async function createWindow() {
    win = new BrowserWindow({
        fullscreen: true,          // Fullscreen enforced
        kiosk: true,               // Kiosk mode (blocks exit with Esc/Alt+F4)
        alwaysOnTop: true,         // Stays above everything
        frame: false,              // Removes title bar + borders
        skipTaskbar: true,         // Won't appear in taskbar
        autoHideMenuBar: true,     // No menu bar
        closable: false,           // Prevents close button
        minimizable: false,        // No minimize
        maximizable: false,        // No maximize
        movable: false,            // Can't drag/move
        resizable: false,          // Prevent resize
        show: true,                // Show immediately
        focusable: true,           // Still accepts input
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            sandbox: true,
            nodeIntegration: false
        }
    });
    // win = new BrowserWindow({
    //     fullscreen: true,
    //     kiosk: false,
    //     alwaysOnTop: false,
    //     frame: false,
    //     skipTaskbar: false,
    //     autoHideMenuBar: false,
    //     closable: false,
    //     show: true,
    //     minimizable: false,
    //     maximizable: true,
    //     movable: false,
    //     webPreferences: {
    //         preload: path.join(__dirname, "preload.js"),
    //         contextIsolation: true,
    //         sandbox: true,
    //         nodeIntegration: false
    //     }
    // });

    win.setMaxListeners(20);
    securityManager.setupWebRequestHandling(session);
    win.loadFile("index.html");

    win.once("ready-to-show", () => {
        tabManager.initialize(win);
        setMainWindow(win);
        blockAppKeys(win);
        win.show();
        win.focus();

        
    });

    setupApplicationMenu();
    requestMiddleware.setupRequestMonitoring(session);
    await startConfigPolling();
}

// Application menu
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
                    }
                },
                {
                    label: "Reload",
                    accelerator: "Ctrl+R",
                    click() {
                        win.webContents.send("menu-reload");
                    }
                },
                { role: "quit" }
            ]
        },
        {
            label: "View",
            submenu: [
                { role: "toggledevtools" },
                { type: "separator" },
                { role: "zoomin" },
                { role: "zoomout" },
                { role: "resetzoom" }
            ]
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
                { role: "selectall" }
            ]
        }
    ]);
    Menu.setApplicationMenu(menu);
}

// Placeholder cleanup (replace with your real restrictions cleanup)
async function cleanupRestrictions() {
    console.log("🧹 Cleaning up restrictions...");
    return Promise.resolve();
}

// App ready
app.whenReady().then(async () => {
    await createWindow();

    app.on("activate", async () => {
        if (!BrowserWindow.getAllWindows().length) await createWindow();
    });

    // ✅ Scheduler integration
    const appPath = schedulerUtil.getAppPath();
    // scheduler.appStartup("09", "41", async (err, result) => {
    //         if (err) {
    //             console.error("❌ Scheduler error:", err.message);
    //         } else {
    //             console.log("✅ Scheduler result:", result);
    //         }
    //     }
    // ); 
    bootScheduler.scheduleOnBoot(execPath)
    console.log("Scheduler set to run on boot with path:", appPath);
    //startCountdown(win,"10", "20" );
    
});

// Handle app exit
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
