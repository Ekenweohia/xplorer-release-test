'use strict';
const {
  createTab,
  switchTab,
  navigate,
  closeTab,
  getTabList,
  getWhitelist,
  updateWhitelist,
  killApp,
  onTabClosed,
  onTabCreated,
  onTabActivated,
  openExternal,
  onShowKillButton,   // ✅ added from preload
  onHideKillButton    // ✅ make sure it's imported
} = window.electronAPI;

let tabs = [];      
let current = null; 
let whitelist = [];

const tabsDiv = document.getElementById('tabs');
const urlInput = document.getElementById('url');
const btns = {
  back:    document.getElementById('back'),
  forward: document.getElementById('forward'),
  reload:  document.getElementById('reload'),
  stop:    document.getElementById('stop'),
  home:    document.getElementById('home'),
  go:      document.getElementById('go'),
  newTab:  document.getElementById('newTab'),
  syncWL:  document.getElementById('syncWL'),
  kill:    document.getElementById('kill')
};

// ✅ Hide Kill button by default until event comes from main
if (btns.kill) btns.kill.style.display = 'none';

function initTabEvents() {
  onTabCreated?.(({ viewId, url }) => {
    if (!tabs.find(t => t.viewId === viewId)) {
      const tab = { viewId, url, title: getHostname(url) };
      tabs.push(tab);
      renderTabs();
    }
  });

  onTabClosed?.((closedId) => {
    tabs = tabs.filter(t => t.viewId !== closedId);
    if (current?.viewId === closedId) {
      current = tabs[0] || null;
      if (current) switchTab(current.viewId);
    }
    renderTabs();
  });

  onTabActivated?.((viewId) => {
    const tab = tabs.find(t => t.viewId === viewId);
    if (tab) {
      current = tab;
      urlInput.value = tab.url;
      renderTabs();
    }
  });
}

function getHostname(url) {
  try { return new URL(url).hostname.replace('www.', ''); }
  catch { return 'New Tab'; }
}

function setupLinkInterception() {
  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a[href]');
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    if (!href || href === '#' || href.startsWith('javascript:')) return;

    e.preventDefault();
    e.stopPropagation();

    try {
      const url = new URL(href, window.location.href).href;
      if (shouldOpenInNewTab(url)) createNewTab(url);
      else if (current) {
        navigate({ viewId: current.viewId, action: 'url', url });
        current.url = url;
        current.title = getHostname(url);
        renderTabs();
      }
    } catch {
      console.warn('Invalid URL:', href);
    }
  });

  const originalWindowOpen = window.open;
  window.open = (url, target, features) => {
    if (url && shouldOpenInNewTab(url)) {
      createNewTab(url);
      return { closed: false, focus: () => {}, close: () => {} };
    }
    return originalWindowOpen(url, target, features);
  };
}

function shouldOpenInNewTab(url) {
  try {
    if (!current || !current.url) return true;
    const cur = new URL(current.url);
    const tgt = new URL(url);
    return cur.hostname !== tgt.hostname || cur.protocol !== tgt.protocol;
  } catch { return true; }
}

async function createNewTab(url) {
  try {
    const host = new URL(url).host.toLowerCase();
    const allowed = whitelist.some(entry =>
      entry.startsWith('*.') ? host.endsWith(entry.slice(1)) : host === entry || host.endsWith('.' + entry)
    );
    if (!allowed) { alert('🔒 Not allowed'); return; }

    const id = await createTab(url);
    const tab = { viewId: id, url, title: getHostname(url) };
    tabs.push(tab);
    await selectTab(tab);
  } catch (err) {
    console.error('Error creating new tab:', err);
  }
}

function doNav(action) {
  if (!current) return;
  navigate({ viewId: current.viewId, action });
}

async function onGo() {
  if (!current) return;
  let raw = urlInput.value.trim();
  if (!raw) return;
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;

  try {
    const host = new URL(raw).host.toLowerCase();
    const allowed = whitelist.some(entry =>
      entry.startsWith('*.') ? host.endsWith(entry.slice(1)) : host === entry || host.endsWith('.' + entry)
    );
    if (!allowed) { alert('🔒 Not allowed'); return; }
  } catch {
    alert('🔒 Invalid URL');
    return;
  }

  navigate({ viewId: current.viewId, action: 'url', url: raw });
  current.url = raw;
  current.title = getHostname(raw);
  renderTabs();
}

async function addBlankTab() {
  const id = await createTab('about:blank');
  const tab = { viewId: id, url: '', title: 'New Tab' };
  tabs.push(tab);
  await selectTab(tab);
}

async function requestClose(tab) {
  if (tabs.length <= 1) return;
  const ok = await closeTab(tab.viewId);
  if (ok) {
    tabs = tabs.filter(t => t.viewId !== tab.viewId);
    if (current?.viewId === tab.viewId) {
      current = tabs[0] || null;
      if (current) await selectTab(current);
    }
    renderTabs();
  }
}

async function selectTab(tab) {
  current = tab;
  urlInput.value = tab.url || '';
  await switchTab(tab.viewId);
  renderTabs();
}

function renderTabs() {
  tabsDiv.innerHTML = '';
  tabs.forEach(tab => {
    const tabEl = document.createElement('div');
    tabEl.className = 'tab' + (tab === current ? ' active' : '');
    tabEl.dataset.tabId = tab.viewId;

    const titleEl = document.createElement('span');
    titleEl.className = 'tab-title';
    titleEl.textContent = tab.title || 'New Tab';
    tabEl.appendChild(titleEl);

    const closeEl = document.createElement('button');
    closeEl.className = 'tab-close';
    closeEl.innerHTML = '&times;';
    closeEl.addEventListener('click', e => { e.stopPropagation(); requestClose(tab); });
    tabEl.appendChild(closeEl);

    tabEl.addEventListener('click', () => selectTab(tab));
    tabsDiv.appendChild(tabEl);
  });
}

async function syncWhitelist() {
  try { whitelist = await updateWhitelist(); alert('✅ Whitelist synced'); }
  catch { alert('❌ Sync failed'); }
}

(async function init() {
  whitelist = await getWhitelist();
  initTabEvents();
  setupLinkInterception();

  btns.newTab.onclick  = addBlankTab;
  btns.back.onclick    = () => doNav('back');
  btns.forward.onclick = () => doNav('forward');
  btns.reload.onclick  = () => doNav('reload');
  btns.stop.onclick    = () => doNav('stop');
  btns.home.onclick    = () => doNav('home');
  btns.go.onclick      = onGo;
  btns.syncWL.onclick  = syncWhitelist;
  btns.kill.onclick    = async () => {
    if (!confirm('Kill app?')) return;
    try {
      const ok = await killApp();
      if (!ok) console.error('killApp returned false');
    } catch (err) {
      console.error('killApp error:', err);
    }
  };

  // ✅ Listen for main process signal to reveal Kill button
  onShowKillButton?.(() => {
    if (btns.kill) btns.kill.style.display = 'inline-block';
  });

  // ✅ Listen for main process signal to hide Kill button
  onHideKillButton?.(() => {
    if (btns.kill) btns.kill.style.display = 'none';
  });

  urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') onGo(); });

  const homeURL = 'https://spark-xplorer-frontend-u5ls.vercel.app/';
  const homeId = await createTab(homeURL);
  tabs.push({ viewId: homeId, url: homeURL, title: getHostname(homeURL) });
  await selectTab(tabs[0]);
})();  

// 🚫 Disable Tab and Shift+Tab globally
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
  }
});
