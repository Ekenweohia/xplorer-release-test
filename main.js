const { app, BrowserWindow, session, ipcMain, globalShortcut, BrowserView, Menu } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { machineIdSync, machineId } = require('node-machine-id');
const fetch = require('node-fetch');
const { exec, execSync } = require('child_process');
const os = require("os");

//console.log('Application starting...');

const DEMO_PORT = 4001;
const DEMO_PATH = '/demo-shutdown';

function startShutdownServer() {
  //console.log('Starting shutdown server on port', DEMO_PORT);
  http.createServer((req, res) => {
    //console.log('Shutdown server received request:', req.method, req.url);
    if (req.method === 'GET' && req.url === DEMO_PATH) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('Demo: shutting down SparkXplorer');
      app.exit(0);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  }).listen(DEMO_PORT, '0.0.0.0', (err) => {
    if (err) {
      
    } else {
      
    }
  });
}
startShutdownServer();

const ID_FILE = path.join(app.getPath('userData'), 'device-id.txt');
const CONFIG_FILE = path.join(app.getPath('userData'), 'device-config.json');
const TOKEN_FILE = path.join(app.getPath('userData'), 'access-token.txt');
const API_TOKEN_FILE = path.join(app.getPath('userData'), 'api-token.txt');
var TOKEN = null;

//console.log('Loading device ID from:', ID_FILE);
let deviceId;
let deviceName = os.hostname();

