const { exec } = require("child_process");
const fs = require("fs");
const path = require("path");

const macScheduler = {
    scheduleAppStartup(hour, minute, exePath) {
        const taskName = "com.xplorerplus.autostart";
        const plistPath = path.join(
            process.env.HOME,
            "Library/LaunchAgents",
            `${taskName}.plist`
        );

        // Convert hour + minute to integers
        const startHour = parseInt(hour, 10);
        const startMinute = parseInt(minute, 10);

        // Build the plist XML
        const plistContent = `<?xml version="1.0" encoding="UTF-8"?>
        <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" 
        "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
        <plist version="1.0">
        <dict>
            <key>Label</key>
            <string>${taskName}</string>

            <key>ProgramArguments</key>
            <array>
                <string>${exePath}</string>
            </array>

            <key>StartCalendarInterval</key>
            <dict>
                <key>Hour</key>
                <integer>${startHour}</integer>
                <key>Minute</key>
                <integer>${startMinute}</integer>
            </dict>

            <key>RunAtLoad</key>
            <true/>
            <key>StandardOutPath</key>
            <string>/tmp/${taskName}.out</string>
            <key>StandardErrorPath</key>
            <string>/tmp/${taskName}.err</string>
        </dict>
        </plist>`;

        // Save plist to ~/Library/LaunchAgents
        fs.writeFileSync(plistPath, plistContent, "utf8");

        // Load it with launchctl
        exec(`launchctl unload ${plistPath}; launchctl load ${plistPath}`, (err, stdout, stderr) => {
            if (err) {
                console.error("❌ Failed to load LaunchAgent:", stderr);
            } else {
                console.log("✅ LaunchAgent scheduled:", plistPath);
            }
        });
    }
};

module.exports = { macScheduler };
