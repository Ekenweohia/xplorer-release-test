const schedule = require('node-schedule');
const apiManager = require('./api');

const DEFAULT_CRON = '* * * * * *'; // Every 2 minutes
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
async function handleConfigPolling() {
    console.log("hello from handleConfigPolling");
    // this should fetch the device commands and not the device settings
    // the function that fetches the device settings should be called after the user logs in
    const user = await apiManager.getLoggedInUser();
    const roles = user?.data?.roles ?? [];
    const scholarId = 45; // user?.data?.scholar?.id;

    if (!Array.isArray(roles)) { // TODO: Replace with actual role check roles.includes('scholar')
        console.warn("[ConfigPolling] Roles is not an array. Skipping.");
        return false;
    }

    if (!scholarId) {
        console.warn("[ConfigPolling] Scholar ID missing. Skipping.");
        return false;
    }

    const scholarSettings = await apiManager.fetchDeviceConfig(scholarId);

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
