// adminHelper.js
const sudo = require("sudo-prompt");
const { execSync } = require("child_process");
const path = require("path");

function isElevated() {
  try {
    execSync("net session", { stdio: "ignore" }); 
    return true;
  } catch {
    return false;
  }
}

function relaunchAsAdmin() {
  return new Promise((resolve, reject) => {
    const options = { name: "XplorerLockdown" };
    const electronPath = process.execPath;
    const appPath = path.dirname(electronPath);

    const cmd = `"${electronPath}" "${appPath}"`;

    sudo.exec(cmd, options, (error) => {
      if (error) reject(error);
      else resolve(true);
    });
  });
}

module.exports = { isElevated, relaunchAsAdmin };
