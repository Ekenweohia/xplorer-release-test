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
