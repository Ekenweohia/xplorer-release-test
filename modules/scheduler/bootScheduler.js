const { exec } = require("child_process");

const bootScheduler = {
    scheduleOnBoot(exePath) {
        console.log("Scheduling app to run on boot with path:", exePath);
        
        const taskName = "XplorerPlusBootStart";

        // /SC ONSTART means run when Windows boots
        const createCmd = `SCHTASKS /Create /TN "${taskName}" /TR "\\"${exePath}\\"" /SC ONSTART /RL HIGHEST /F /IT /RU "${process.env.USERNAME}"`;

        exec(createCmd, (err, stdout, stderr) => {
            if (err) {
                console.error("Failed to create boot task:", stderr);
                return;
            }
            console.log("✅ Boot task created with schtasks");

            // Patch via PowerShell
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
                Write-Output "✅ Boot task patched successfully"
            `;

            const psBuffer = Buffer.from(psScript, "utf16le");
            const psEncoded = psBuffer.toString("base64");
            const psCmd = `powershell -ExecutionPolicy Bypass -EncodedCommand ${psEncoded}`;

            exec(psCmd, (err, stdout, stderr) => {
                if (err) {
                    console.error("PowerShell patch failed:", stderr);
                    return;
                }
                console.log("✅ Boot task created and patched (interactive + battery fix).");
            });
        });
    }
};

module.exports = { bootScheduler };
