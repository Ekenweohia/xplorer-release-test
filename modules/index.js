const apiManager = require('./api');
const securityManager = require('./securitymanager');
const tabManager = require('./tabmanager');


// Initialize all modules
function initializeModules() {
 // console.log('Initializing modules...');
  securityManager.initialize();
}

module.exports = {
  initializeModules,
  apiManager,
  securityManager,
  tabManager,
};