function setupRequestMonitoring(session) {
  session.defaultSession.webRequest.onBeforeSendHeaders(async(details, callback) => {
    try {
      const url = new URL(details.url);
      const isApiHost = /(^|\.)sparkbridges\.com$/i.test(url.host);
      if (isApiHost && /\/api\/v1\/users\/me$/i.test(url.pathname)) {
         // Normalize header keys to case-insensitive lookup
        const headers = details.requestHeaders || {};
        const headerKey = Object.keys(headers).find(k => k.toLowerCase() === 'authorization');
        console.log('🔑 Captured API Token from header6', headerKey);
        const authHeader = headerKey ? headers[headerKey] : undefined;
        if (authHeader && typeof authHeader === 'string') {
          const parts = authHeader.split(' ');
          const token = parts.length === 2 ? parts[1] : undefined;
          if (token) {
            console.log('🔑 Captured API Token from header5', token);
            setApiToken(token);
            await saveApiToken(token);
            console.log('🔑 Captured API Token from header6', token);
            const apiToken = await getApiToken();
            console.log('🔑 Captured API Token from header17', apiToken);
            
           const LoggedInUser = await getLoggedInUser();
           console.log('🔑 Captured API Token from header7', LoggedInUser);
           const loggedInUser = await saveLoggedInUser(LoggedInUser)
           const getLoggedInUser2 = await keytar.getPassword(KEYTAR_SERVICE, LOGGED_IN_USER);
           console.log('🔑 Captured API Token from header81', getLoggedInUser2);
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
