const schedulerUtil = {
    /**
     * Get the correct executable path for the packaged Electron app
     */
    getAppPath() {
      if (process.env.PORTABLE_EXECUTABLE_FILE) {
        // On Windows portable builds (Electron Builder portable)
        return process.env.PORTABLE_EXECUTABLE_FILE;
      }
    
      if (process.platform === "win32") {
        // Windows installed app
        return process.execPath;
      }
    
      if (process.platform === "darwin") {
        // macOS packaged .app
        return path.join(process.execPath, "..", "..", "..", "..");
      }
    
      // Linux packaged app
      return process.execPath;
    }
};

module.exports = { schedulerUtil };