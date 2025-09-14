const { exec } = require("child_process");

const linuxScheduler = {
    scheduleAppStartup(hour, minute, appPath) {
        const cronJob = `${parseInt(minute, 10)} ${parseInt(hour, 10)} * * * "${appPath}"`;

        // Append job to crontab
        const cmd = `(crontab -l 2>/dev/null; echo "${cronJob}") | crontab -`;

        exec(cmd, (err, stdout, stderr) => {
            if (err) {
                console.error("❌ Failed to schedule cron job:", stderr);
            } else {
                console.log("✅ Cron job scheduled:", cronJob);
            }
        });
    }
};

module.exports = { linuxScheduler };
