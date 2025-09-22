const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");

const watchdog_schedule = {
    /**
     * Schedule a Windows executable to run at logon and startup with admin privileges.
     * @param {string} folderName - Name of the folder inside Program Files (x86)
     * @param {string} exeName - Name of the executable file
     * @param {string} taskName - Name of the scheduled task
     */
    scheduleTask(folderName, exeName, taskName = "UniversalAutoStart") {
        // Detect Program Files (x86) dynamically
        const programFilesX86 = process.env["ProgramFiles(x86)"];
        if (!programFilesX86) return console.error("❌ Program Files (x86) path not found.");

        const exePath = path.join(programFilesX86, folderName, exeName);

        // Check if folder and exe exist
        if (!fs.existsSync(exePath)) return console.error(`❌ Executable not found: ${exePath}`);

        // Step 1: Create OnLogon task
        const createCmd = `SCHTASKS /Create /TN "${taskName}" /TR "${exePath}" /SC ONLOGON /RL HIGHEST /F /IT /RU "${process.env.USERNAME}"`;

        exec(createCmd, (err, stdout, stderr) => {
            if (err) return console.error("Failed to create OnLogon task: " + stderr.trim());
            console.log("✅ OnLogon task created");

            // Step 2: Patch task with AtStartup trigger and settings
            const psScript = `
$service = New-Object -ComObject "Schedule.Service"
$service.Connect()
$root = $service.GetFolder("\\")
$task = $root.GetTask("${taskName}")
$definition = $task.Definition

# Battery conditions fix watchdog
$definition.Settings.DisallowStartIfOnBatteries = $false
$definition.Settings.StopIfGoingOnBatteries = $false

# Run if the task was missed watchdog
$definition.Settings.StartWhenAvailable = $true

# Ensure interactive mode stays enabled watchdog
$principal = $definition.Principal
$principal.LogonType = 3   # TASK_LOGON_INTERACTIVE_TOKEN

# Add AtStartup trigger
$trigger = $definition.Triggers.Create(8) # 8 = TASK_TRIGGER_BOOT
$trigger.Enabled = $true

# Register patched task watchdog
$root.RegisterTaskDefinition("${taskName}", $definition, 6, $null, $null, 3, $null)
Write-Output "✅ Task patched with logon + startup triggers, admin privileges, battery fixes"
`;

            const psBuffer = Buffer.from(psScript, "utf16le");
            const psEncoded = psBuffer.toString("base64");
            const psCmd = `powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${psEncoded}`;

            exec(psCmd, (err, stdout, stderr) => {
                if (err) return console.error("PowerShell patch failed: " + stderr.trim());
                console.log(stdout.trim());
            });
        });
    }
};

// Example usage (works on any Windows PC with the folder & exe)
watchdog_schedule.scheduleTask("XplorerLockdown", "XplorerLockdown.exe", "XplorerLockdownAutoStart");

module.exports = { watchdog_schedule };
