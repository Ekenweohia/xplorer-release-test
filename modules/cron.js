const schedule = require('node-schedule');
const apiManager = require('./api');

const DEFAULT_CRON = '*/2 * * * *'; // Every 2 minutes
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
  console.log("hello fron handleConfigPolling");
  
  const user = await apiManager.getLoggedInUser();
  const roles = user?.data?.roles ?? [];

  if (Array.isArray(roles)) { // TODO: Replace with actual role check roles.includes('scholar')
    const scholarId = 45 // user?.data?.scholar?.id;
    console.log('[ConfigPolling] Logged in user is a scholar with ID:', scholarId);
    
    if (scholarId) {
      const scholarSettings = await apiManager.fetchDeviceConfig(scholarId);
      console.log('[ConfigPolling] Scholar settings fetched:', scholarSettings);
        // {
        //   id: 1,
        //   type: 'usage_period',
        //   value: [Object],
        //   parent_id: 2,
        //   scholar_id: 45,
        //   created_at: '2025-08-29T16:50:07.669Z',
        //   updated_at: '2025-09-14T00:40:50.125Z'
        // }
      // TODO: Check usage period setting and pass to scheduler if applicable
    }
  }
}

module.exports = {
  startConfigPolling,
  stopConfigPolling: cancelConfigPolling,
};
