const schedule = require("node-schedule");
const apiManager = require("./api");

const USAGE_CRON = "*/10 * * * * *"; 
let usageJob = null;

/**
 * Starts the usage tracking job.
 */
async function startUsageTracking(cronExpression = USAGE_CRON) {
  console.log("[UsageTracker] Starting usage tracking with cron:", cronExpression);
  cancelUsageTracking();

  usageJob = schedule.scheduleJob(cronExpression, async () => {
    try {
      const token = await apiManager.getApiToken();
      if (!token) {
        console.warn("[UsageTracker] No API token. Skipping usage update.");
        return;
      }

      const user = await apiManager.getLoggedInUser();
      if (!user || !(user.roles || []).includes("scholar")) {
        console.warn("[UsageTracker] No scholar user logged in. Skipping usage update.");
        return;
      }

      // Just tell apiManager to increment by 5 mins
      await apiManager.updateUsageTimeConfig(5);
    } catch (err) {
      console.error("[UsageTracker] Error updating usage:", err);
    }
  });
}

/**
 * Cancels the usage tracking job.
 */
function cancelUsageTracking() {
  if (usageJob) {
    try {
      usageJob.cancel();
      console.log("[UsageTracker] Job cancelled.");
    } catch (err) {
      console.warn("[UsageTracker] Failed to cancel job:", err);
    } finally {
      usageJob = null;
    }
  }
}

module.exports = { startUsageTracking, cancelUsageTracking };
