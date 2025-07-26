const { app, BrowserWindow, session, ipcMain, globalShortcut, BrowserView, Menu } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { machineIdSync } = require('node-machine-id');
const fetch = require('node-fetch');

const DEMO_PORT = 4000;
const DEMO_PATH = '/demo-shutdown';

function startShutdownServer() {
  http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === DEMO_PATH) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('Demo: shutting down SparkXplorer');
      app.exit(0);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  }).listen(DEMO_PORT, '0.0.0.0');
}
startShutdownServer();

const ID_FILE = path.join(app.getPath('userData'), 'device-id.txt');
const deviceId = fs.existsSync(ID_FILE)
  ? fs.readFileSync(ID_FILE, 'utf8')
  : (fs.writeFileSync(ID_FILE, machineIdSync()), machineIdSync());

const WL_FILE = path.join(__dirname, 'whitelist.txt');
const WHITELIST = fs.readFileSync(WL_FILE, 'utf8')
  .split(/\r?\n/)
  .map(l => l.trim().toLowerCase())
  .filter(l => l && !l.startsWith('#'));

ipcMain.handle('get-whitelist', () => WHITELIST);
ipcMain.handle('update-whitelist', async () => {
  try {
    const res = await fetch('https://api.sparkxplorer.com/user/whitelist');
    const doms = await res.json();
    WHITELIST.length = 0;
    doms.forEach(d => WHITELIST.push(String(d).trim().toLowerCase()));
    return WHITELIST;
  } catch {
    return WHITELIST;
  }
});

ipcMain.handle('kill-app', () => { app.exit(0); return true; });

let win;
let views = [];
let activeViewId = null;
const navigationStates = new Map();
const listenerRefs = new Map();

function trackNavigationState(view) {
  const events = ['did-start-loading','did-stop-loading','did-navigate','did-navigate-in-page','page-title-updated'];
  const updateState = () => {
    const state = {
      url: view.webContents.getURL(),
      title: view.webContents.getTitle(),
      canGoBack: view.webContents.navigationHistory.canGoBack(),
      canGoForward: view.webContents.navigationHistory.canGoForward(),
      isLoading: view.webContents.isLoading()
    };
    navigationStates.set(view.webContents.id, state);
    if (win && !win.isDestroyed()) {
      win.webContents.send('tab-updated', { viewId: view.webContents.id, ...state });
    }
  };
  
  events.forEach(evt => view.webContents.on(evt, updateState));
  updateState();
  
  listenerRefs.set(view.webContents.id, () => {
    events.forEach(evt => view.webContents.removeListener(evt, updateState));
  });
}

function attachView(view) {
  views.forEach(v => { try { win.removeBrowserView(v); } catch {} });
  win.addBrowserView(view);
  const [w, h] = win.getContentSize();
  view.setBounds({ x: 0, y: 88, width: w, height: h - 88 });
  view.setAutoResize({ width: true, height: true });
  activeViewId = view.webContents.id;
  if (win && !win.isDestroyed()) win.webContents.send('active-view-changed', activeViewId);
}

function attachWindowOpenHandler(view) {
  view.webContents.setWindowOpenHandler(({ url }) => {
    const newView = new BrowserView({ webPreferences: { contextIsolation: true } });
    views.push(newView);
    attachWindowOpenHandler(newView);
    trackNavigationState(newView);
    newView.webContents.loadURL(url).catch(() => {});
    attachView(newView);
    if (win && !win.isDestroyed()) {
      win.webContents.send('tab-created', { viewId: newView.webContents.id, url, title: 'Loading...' });
    }
    return { action: 'deny' };
  });
}

