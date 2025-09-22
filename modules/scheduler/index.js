const os = require("os");

const { schedulerUtil } = require("./schedulerutil");
const { windowScheduler } = require("./windowscheduler");
const { macScheduler } = require("./macscheduler");
const { linuxScheduler } = require("./linuxscheduler");


const scheduler = {
    /**
     * Schedule an Electron app to run daily at a specific time
     * @param {string} hour - Hour in 24h format ("08", "20", etc.)
     * @param {string} minute - Minute ("00"–"59")
     * @param {string} appPath - Absolute path to the app executable
     */
    appStartup(hour, minute) {
        const platform = os.platform();
        const appPath = schedulerUtil.getAppPath();
        console.log("Scheduling app:", { platform, hour, minute, appPath });

        switch (platform) {  
            case "win32":
            windowScheduler.scheduleAppStartup(hour, minute, appPath);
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
    }
};

module.exports = { scheduler };