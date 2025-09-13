const configManager = require('./configmanager');
const deviceManager = require('./devicemanager');
const apiManager = require('./apiManager');

const CONFIG_POLL_INTERVAL = 2 * 60 * 1000; // 2 minutes
let configPollIntervalId = null;
let startupTimeoutId = null;

function startConfigPolling() {
 // console.log('Starting config polling');
  if (configPollIntervalId) {
   // console.log('Clearing existing config polling interval');
    clearInterval(configPollIntervalId);
  }
  
  // Only start polling if we have an API token
  if (!apiManager.getApiToken()) {
   // console.log('Cannot start config polling: no API token');
    return;
  }
  
  //console.log('Setting up config polling interval:', CONFIG_POLL_INTERVAL, 'ms');
  configPollIntervalId = setInterval(async () => {
   // console.log('Config polling interval triggered');
    try {
      // Check for logged in user and fetch config if scholar
      const loggedInUser = await deviceManager.getLoggedInUser();
      if (loggedInUser.success) {
        const isScholar = true; // loggedInUser.data.roles.includes("scholar")
        if (isScholar) {
          const scholarId = 200; // loggedInUser.data.scholar.id
         // console.log("IsScholar", scholarId);
          const scholarSettings = await deviceManager.fetchDeviceConfig(scholarId);
         // console.log(scholarSettings);
        }
      }
      
      setupAutoShutdown();
      scheduleStartup();
      setupOSLevelScheduler();
    } catch (error) {
     // console.error('Error during config polling:', error);
    }
  }, CONFIG_POLL_INTERVAL);
}

function stopConfigPolling() {
 // console.log('Stopping config polling');
  if (configPollIntervalId) {
    clearInterval(configPollIntervalId);
    configPollIntervalId = null;
  }
}

function scheduleStartup() {
//  console.log('Scheduling startup');
  // Clear any existing startup timeout
  clearStartupTimeout();
  
  const config = configManager.getConfig();
  
  // If auto startup is disabled, do nothing
  if (!config.autoStartup || !config.startupTime) {
   // console.log('Auto startup disabled or no startup time configured');
    return;
  }
  
  function parseTime(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return { hours, minutes };
  }
  
  function calculateStartupTime() {
    const now = new Date();
    const startupTime = parseTime(config.startupTime);
    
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
  //  console.log('Auto-startup triggered by configuration');
    
    // Relaunch the application
    app.relaunch();
    app.exit(0);
  }, timeUntilStartup);
  
 // console.log(`Scheduled startup in ${Math.round(timeUntilStartup / 1000 / 60)} minutes`);
}

function clearStartupTimeout() {
  if (startupTimeoutId) {
   // console.log('Clearing existing startup timeout');
    clearTimeout(startupTimeoutId);
    startupTimeoutId = null;
  }
}

function setupAutoShutdown() {
  //console.log('Setting up auto-shutdown');
  const config = configManager.getConfig();
  
  if (!config.autoShutdown) {
  //  console.log('Auto-shutdown disabled');
    return;
  }

  function parseTime(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return { hours, minutes };
  }

  function scheduleShutdown() {
    const now = new Date();
    const shutdownTime = parseTime(config.shutdownTime);
    
    const shutdownDate = new Date();
    shutdownDate.setHours(shutdownTime.hours, shutdownTime.minutes, 0, 0);
    
    // If shutdown time is already past today, schedule for tomorrow
    if (shutdownDate <= now) {
      shutdownDate.setDate(shutdownDate.getDate() + 1);
    }
    
    const timeUntilShutdown = shutdownDate - now;
  //  console.log('Time until shutdown:', timeUntilShutdown, 'ms');
    
    setTimeout(() => {
    //  console.log('Auto-shutdown triggered by configuration');
      app.exit(0);
    }, timeUntilShutdown);
  }

  scheduleShutdown();
}

function setupOSLevelScheduler() {
 // console.log('Setting up OS level scheduler');
  // Implementation for OS-level scheduling would go here
}

function removeOSLevelScheduler() {
 // console.log('Removing OS level scheduler');
  // Implementation for removing OS-level scheduling would go here
}

module.exports = {
  startConfigPolling,
  stopConfigPolling,
  scheduleStartup,
  clearStartupTimeout,
  setupAutoShutdown,
  setupOSLevelScheduler,
  removeOSLevelScheduler
};