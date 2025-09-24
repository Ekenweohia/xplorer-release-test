const os = require("os");

const { schedulerUtil } = require("./schedulerutil");
const { windowScheduler } = require("./windowscheduler");
const { macScheduler } = require("./macscheduler");
const { linuxScheduler } = require("./linuxscheduler");
const {bootScheduler} = require("./bootScheduler")

const scheduler = {
    /**
     * Schedule an Electron app to run daily at a specific time
     * @param {string} hour - Hour in 24h format ("08", "20", etc.)
     * @param {string} minute - Minute ("00"–"59")
     */
    appStartup(hour, minute) {
        console.log("scheduler.appStartup called with:", { hour, minute });
        
        const platform = os.platform();
        const appPath = schedulerUtil.getAppPath();
        console.log("Scheduling daily startup:", { platform, hour, minute, appPath });

        switch (platform) {  
            case "win32":
                windowScheduler.scheduleAppStartup(hour, minute, appPath, () => {});
                break;
            case "darwin":
                macScheduler.scheduleAppStartup(hour, minute, appPath);
                break;
            case "linux":
                linuxScheduler.scheduleAppStartup(hour, minute, appPath);
                break;
            default:
                console.error("Unsupported platform:", platform);
        }
    },

    /**
     * Schedule app to run on boot
     */
    appOnBoot() {
        const platform = os.platform();
        const appPath = schedulerUtil.getAppPath();
        console.log("Scheduling boot startup:", { platform, appPath });

        switch (platform) {
            case "win32":
                bootScheduler.scheduleOnBoot(appPath, () => {});
                break;
            case "darwin":
                macScheduler.scheduleOnBoot(appPath);
                break;
            case "linux":
                linuxScheduler.scheduleOnBoot(appPath);
                break;
            default:
                console.error("Unsupported platform:", platform);
        }
    },

    /**
     * Universal entrypoint → switch between boot & daily
     * @param {object} options
     * @param {boolean} options.startOnBoot
     * @param {string} [options.hour]
     * @param {string} [options.minute]
     */
    updateScheduler({ startOnBoot, hour, minute }) {
        const platform = os.platform();
        const appPath = schedulerUtil.getAppPath();
        console.log(appPath);
        
        console.log("Updating scheduler:", { platform, startOnBoot, hour, minute, appPath });

        if (platform === "win32") {
            console.log("Using Windows scheduler");
            
            windowScheduler.updateScheduler({ startOnBoot, hour, minute, exePath: appPath }, (err, result) => {
                if (err) console.error(err.message);
                else console.log(result);
            });
        } else {
            // TODO: Implement updateScheduler for Mac/Linux
            console.error("updateScheduler not implemented for platform:", platform);
        }
    }
};

module.exports = { scheduler };
