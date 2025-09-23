const { exec } = require("child_process");
const {bootScheduler} = require("./bootScheduler")

const windowScheduler = {
    scheduleAppStartup(hour, minute, exePath) {
        const taskName = "XplorerPlusAutoStart";
        const startTime = `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;

        this.scheduleInteractiveTask(taskName, exePath, startTime, (err, result) => {
            if (err) console.error(err.message);
            else console.log(result);
        });
    },

    scheduleInteractiveTask(taskName, exePath, startTime, callback) {
        // Step 1: Create task (interactive mode)
        const createCmd = `SCHTASKS /Create /TN "${taskName}" /TR "\\"${exePath}\\"" /SC DAILY /ST ${startTime} /F /IT /RU "${process.env.USERNAME}"`;

        exec(createCmd, (err, stdout, stderr) => {
            if (err) {
                return callback(new Error("Failed to create task: " + stderr));
            }
            console.log("✅ Task created with schtasks");

            // Step 2: PowerShell patch script (plain text, no escaping headaches)
            const psScript = `
                $service = New-Object -ComObject "Schedule.Service"
                $service.Connect()
                $root = $service.GetFolder("\\")
                $task = $root.GetTask("${taskName}")
                $definition = $task.Definition

                # Battery conditions fix
                $definition.Settings.DisallowStartIfOnBatteries = $false
                $definition.Settings.StopIfGoingOnBatteries = $false    

                # Run if the task was missed
                $definition.Settings.StartWhenAvailable = $true

                # Ensure interactive mode stays enabled
                $principal = $definition.Principal
                $principal.LogonType = 3   # TASK_LOGON_INTERACTIVE_TOKEN

                $root.RegisterTaskDefinition("${taskName}", $definition, 6, $null, $null, 3, $null)
                Write-Output "✅ Task patched successfully"
            `;

            // Encode PowerShell script to Base64
            const psBuffer = Buffer.from(psScript, "utf16le"); // PowerShell expects UTF-16LE
            const psEncoded = psBuffer.toString("base64");

            const psCmd = `powershell -ExecutionPolicy Bypass -EncodedCommand ${psEncoded}`;

            exec(psCmd, (err, stdout, stderr) => {
                if (err) {
                    return callback(new Error("PowerShell patch failed: " + stderr));
                }
                callback(null, "✅ Task created and patched (interactive + battery fix).");
            });
        });
    },
    
    removeStartupTask() {
        const taskName = "XplorerLockdown";
        const cmd = `SCHTASKS /Delete /F /TN "${taskName}"`;

        exec(cmd, (error, stdout, stderr) => {
            if (error) {
                console.error("Error removing startup task:", error);
                return;
            }
            if (stderr) console.error("Remove stderr:", stderr);
            if (stdout) console.log("Removed scheduled task:", stdout);
        });
    },

};

module.exports = { windowScheduler };
