const { saveDeviceId, registerDevice, saveApiToken, saveLoggedInUser, fetchLoggedInUser, processDeviceSettings} = require('../api');
const { getMainWindow } = require('../windowManager');
const {showKillButtonNow, hideKillButtonNow} = require('../killButtonManager');

function setupRequestMonitoring(session) {
  session.defaultSession.webRequest.onBeforeSendHeaders(async(details, callback) => {    
    try {
      const win = getMainWindow();
      const url = new URL(details.url);
      const method = details.method
      const isApiHost = /(^|\.)sparkbridges\.com$/i.test(url.host);
      if (isApiHost && /\/api\/v1\/users\/me$/i.test(url.pathname) && method == "GET") {

         // Normalize header keys to case-insensitive lookup
        const headers = details.requestHeaders || {};
        const headerKey = Object.keys(headers).find(k => k.toLowerCase() === 'authorization');
        const authHeader = headerKey ? headers[headerKey] : undefined;
        if (authHeader && typeof authHeader === 'string') {
          const parts = authHeader.split(' ');
          const token = parts.length === 2 ? parts[1] : undefined;
          
          if (token) {
            await saveApiToken(token);            
           const loggedInUser = await fetchLoggedInUser();                                            
           await saveLoggedInUser(loggedInUser.data)  
                    
           const device = await registerDevice()           
           
           await saveDeviceId(device.data)
           const roles = loggedInUser?.data?.roles ?? [];
            
            if(!roles.length || roles.length <= 0){
              return false
            }

            if(roles.includes('scholar')){
              await processDeviceSettings(loggedInUser.data)
            }else {
              showKillButtonNow(win);              
            }

           
          }
        }
      }
      if (isApiHost && /\/api\/v1\/auth\/logout$/i.test(url.pathname)) {
        hideKillButtonNow(win);            
      }
    } catch (err) {
      // swallow
    } finally {
      callback({ requestHeaders: details.requestHeaders });
    }
  });
}

module.exports = { setupRequestMonitoring };