function createWindow() {
  win = new BrowserWindow({
    fullscreen: true,
    kiosk: true,
    frame: false,
    skipTaskbar: true,
    closable: false,
    minimizable: false,
    maximizable: false,
    movable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });

  win.setMaxListeners(20);

  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    const url = details.url;
    if (url.startsWith('file://') || url === 'about:blank' || url.startsWith('data:')) return cb({ cancel: false });
    let host;
    try { host = new URL(url).host.toLowerCase(); } catch { return cb({ cancel: false }); }
    const allowed = WHITELIST.some(entry =>
      entry.startsWith('*.') ? host.endsWith(entry.slice(1)) : host === entry || host.endsWith(`.${entry}`)
    );
    cb({ cancel: !allowed });
  });
  session.defaultSession.webRequest.onBeforeRedirect(() => {});

  win.loadFile('index.html');

  const homeView = new BrowserView({ webPreferences: { contextIsolation: true } });
  views.push(homeView);
  attachWindowOpenHandler(homeView);
  trackNavigationState(homeView);
  homeView.webContents.loadURL('https://www.sparkxplorer.com');
  attachView(homeView);

  ['Esc','Alt+Escape','Alt+F4','Ctrl+W','Command+W','Ctrl+Q','Command+Q','Ctrl+F4','CommandOrControl+W','CommandOrControl+Q']
    .forEach(accel => globalShortcut.register(accel, () => {}));

  if (!app.isPackaged) globalShortcut.register('Control+Shift+I', () => win.webContents.toggleDevTools());

  // only add the close-handler if not already registered
  if (win.listenerCount('close') === 0) {
    win.on('close', e => e.preventDefault());
  }

  // only add the resize-handler if not already registered
  if (win.listenerCount('resize') === 0) {
    win.on('resize', () => {
      const v = views.find(v => v.webContents.id === activeViewId);
      if (v) attachView(v);
    });
  }

  const menu = Menu.buildFromTemplate([
    { label: 'File', submenu: [
        { label: 'New Tab', accelerator: 'Ctrl+T', click() { win.webContents.send('menu-new-tab'); } },
        { label: 'Reload', accelerator: 'Ctrl+R', click() { win.webContents.send('menu-reload'); } },
        { role: 'quit' }
      ] },
    { label: 'View', submenu: [ { role: 'toggledevtools' }, { type: 'separator' }, { role: 'zoomin' }, { role: 'zoomout' }, { role: 'resetzoom' } ] },
    { label: 'Edit', submenu: [ { role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectall' } ] }
  ]);
  Menu.setApplicationMenu(menu);
}

ipcMain.handle('create-tab', async (_e, url) => {
  const view = new BrowserView({ webPreferences: { contextIsolation: true } });
  views.push(view);
  attachWindowOpenHandler(view);
  trackNavigationState(view);
  try { await view.webContents.loadURL(url); attachView(view); return view.webContents.id; } catch { return null; }
});

ipcMain.handle('switch-tab', (_e, viewId) => {
  const view = views.find(v => v.webContents.id === viewId);
  if (!view) return false;
  attachView(view);
  return true;
});

ipcMain.handle('close-tab', (_e, viewId) => {
  const idx = views.findIndex(v => v.webContents.id === viewId);
  if (idx === -1) return false;
  const [view] = views.splice(idx, 1);
  const cleanup = listenerRefs.get(viewId);
  if (cleanup) cleanup();
  listenerRefs.delete(viewId);
  navigationStates.delete(viewId);
  if (view) { win.removeBrowserView(view); view.webContents.destroy(); }
  if (activeViewId === viewId) {
    const next = views[idx] || views[idx - 1];
    if (next) attachView(next);
  }
  return true;
});

ipcMain.on('navigate', (_e, { viewId, action, url }) => {
  const view = views.find(v => v.webContents.id === viewId);
  if (!view) return;
  switch (action) {
    case 'back':    view.webContents.navigationHistory.canGoBack()    && view.webContents.goBack();    break;
    case 'forward': view.webContents.navigationHistory.canGoForward() && view.webContents.goForward(); break;
    case 'reload':  view.webContents.reload(); break;
    case 'stop':    view.webContents.stop(); break;
    case 'home':    view.webContents.loadURL('https://www.sparkxplorer.com'); break;
    case 'url':     view.webContents.loadURL(url); break;
  }
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

app.on('window-all-closed', () => {
  // no-op
});
