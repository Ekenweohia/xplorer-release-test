const fs = require('fs');
const path = require('path');

const WL_FILE = path.join(__dirname, 'whitelist.txt');
let WHITELIST = [];

function initialize() {
 // console.log('Loading whitelist from:', WL_FILE);
  try {
    WHITELIST = fs.readFileSync(WL_FILE, 'utf8')
      .split(/\r?\n/)
      .map(l => l.trim().toLowerCase())
      .filter(l => l && !l.startsWith('#'));
    //console.log('Whitelist loaded with', WHITELIST.length, 'domains');
  } catch (error) {
    //console.error('Error loading whitelist:', error);
    // Fallback whitelist
    WHITELIST = [
      'sparkxplorer.com',
      'api.sparkbridges.com',
      'www.sparkxplorer.com',
      'https://spark-xplorer-frontend-u5ls.vercel.app/',
    ];
  }
}

function setupWebRequestHandling(session) {
  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    const url = details.url;
    if (url.startsWith('file://') || url === 'about:blank' || url.startsWith('data:')) return cb({ cancel: false });
    
    let host;
    try { 
      host = new URL(url).host.toLowerCase(); 
    } catch { 
      return cb({ cancel: false }); 
    }
    
    const allowed = WHITELIST.some(entry =>
      entry.startsWith('*.') ? host.endsWith(entry.slice(1)) : host === entry || host.endsWith(`.${entry}`)
    );
    
    //console.log('Web request:', url, 'Allowed:', allowed);
    cb({ cancel: !allowed });
  });
  
  session.defaultSession.webRequest.onBeforeRedirect(() => {});
}

function getWhitelist() {
  return WHITELIST;
}

async function updateWhitelist(apiToken) {
  //console.log('Updating whitelist from server');
  if (!apiToken) {
    //console.log('Cannot update whitelist: no API token');
    return WHITELIST;
  }

  try {
    const res = await fetch('https://api.sparkbridges.com/user/whitelist', {
      headers: {
        'Authorization': `Bearer ${apiToken}`
      } 
    });
    
    if (!res.ok) {
     // console.error('Failed to fetch whitelist:', res.status);
      return WHITELIST;
    }
    
    const doms = await res.json();
    WHITELIST.length = 0;
    doms.forEach(d => WHITELIST.push(String(d).trim().toLowerCase()));
    //console.log('Whitelist updated with', WHITELIST.length, 'domains');
    return WHITELIST;
  } catch (error) {
    //console.error('Error updating whitelist:', error);
    return WHITELIST;
  }
}

module.exports = {
  initialize,
  setupWebRequestHandling,
  getWhitelist,
  updateWhitelist
};