try {
  if (fs.existsSync(ID_FILE)) {
    // Load existing file content
    const savedData = fs.readFileSync(ID_FILE, "utf8");
    try {
      const parsed = JSON.parse(savedData);
      deviceId = parsed.deviceId || parsed;
      deviceName = parsed.deviceName || os.hostname();
    } catch {
      
      deviceId = savedData;
    }
  } else {
    deviceId = machineIdSync();
    fs.writeFileSync(ID_FILE, JSON.stringify({ deviceId, deviceName }, null, 2));
  }
} catch (error) {
  deviceId = `fallback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  fs.writeFileSync(ID_FILE, JSON.stringify({ deviceId, deviceName }, null, 2));
}
function getApiToken(){
  return TOKEN 
}

// Device registration function
async function registerDevice() {
  console.log('Registering device with server:', deviceConfig.deviceName);
  const token = getApiToken()
  if(!token){
    return false
  }

  console.log(token)
    const response = await fetch(REGISTER_DEVICE_URL, {
      method: 'POST',
      headers: {

        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        name: "jesse Scholar",
        machine_id: deviceId, 
      })
    });  
    console.log(response);
    
  return response
}

async function getLoggedInUser() {
  console.log('Registering device with server:', deviceConfig.deviceName);
  const token = getApiToken()
  if(!token){
    return false
  }
 
    const response = await fetch(LOGGEDIN_USER_URL, {
      method: 'GET',
      headers: {

        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
    });  
    
    const responseData =  await response.json();

    if(!responseData.success){
      return false
    }

    return responseData
}

// Get device configuration from server
async function fetchDeviceConfig(scholarId) {
  if (!TOKEN) {
    console.log("No API token available")
    return false
  }
  if (!scholarId) {
    console.log("No scholar ID")
    return false
  }
  
    const response = await fetch(`${GET_CONFIG_URL}/${scholarId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${TOKEN}`
      }
      
    });

    const config =  await response.json();                
      console.log(config);
      
    if(!config.success){
      return false
    }

    return config
}


function setupRequestMonitoring() {
  //console.log('Setting up request monitoring for token capture...');
  
  session.defaultSession.webRequest.onBeforeSendHeaders(async(details, callback) => {
    try {
      const url = new URL(details.url);
      const path = url.pathname
      if (path == "/staging/api/v1/users/me"){ 
       // console.log(path)
        TOKEN = details.requestHeaders['Authorization'].split(" ")[1]; 
        console.log("Captured API Token:", TOKEN);
        const resp = await registerDevice()
        console.log("heloooo");
        
        
        const loggedInUser = await getLoggedInUser()        
        const isScholar = true //loggedInUser.data.roles.includes("scholar")
        
        if(isScholar){
        //get the scholar config
        const scholarId = 200 // loggedInUser.data.scholar.id
          console.log("IsScholar", scholarId);
         const scholarSettings = await fetchDeviceConfig(scholarId)
         console.log(scholarSettings);
         
          
        }
      }

      callback({ requestHeaders: details.requestHeaders });
      
    } catch (error) {
        callback({ requestHeaders: details.requestHeaders });
      //console.error('Error in request header monitoring:', error);
    }
    
  });
}

// Load device configuration if exists
let deviceConfig = {
  deviceName: `SparkXplorer-${deviceId.slice(-6)}`,
  startupTime: '08:00',
  shutdownTime: '18:00',
  autoShutdown: true,
  autoStartup: false,
  lastUpdated: null
};

//console.log('Loading device config from:', CONFIG_FILE);
if (fs.existsSync(CONFIG_FILE)) {
  try {
    const savedConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    deviceConfig = { ...deviceConfig, ...savedConfig };
    //console.log('Loaded device config:', deviceConfig);
  } catch (error) {
    //console.error('Error loading device config:', error);
  }
}

// Load access token if exists
let accessToken = null;
try {
  accessToken = fs.existsSync(TOKEN_FILE) 
    ? fs.readFileSync(TOKEN_FILE, 'utf8').trim()
    : null;
 
} catch (error) {
}

// Load API bearer token if exists
//console.log('Loading API token from:', API_TOKEN_FILE);
let apiToken = null;
try {
  apiToken = fs.existsSync(API_TOKEN_FILE) 
    ? fs.readFileSync(API_TOKEN_FILE, 'utf8').trim()
    : null;
 
} catch (error) {
  
}
const WL_FILE = path.join(__dirname, 'whitelist.txt');

let WHITELIST = [];
try {
  WHITELIST = fs.readFileSync(WL_FILE, 'utf8')
    .split(/\r?\n/)
    .map(l => l.trim().toLowerCase())
    .filter(l => l && !l.startsWith('#'));
  //console.log('Whitelist loaded with', WHITELIST.length, 'domains');
} catch (error) {
  //console.error('Error loading whitelist:', error);
  // Fallback whitelist
  WHITELIST = [
    'sparkxplorer.com',
    'api.sparkbridges.com',
    'www.sparkxplorer.com'
  ];
}

// API endpoints
const API_BASE_URL = 'https://api.sparkbridges.com/staging/api/v1/';
const REGISTER_DEVICE_URL = `${API_BASE_URL}devices`;
const LOGGEDIN_USER_URL = `${API_BASE_URL}users/me`;
const GET_CONFIG_URL = `${API_BASE_URL}devices/settings`;
const UPDATE_CONFIG_URL = `${API_BASE_URL}devices/update-config`;
const COMMAND_URL = `${API_BASE_URL}devices/command`;


// Configuration polling interval (2 minutes)
const CONFIG_POLL_INTERVAL = 2 * 60 * 1000;
let configPollIntervalId = null;

// Startup scheduling
let startupTimeoutId = null;

// OS-level scheduling functions
function setupOSLevelScheduler() {
  //console.log('Setting up OS-level scheduler');
  
  // Remove any existing scheduled tasks first
 // removeOSLevelScheduler();
  
  // Only set up if autoStartup is enabled and we have a startup time
//   if (!deviceConfig.autoStartup || !deviceConfig.startupTime) {
//     //console.log('OS-level scheduling disabled or no startup time configured');
//     return;
//   }
  
//   try {
//     const appPath = process.execPath;
//     const [hours, minutes] = deviceConfig.startupTime.split(':').map(Number);
    
//     switch (process.platform) {
//       case 'win32':
//         // Windows Task Scheduler
//         const taskName = `SparkXplorerAutoStart_${deviceId}`;
//         const command = `schtasks /create /tn "${taskName}" /tr "${appPath}" /sc daily /st ${hours}:${minutes < 10 ? '0' + minutes : minutes} /f`;
//         execSync(command);
//         //console.log('Windows task scheduler created:', command);
//         break;
        
//       case 'darwin':
//         // macOS launchd - FIXED: Missing closing bracket in minutes value
//         const plistContent = `<?xml version="1.0" encoding="UTF-8"?>
// <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
// <plist version="1.0">
// <dict>
//   <key>Label</key>
//   <string>com.sparkxplorer.autostart.${deviceId}</string>
//   <key>ProgramArguments</key>
//   <array>
//     <string>${appPath}</string>
//   </array>
//   <key>StartCalendarInterval</key>
//   <dict>
//     <key>Hour</key>
//     <integer>${hours}</integer>
//     <key>Minute</key>
//     <integer>${minutes}</integer>
//   </dict>
//   <key>RunAtLoad</key>
//   <false/>
// </dict>
// </plist>`;
        
//         const plistPath = path.join(process.env.HOME, 'Library', 'LaunchAgents', `com.sparkxplorer.autostart.${deviceId}.plist`);
//         fs.writeFileSync(plistPath, plistContent);
        
//         // Load the launch agent
//         execSync(`launchctl load ${plistPath}`);
//         //console.log('macOS launch agent created:', plistPath);
//         break;
        
//       case 'linux':
//         // Linux cron job
//         const cronJob = `${minutes} ${hours} * * * ${appPath}\n`;
//         const cronTempFile = '/tmp/sparkxplorer_cron';
//         fs.writeFileSync(cronTempFile, cronJob);
        
//         // Add to current user's crontab
//         execSync(`crontab -l | grep -v "${appPath}" | cat - ${cronTempFile} | crontab -`);
//         fs.unlinkSync(cronTempFile);
//         //console.log('Linux cron job added');
//         break;
        
//       default:
//         //console.log('OS-level scheduling not supported on platform:', process.platform);
//     }
    
//     //console.log('OS-level scheduler setup complete');
//   } catch (error) {
//     //console.error('Error setting up OS-level scheduler:', error);
//   }
// }

// function removeOSLevelScheduler() {
//   //console.log('Removing OS-level scheduler');
  
//   try {
//     switch (process.platform) {
//       case 'win32':
//         // Windows Task Scheduler
//         const taskName = `SparkXplorerAutoStart_${deviceId}`;
//         execSync(`schtasks /delete /tn "${taskName}" /f 2>nul || echo Task not found`);
//         //console.log('Windows task scheduler removed');
//         break;
        
//       case 'darwin':
//         // macOS launchd
//         const plistPath = path.join(process.env.HOME, 'Library', 'LaunchAgents', `com.sparkxplorer.autostart.${deviceId}.plist`);
        
//         // Unload the launch agent
//         execSync(`launchctl unload ${plistPath} 2>/dev/null || true`);
        
//         // Remove the plist file if it exists
//         if (fs.existsSync(plistPath)) {
//           fs.unlinkSync(plistPath);
//         }
//         //console.log('macOS launch agent removed');
//         break;
        
//       case 'linux':
//         // Linux cron job
//         const appPath = process.execPath;
//         execSync(`crontab -l | grep -v "${appPath}" | crontab - 2>/dev/null || true`);
//         //console.log('Linux cron job removed');
//         break;
        
//       default:
//         //console.log('OS-level scheduling removal not needed on platform:', process.platform);
//     }
    
//     //console.log('OS-level scheduler removal complete');
//   } catch (error) {
//     //console.error('Error removing OS-level scheduler:', error);
//   }
// }
}

// Helper function to set API bearer token
function setApiToken(token) {
  if (!token || typeof token !== 'string') {
    //console.log('❌ Invalid API token provided');
    return;
  }
  
  // Validate token looks reasonable before setting it
  if (token.length < 5) {
    //console.log('❌ API Token too short, ignoring');
    return;
  }
  
  apiToken = token;
  try {
    fs.writeFileSync(API_TOKEN_FILE, token);
    //console.log('✅ API Token sav file:', API_TOKEN_FILE);
    
    // Start polling after setting API token
    startConfigPolling();
    scheduleStartup();
  } catch (error) {
    //console.error('Error saving API token:', error);
  }
}


ipcMain.handle('get-whitelist', () => {
  //console.log('IPC: get-whitelist called');
  return WHITELIST;
});

ipcMain.handle('update-whitelist', async () => {
  //console.log('IPC: update-whitelist called');
  if (!apiToken) {
    //console.log('Cannot update whitelist: no API token');
    return WHITELIST;
  }

  try {
    //console.log('Fetching updated whitelist from server');
    const res = await fetch('https://api.sparkbridges.com/user/whitelist', {
      headers: {
        'Authorization': `Bearer ${apiToken}`
      } 
    });
    
    if (!res.ok) {
      //console.error('Failed to fetch whitelist:', res.status);
      return WHITELIST;
    }
    
    const doms = await res.json();
    WHITELIST.length = 0;
    doms.forEach(d => WHITELIST.push(String(d).trim().toLowerCase()));
    //console.log('Whitelist updated with', WHITELIST.length, 'domains');
    return WHITELIST;
  } catch (error) {
    //console.error('Error updating whitelist:', error);
    return WHITELIST;
  }
});

ipcMain.handle('kill-app', () => { 
  //console.log('IPC: kill-app called');
  app.exit(0); 
  return true; 
});






// Start configuration polling
function startConfigPolling() {
  // //console.log('Starting config polling');
  // if (configPollIntervalId) {
  //   //console.log('Clearing existing config polling interval');
  //   clearInterval(configPollIntervalId);
  // }
  
  // // Only start polling if we have an API token
  // if (!apiToken) {
  //   //console.log('Cannot start config polling: no API token');
  //   return;
  // }
  
  // //console.log('Setting up config polling interval:', CONFIG_POLL_INTERVAL, 'ms');
  // configPollIntervalId = setInterval(async () => {
  //   //console.log('Config polling interval triggered');
  //   try {
  //     await fetchDeviceConfig();
  //     //await checkForCommands();
  //     setupAutoShutdown();
  //     scheduleStartup();
  //     setupOSLevelScheduler();
  //   } catch (error) {
  //     //console.error('Error during config polling:', error);
  //   }
  // }, CONFIG_POLL_INTERVAL);
}

// Stop configuration polling
function stopConfigPolling() {
  //console.log('Stopping config polling');
  if (configPollIntervalId) {
    clearInterval(configPollIntervalId);
    configPollIntervalId = null;
  }
}

// Schedule application startup at a specific time
function scheduleStartup() {
  //console.log('Scheduling startup');
  // Clear any existing startup timeout
  if (startupTimeoutId) {
    //console.log('Clearing existing startup timeout');
    clearTimeout(startupTimeoutId);
    startupTimeoutId = null;
  }
  
  // If auto startup is disabled, do nothing
  if (!deviceConfig.autoStartup || !deviceConfig.startupTime) {
    //console.log('Auto startup disabled or no startup time configured');
    return;
  }
  
  function parseTime(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return { hours, minutes };
  }
  
  function calculateStartupTime() {
    const now = new Date();
    const startupTime = parseTime(deviceConfig.startupTime);
    
    const startupDate = new Date();
    startupDate.setHours(startupTime.hours, startupTime.minutes, 0, 0);
    
    // If startup time is already past today, schedule for tomorrow
    if (startupDate <= now) {
      startupDate.setDate(startupDate.getDate() + 1);
    }
    
    return startupDate.getTime() - now.getTime();
  }
  
  const timeUntilStartup = calculateStartupTime();
  //console.log('Time until startup:', timeUntilStartup, 'ms');
  
  startupTimeoutId = setTimeout(() => {
    //console.log('Auto-startup triggered by configuration');
    
    // Relaunch the application
    app.relaunch();
    app.exit(0);
  }, timeUntilStartup);
  
  //console.log(`Scheduled startup in ${Math.round(timeUntilStartup / 1000 / 60)} minutes`);
}

// Auto-shutdown functionality based on configuration
function setupAutoShutdown() {
  //console.log('Setting up auto-shutdown');
  if (!deviceConfig.autoShutdown) {
    //console.log('Auto-shutdown disabled');
    return;
  }

  function parseTime(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return { hours, minutes };
  }

  function scheduleShutdown() {
    const now = new Date();
    const shutdownTime = parseTime(deviceConfig.shutdownTime);
    
    const shutdownDate = new Date();
    shutdownDate.setHours(shutdownTime.hours, shutdownTime.minutes, 0, 0);
    
    // If shutdown time is already past today, schedule for tomorrow
    if (shutdownDate <= now) {
      shutdownDate.setDate(shutdownDate.getDate() + 1);
    }
    
    const timeUntilShutdown = shutdownDate - now;
    //console.log('Time until shutdown:', timeUntilShutdown, 'ms');
    
    setTimeout(() => {
      //console.log('Auto-shutdown triggered by configuration');
      app.exit(0);
    }, timeUntilShutdown);
  }

  scheduleShutdown();
}

// IPC handlers for device management
ipcMain.handle('register-device', async (_e, { deviceName, token }) => {
  //console.log('IPC: register-device called:', deviceName);
  console.log('hello from register device listerner')
  const result = await registerDevice(deviceName, token);
  if (result.success) {
    // Start polling after successful registration
    startConfigPolling();
    scheduleStartup();
    setupOSLevelScheduler();
  }
  return result;
});

ipcMain.handle('get-device-config', async () => {
  //console.log('IPC: get-device-config called');
  // Try to fetch from server first if we have an API token
  // if (apiToken) {
  //   const result = await fetchDeviceConfig();
  //   if (result.success) {
  //     return result;
  //   }
  // }
  
  // // Return local config if server fetch fails or no API token
  // //console.log('Returning local device config');
  // return { success: true, config: deviceConfig };
});

ipcMain.handle('update-device-config', async (_e, newConfig) => {
  //console.log('IPC: update-device-config called:', newConfig);
  const result = await updateDeviceConfig(newConfig);
  if (result.success) {
    // Update scheduling based on new config
    setupAutoShutdown();
    scheduleStartup();
    setupOSLevelScheduler();
  }
  return result;
});

ipcMain.handle('get-device-info', () => {
  //console.log('IPC: get-device-info called');
  return {
    deviceId: deviceId,
    deviceName: deviceConfig.deviceName,
    accessToken: accessToken,
    apiToken: apiToken,
    hasToken: !!accessToken,
    hasApiToken: !!apiToken
  };
});

ipcMain.handle('set-access-token', (_e, token) => {
  //console.log('IPC: set-access-token called');
  setAccessToken(token);
  return true;
});

ipcMain.handle('set-api-token', (_e, token) => {
  //console.log('IPC: set-api-token called');
  setApiToken(token);
  return true;
});

ipcMain.handle('force-config-check', async () => {
  // //console.log('IPC: force-config-check called');
  // try {
  //   if (apiToken) {
  //    // await fetchDeviceConfig();
  //    // await checkForCommands();
  //   }
  //   setupAutoShutdown();
  //   scheduleStartup();
  //   setupOSLevelScheduler();
  //   return { success: true };
  // } catch (error) {
  //   //console.error('Error in force-config-check:', error);
  //   return { success: false, error: error.message };
  // }
});

let win;
let views = [];
let activeViewId = null;
const navigationStates = new Map();
const listenerRefs = new Map();

function trackNavigationState(view) {
  //console.log('Tracking navigation state for view:', view.webContents.id);
  const events = ['did-start-loading','did-stop-loading','did-navigate','did-navigate-in-page','page-title-updated'];
  const updateState = () => {
    const state = {
      url: view.webContents.getURL(),
      title: view.webContents.getTitle(),
      canGoBack: view.webContents.navigationHistory.canGoBack(),
      canGoForward: view.webContents.navigationHistory.canGoForward(),
      isLoading: view.webContents.isLoading()
    };
    navigationStates.set(view.webContents.id, state);
    if (win && !win.isDestroyed()) {
      win.webContents.send('tab-updated', { viewId: view.webContents.id, ...state });
    }
  };
  
  events.forEach(evt => view.webContents.on(evt, updateState));
  updateState();
  
  listenerRefs.set(view.webContents.id, () => {
    events.forEach(evt => view.webContents.removeListener(evt, updateState));
  });
}

function attachView(view) {
  //console.log('Attaching view:', view.webContents.id);
  views.forEach(v => { try { win.removeBrowserView(v); } catch {} });
  win.addBrowserView(view);
  const [w, h] = win.getContentSize();
  view.setBounds({ x: 0, y: 88, width: w, height: h - 88 });
  view.setAutoResize({ width: true, height: true });
  activeViewId = view.webContents.id;
  if (win && !win.isDestroyed()) win.webContents.send('active-view-changed', activeViewId);
}

function attachWindowOpenHandler(view) {
  //console.log('Attaching window open handler for view:', view.webContents.id);
  view.webContents.setWindowOpenHandler(({ url }) => {
    //console.log('Window open request:', url);
    const newView = new BrowserView({ webPreferences: { contextIsolation: true } });
    views.push(newView);
    attachWindowOpenHandler(newView);
    trackNavigationState(newView);
    newView.webContents.loadURL(url).catch(() => {});
    attachView(newView);
    if (win && !win.isDestroyed()) {
      win.webContents.send('tab-created', { viewId: newView.webContents.id, url, title: 'Loading...' });
    }
    return { action: 'deny' };
  });
}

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

  win.setMaxListeners(2);

  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    const url = details.url;
    if (url.startsWith('file://') || url === 'about:blank' || url.startsWith('data:')) return cb({ cancel: false });
    let host;
    try { host = new URL(url).host.toLowerCase(); } catch { return cb({ cancel: false }); }
    const allowed = WHITELIST.some(entry =>
      entry.startsWith('*.') ? host.endsWith(entry.slice(1)) : host === entry || host.endsWith(`.${entry}`)
    );
    ////console.log('Web request:', url, 'Allowed:', allowed);
    cb({ cancel: !allowed });
  });
  session.defaultSession.webRequest.onBeforeRedirect(() => {});

  win.loadFile('index.html');

  const homeView = new BrowserView({ webPreferences: { contextIsolation: true } });
  views.push(homeView);
  attachWindowOpenHandler(homeView);
  trackNavigationState(homeView);
  homeView.webContents.loadURL('https://spark-xplorer-frontend-u5ls.vercel.app/');
  attachView(homeView);

  ['Esc','Alt+Escape','Alt+F4','Ctrl+W','Command+W','Ctrl+Q','Command+Q','Ctrl+F4','CommandOrControl+W','CommandOrControl+Q']
    .forEach(accel => {
      //console.log('Registering global shortcut:', accel);
      globalShortcut.register(accel, () => {});
    });

  if (!app.isPackaged) {
    //console.log('Registering devtools shortcut');
    globalShortcut.register('Control+Shift+I', () => win.webContents.toggleDevTools());
  }

  // only add the close-handler if not already registered
  if (win.listenerCount('close') === 0) {
    //console.log('Adding close handler');
    win.on('close', e => e.preventDefault());
  }

  // only add the resize-handler if not already registered
  if (win.listenerCount('resize') === 0) {
    //console.log('Adding resize handler');
    win.on('resize', () => {
      const v = views.find(v => v.webContents.id === activeViewId);
      if (v) attachView(v);
    });
  }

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

  // Set up request monitoring for token capture
  setupRequestMonitoring();

  // Start configuration polling if we have an API token
  if (apiToken) {
    startConfigPolling();
  }
  
  // Setup auto-shutdown and auto-startup based on configuration
  setupAutoShutdown();
  scheduleStartup();
  setupOSLevelScheduler();
}

