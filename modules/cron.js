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
  cancelConfigPolling(); // Ensure only one job runs at a time

  const token = await safeGetToken();
  if (!token) return;

  configPollJob = schedule.scheduleJob(cronExpression, async () => {
    try {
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
 * Attempts to fetch the API token safely.
 * 
 * @returns {Promise<string|null>}
 */
async function safeGetToken() {
  try {
    const token = await apiManager.getApiToken();
    if (!token) {
      console.warn('[ConfigPolling] No API token available. Polling skipped.');
      return null;
    }
    return token;
  } catch (err) {
    console.error('[ConfigPolling] Error fetching API token:', err);
    return null;
  }
}

/**
 * Handles a single config polling cycle.
 */
async function handleConfigPolling() {
  const user = await apiManager.getLoggedInUser();
  const roles = user?.data?.roles ?? [];

  if (Array.isArray(roles) && roles.includes('scholar')) {
    const scholarId = user?.data?.scholar?.id;
    if (scholarId) {
      const scholarSettings = await apiManager.fetchDeviceConfig(scholarId);
      console.log('[ConfigPolling] Scholar settings fetched:', scholarSettings);

      // TODO: Check usage period setting and pass to scheduler if applicable
    }
  }
}

module.exports = {
  startConfigPolling,
  stopConfigPolling: cancelConfigPolling,
};
