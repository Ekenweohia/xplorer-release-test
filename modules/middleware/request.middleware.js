const { getMainWindow } = require('../windowManager');
const {showKillButtonNow} = require('../killButtonManager');
const {fetchLoggedInUser, registerDevice, saveApiToken, saveLoggedInUser, saveDeviceId, processDeviceSettings} = require('../api');

function setupRequestMonitoring(session) {
  session.defaultSession.webRequest.onBeforeSendHeaders(async(details, callback) => {
    try {
      const url = new URL(details.url);
      const isApiHost = /(^|\.)sparkbridges\.com$/i.test(url.host);
      if (isApiHost && /\/api\/v1\/users\/me$/i.test(url.pathname)) {
         // Normalize header keys to case-insensitive lookup
        const headers = details.requestHeaders || {};
        const headerKey = Object.keys(headers).find(k => k.toLowerCase() === 'authorization');
        const authHeader = headerKey ? headers[headerKey] : undefined;
        if (authHeader && typeof authHeader === 'string') {
          const parts = authHeader.split(' ');
          const token = parts.length === 2 ? parts[1] : undefined;
          if (token) {
            const win = getMainWindow();
            showKillButtonNow(win);
            await saveApiToken(token);
           const loggedInUser = await fetchLoggedInUser();                      
           const response = await saveLoggedInUser(loggedInUser.data)
           console.log(response);
           
           const device = await registerDevice()
           await saveDeviceId(device.data)
           console.log(device);
           const roles = user?.data?.roles ?? [];
            if(!Array.isArray(roles)){
              return false
            }
            if(roles.includes('scholar')){
              await processDeviceSettings(loggedInUser.data)
              // trigger the kill button if there is a settings with type 'shutdown'
            }else {
              
            }

           
          }
        }
      }
    } catch (err) {
      // swallow
    } finally {
      callback({ requestHeaders: details.requestHeaders });
    }
  });
}

module.exports = { setupRequestMonitoring };