ipcMain.handle('create-tab', async (_e, url) => {
  //console.log('IPC: create-tab called:', url);
  const view = new BrowserView({ webPreferences: { contextIsolation: true } });
  views.push(view);
  attachWindowOpenHandler(view);
  trackNavigationState(view);
  try { 
    await view.webContents.loadURL(url); 
    attachView(view); 
    return view.webContents.id; 
  } catch (error) {
    //console.error('Error creating tab:', error);
    return null; 
  }
});

ipcMain.handle('switch-tab', (_e, viewId) => {
  //console.log('IPC: switch-tab called:', viewId);
  const view = views.find(v => v.webContents.id === viewId);
  if (!view) return false;
  attachView(view);
  return true;
});

ipcMain.handle('close-tab', (_e, viewId) => {
  //console.log('IPC: close-tab called:', viewId);
  const idx = views.findIndex(v => v.webContents.id === viewId);
  if (idx === -1) return false;
  const [view] = views.splice(idx, 1);
  const cleanup = listenerRefs.get(viewId);
  if (cleanup) cleanup();
  listenerRefs.delete(viewId);
  navigationStates.delete(viewId);
  if (view) { 
    try {
      win.removeBrowserView(view); 
      view.webContents.destroy();
    } catch (error) {
      //console.error('Error closing tab:', error);
    }
  }
  if (activeViewId === viewId) {
    const next = views[idx] || views[idx - 1];
    if (next) attachView(next);
  }
  return true;
});

