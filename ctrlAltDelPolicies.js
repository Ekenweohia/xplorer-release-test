// const { exec } = require("child_process");
// const WinReg = require("winreg");

// /**
//  * Helper: set registry value safely
//  */
// function setRegistryValue(hive, path, name, value) {
//   return new Promise((resolve) => {
//     const regKey = new WinReg({ hive, key: path });

//     regKey.set(name, WinReg.REG_DWORD, value, (err) => {
//       if (err) {
//         console.warn(`⚠️ Failed to set ${hive}\\${path}\\${name}: ${err.message}`);
//         resolve(false);
//       } else {
//         console.log(`✅ Set ${hive}\\${path}\\${name} = ${value}`);
//         resolve(true);
//       }
//     });
//   });
// }

// /**
//  * Force gpupdate to apply changes immediately
//  */
// function refreshPolicies() {
//   return new Promise((resolve) => {
//     exec("gpupdate /force", (err, stdout, stderr) => {
//       if (err) {
//         console.warn("⚠️ Failed to refresh group policies:", stderr || err.message);
//         resolve(false);
//       } else {
//         console.log("🔄 Group policies refreshed.");
//         resolve(true);
//       }
//     });
//   });
// }

// /**
//  * Applies Ctrl+Alt+Del restrictions (requires admin)
//  */
// async function applyCtrlAltDelRestrictions() {
//   console.log("🔒 Applying Ctrl+Alt+Del restrictions (requires admin)...");

//   const systemPoliciesPath = "\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System";
//   const explorerPoliciesPath = "\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer";

//   // System policies
//   const systemPoliciesToSet = {
//     "HideFastUserSwitching": 1,   // Hide "Switch user"
//     "DisableLockWorkstation": 1,  // Hide "Lock"
//     "DisableTaskMgr": 1,          // Disable Task Manager
//   };

//   // Explorer policies for Sign out
//   const explorerPoliciesToSet = {
//     "StartMenuLogOff": 1,   // Hide "Sign out / Log off"
//     "NoLogoff": 1,          // Extra enforcement
//     "DisableLogoff": 1,     // Enforce hide via System too
//   };

//   let results = [];

//   // Apply System policies
//   for (const [policyName, policyValue] of Object.entries(systemPoliciesToSet)) {
//     const success = await setRegistryValue(WinReg.HKLM, systemPoliciesPath, policyName, policyValue);
//     results.push(success);
//   }

//   // Apply Explorer policies (HKLM + HKCU for reliability)
//   for (const [policyName, policyValue] of Object.entries(explorerPoliciesToSet)) {
//     const successLM = await setRegistryValue(WinReg.HKLM, explorerPoliciesPath, policyName, policyValue);
//     const successCU = await setRegistryValue(WinReg.HKCU, explorerPoliciesPath, policyName, policyValue);
//     results.push(successLM && successCU);
//   }

//   // Refresh policies
//   await refreshPolicies();

//   if (results.includes(false)) {
//     console.error("❌ Some restrictions failed. Run Electron as Administrator.");
//   } else {
//     console.log("✅ Ctrl+Alt+Del restrictions applied. Explorer restart may be needed.");
//   }
// }

// /**
//  * Removes restrictions
//  */
// async function removeCtrlAltDelRestrictions() {
//   console.log("🔓 Removing Ctrl+Alt+Del restrictions (requires admin)...");

//   const systemPoliciesPath = "\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System";
//   const explorerPoliciesPath = "\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer";

//   const systemPoliciesToRemove = {
//     "HideFastUserSwitching": 0,
//     "DisableLockWorkstation": 0,
//     "DisableTaskMgr": 0,
//     "DisableChangePassword": 0,
//     "DisableLogoff": 0,
//   };

//   const explorerPoliciesToRemove = {
//     "StartMenuLogOff": 0,
//     "NoLogoff": 0,
//   };

//   let results = [];

//   for (const [policyName, policyValue] of Object.entries(systemPoliciesToRemove)) {
//     const success = await setRegistryValue(WinReg.HKLM, systemPoliciesPath, policyName, policyValue);
//     results.push(success);
//   }

//   for (const [policyName, policyValue] of Object.entries(explorerPoliciesToRemove)) {
//     const successLM = await setRegistryValue(WinReg.HKLM, explorerPoliciesPath, policyName, policyValue);
//     const successCU = await setRegistryValue(WinReg.HKCU, explorerPoliciesPath, policyName, policyValue);
//     results.push(successLM && successCU);
//   }

//   await refreshPolicies();

//   if (results.includes(false)) {
//     console.error("❌ Failed to remove some restrictions. Run as Administrator.");
//   } else {
//     console.log("✅ Ctrl+Alt+Del restrictions removed. Explorer restart may be needed.");
//   }
// }

// module.exports = {
//   applyCtrlAltDelRestrictions,
//   removeCtrlAltDelRestrictions
// };
