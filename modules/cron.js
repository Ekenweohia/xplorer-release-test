const schedule = require('node-schedule');
const apiManager = require('./api');
const {showKillButtonNow} = require('./killButtonManager')
const {getMainWindow} = require('./windowManager')
const DEFAULT_CRON = '*/1 * * * *'; // Every 2 minutes
let configPollJob = null;

/**
 * Starts the scheduled polling for device configuration.
 * Cancels any existing polling job before starting a new one.
 * 
 * @param {string} [cronExpression=DEFAULT_CRON] - A valid CRON expression.
 */
async function startConfigPolling(cronExpression = DEFAULT_CRON) {
    console.log('Starting config polling with cron:', cronExpression);
    cancelConfigPolling(); // Ensure only one job runs at a time
 
  configPollJob = schedule.scheduleJob(cronExpression, async () => {
    try {
       const token = await apiManager.getApiToken();
      if (!token) {
        console.warn('[ConfigPolling] No API token available. Polling skipped.');
        return true;
      }
      await fetchDeviceCommands(); 
    } catch (err) {
      console.error('[ConfigPolling] Unexpected error:', err);
    }
  });

    configPollJob = schedule.scheduleJob(cronExpression, async () => {
        try {
            const token = await apiManager.getApiToken();
            if (!token) {
                console.warn('[ConfigPolling] No API token available. Polling skipped.');
                return true;
            }

            await handleConfigPolling();
        } catch (err) {
            console.error('[ConfigPolling] Unexpected error:', err);
        }
    });

    console.log(`[ConfigPolling] Job started with CRON: ${cronExpression}`);
}

/**
 * Cancels the current config polling job, if any.
 */
function cancelConfigPolling() {
    if (configPollJob) {
        try {
            configPollJob.cancel();
            console.log('[ConfigPolling] Job cancelled.');
        } catch (err) {
            console.warn('[ConfigPolling] Failed to cancel job:', err);
        } finally {
            configPollJob = null;
        }
    }
}

/**
 * Handles a single config polling cycle.
 */
async function fetchDeviceCommands() {
  const pendingDeviceCommands = await apiManager.fetchPendingDeviceCommands();
  console.log(pendingDeviceCommands);
  
  if(!pendingDeviceCommands || !pendingDeviceCommands.data){
    return false
  }

   const fetchSettingCommand = pendingDeviceCommands.data.find(command => command.type == 'fetch_settings')
   const shutdownCommand = pendingDeviceCommands.data.find(command => command.type == 'shutdown')
   console.log('isTriggerFetchSettings', fetchSettingCommand);
   
    if(fetchSettingCommand){
      const loggedInUser = await apiManager.getLoggedInUser()
      await apiManager.processDeviceSettings(loggedInUser)
      const deviceid = await apiManager.getDeviceId()      
      await apiManager.updateDeviceCommandToSuccessful(deviceid,fetchSettingCommand.id)
    }

    if(shutdownCommand){
      const win = getMainWindow();
      showKillButtonNow(win);
      const deviceid = await apiManager.getDeviceId()
      await apiManager.updateDeviceCommandToSuccessful(deviceid,shutdownCommand.id)      
    }

    if (!scholarSettings || !Array.isArray(scholarSettings.data) || scholarSettings.data.length === 0) {
        console.warn("[ConfigPolling] No scholar settings returned.");
        return false;
    }

    const usageSettings = scholarSettings.data.find(setting => setting.type === 'usage_period');
    console.log('[ConfigPolling] Scholar settings fetched:', scholarSettings);
    console.log('[ConfigPolling] Usage settings:', usageSettings);

    if (usageSettings && usageSettings.type === 'usage_period') {
        const startUpTime = usageSettings.value?.from;
        const endTime = usageSettings.value?.to;

        console.log("[ConfigPolling] Startup time:", startUpTime, "End time:", endTime);

        if (startUpTime && endTime) {
            apiManager.saveUsageHoursSettingsToJSONFile(startUpTime, endTime);
        } else {
            console.warn("[ConfigPolling] usageSettings.value is missing 'from' or 'to'");
        }
    } else {
        console.warn("[ConfigPolling] No 'usage_period' setting found");
    }
}


module.exports = {
    startConfigPolling,
    stopConfigPolling: cancelConfigPolling,
};