ipcMain.on('navigate', (_e, { viewId, action, url }) => {
  //console.log('IPC: navigate called:', viewId, action, url);
  const view = views.find(v => v.webContents.id === viewId);
  if (!view) return;
  switch (action) {
    case 'back':    view.webContents.navigationHistory.canGoBack()    && view.webContents.goBack();    break;
    case 'forward': view.webContents.navigationHistory.canGoForward() && view.webContents.goForward(); break;
    case 'reload':  view.webContents.reload(); break;
    case 'stop':    view.webContents.stop(); break;
    case 'home':    view.webContents.loadURL('https://spark-xplorer-frontend-u5ls.vercel.app/'); break;
    case 'url':     view.webContents.loadURL(url); break;
  }
});

app.whenReady().then(() => {
  //console.log('App is ready, creating window');
  createWindow();
  app.on('activate', () => { 
    //console.log('App activated');
    if (!BrowserWindow.getAllWindows().length) createWindow(); 
  });
});

app.on('window-all-closed', () => {
  //console.log('All windows closed');
  // Stop polling when all windows are closed
  stopConfigPolling();
  
  // Clear any pending startup timeouts
  if (startupTimeoutId) {
    clearTimeout(startupTimeoutId);
    startupTimeoutId = null;
  }
});

// Handle application quit
app.on('will-quit', () => {
  //console.log('App will quit');
  // Stop polling when app is quitting
  stopConfigPolling();
  
  // Clear any pending startup timeouts
  if (startupTimeoutId) {
    clearTimeout(startupTimeoutId);
    startupTimeoutId = null;
  }
  
  // Remove OS-level scheduler on quit if autoStartup is disabled
  if (!deviceConfig.autoStartup) {
    removeOSLevelScheduler();
  }
});