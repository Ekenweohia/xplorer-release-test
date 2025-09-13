const { BrowserView, ipcMain } = require('electron');

let win = null;
let views = [];
let activeViewId = null;
const navigationStates = new Map();
const listenerRefs = new Map();

function initialize(mainWindow) {
  win = mainWindow;
  
  // Create initial home view
  const homeView = new BrowserView({ webPreferences: { contextIsolation: true } });
  views.push(homeView);
  attachWindowOpenHandler(homeView);
  trackNavigationState(homeView);
  homeView.webContents.loadURL('https://spark-xplorer-frontend-u5ls.vercel.app/');
  attachView(homeView);
}

function trackNavigationState(view) {
 console.log('Tracking navigation state for view:', view.webContents.id);
  const events = ['did-start-loading','did-stop-loading','did-navigate','did-navigate-in-page','page-title-updated'];
  const updateState = () => {
    const state = {
      url: view.webContents.getURL(),
      title: view.webContents.getTitle(),
      canGoBack: view.webContents.navigationHistory?.canGoBack?.() || false,
      canGoForward: view.webContents.navigationHistory?.canGoForward?.() || false,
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
 // console.log('Attaching view:', view.webContents.id);

  if (!win || win.isDestroyed()) {
   // console.warn("Main window not available, cannot attach view");
    return;
  }

  views.forEach(v => { try { win.removeBrowserView(v); } catch {} });
  try {
    win.addBrowserView(view);
    const [w, h] = win.getContentSize();
    view.setBounds({ x: 0, y: 88, width: w, height: h - 88 });
    view.setAutoResize({ width: true, height: true });
    activeViewId = view.webContents.id;
    win.webContents.send('active-view-changed', activeViewId);
  } catch (err) {
    //console.error("Error attaching view:", err);
  }
}

function attachWindowOpenHandler(view) {
  //console.log('Attaching window open handler for view:', view.webContents.id);
  view.webContents.setWindowOpenHandler(({ url }) => {
    //console.log('Window open request:', url);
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

function createTab(url) {
  //console.log('Creating tab:', url);
  const view = new BrowserView({ webPreferences: { contextIsolation: true } });
  views.push(view);
  attachWindowOpenHandler(view);
  trackNavigationState(view);
  try { 
    view.webContents.loadURL(url);
    attachView(view); 
    return view.webContents.id; 
  } catch (error) {
    //console.error('Error creating tab:', error);
    return null; 
  }
}

function switchTab(viewId) {
  //console.log('Switching to tab:', viewId);
  const view = views.find(v => v.webContents.id === viewId);
  if (!view) return false;
  attachView(view);
  return true;
}

function closeTab(viewId) {
  //console.log('Closing tab:', viewId);
  const idx = views.findIndex(v => v.webContents.id === viewId);
  if (idx === -1) return false;
  const [view] = views.splice(idx, 1);
  const cleanup = listenerRefs.get(viewId);
  if (cleanup) cleanup();
  listenerRefs.delete(viewId);
  navigationStates.delete(viewId);
  if (view) { 
    try {
      if (win && !win.isDestroyed()) win.removeBrowserView(view); 
      view.webContents.destroy();
    } catch (error) {
      //console.error('Error closing tab:', error);
    }
  }
  if (activeViewId === viewId) {
    const next = views[idx] || views[idx - 1];
    if (next) attachView(next);
  }
  return true;
}

function navigate(viewId, action, url) {
  //console.log('Navigating:', viewId, action, url);
  const view = views.find(v => v.webContents.id === viewId);
  if (!view) return;
  
  switch (action) {
    case 'back':    view.webContents.navigationHistory?.canGoBack?.()    && view.webContents.goBack();    break;
    case 'forward': view.webContents.navigationHistory?.canGoForward?.() && view.webContents.goForward(); break;
    case 'reload':  view.webContents.reload(); break;
    case 'stop':    view.webContents.stop(); break;
    case 'home':    view.webContents.loadURL('https://spark-xplorer-frontend-u5ls.vercel.app/'); break;
    case 'url':     view.webContents.loadURL(url); break;
  }
}

module.exports = {
  initialize,
  createTab,
  switchTab,
  closeTab,
  navigate
};
