// adminHelper.js
const sudo = require("sudo-prompt");
const { execSync } = require("child_process");
const path = require("path");
const { app } = require("electron");

/**
 * Checks if the current process has admin privileges on Windows.
 * @returns {boolean}
 */
function isElevated() {
  try {
    execSync("net session", { stdio: "ignore" }); // fails if not admin
    return true;
  } catch {
    return false;
  }
}

/**
 * Relaunches the current Electron app with admin privileges.
 * Handles both development and packaged app modes.
 * @returns {Promise<boolean>}
 */
function relaunchAsAdmin() {
  return new Promise((resolve, reject) => {
    const options = { name: "XplorerLockdown" };

    const execPath = process.execPath; // Electron exe or packaged exe
    const appEntry = app.isPackaged ? execPath : app.getAppPath(); 
    // Packaged = exe, Dev = folder containing main.js

    const cmd = `"${execPath}" "${appEntry}"`; // wrap in quotes for spaces

    sudo.exec(cmd, options, (error) => {
      if (error) {
        reject(error);
      } else {
        resolve(true);
      }
    });
  });
}

module.exports = { isElevated, relaunchAsAdmin };
