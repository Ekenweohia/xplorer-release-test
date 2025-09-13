const configManager = require('./configmanager');
const deviceManager = require('./devicemanager');
const apiManager = require('./apimanager');
const securityManager = require('./securitymanager');
const tabManager = require('./tabmanager');
const schedulerManager = require('./schedulermanager');

// Initialize all modules
function initializeModules() {
 // console.log('Initializing modules...');
  configManager.initialize();
  apiManager.initialize();
  securityManager.initialize();
}

module.exports = {
  initializeModules,
  configManager,
  deviceManager,
  apiManager,
  securityManager,
  tabManager,
  schedulerManager
};