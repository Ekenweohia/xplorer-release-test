'use strict';
const { contextBridge, ipcRenderer, shell } = require('electron');

const isString = v => typeof v === 'string';
const isPlainObject = v => v && typeof v === 'object' && !Array.isArray(v);

function sanitizeNavigatePayload(payload) {
  if (!isPlainObject(payload)) return null;
  const out = {
    viewId: Number(payload.viewId),
    action: String(payload.action || ''),
    url: payload.url && isString(payload.url) ? payload.url : undefined
  };
  if (Number.isNaN(out.viewId) || !out.action) return null;
  return out;
}

const api = {
  createTab: url => isString(url) ? ipcRenderer.invoke('create-tab', url) : Promise.reject('Invalid URL'),
  switchTab: id => ipcRenderer.invoke('switch-tab', Number(id)),
  getTabList: () => ipcRenderer.invoke('get-tab-list'),
  closeTab: id => {
    const tabId = Number(id);
    return Number.isNaN(tabId) ? Promise.reject('Invalid tab ID') : ipcRenderer.invoke('close-tab', tabId);
  },

  navigate: args => {
    const clean = sanitizeNavigatePayload(args);
    if (clean) ipcRenderer.send('navigate', clean);
  },

  getWhitelist: () => ipcRenderer.invoke('get-whitelist'),
  updateWhitelist: () => ipcRenderer.invoke('update-whitelist'),

  // ✅ Kill app - returns a Promise
  killApp: () => ipcRenderer.invoke('kill-app'),

  openExternal: url => isString(url) && shell.openExternal(url),

  onTabClosed: cb => ipcRenderer.on('tab-closed', (_e, id) => cb?.(id)),
  onTabCreated: cb => ipcRenderer.on('tab-created', (_e, { viewId, url }) => cb?.({ viewId, url })),
  onTabActivated: cb => ipcRenderer.on('tab-activated', (_e, id) => cb?.(id)),

  // ✅ Expose listener for Kill button
  onShowKillButton: cb => ipcRenderer.on('show-kill-button', cb),
  onHideKillButton: cb => ipcRenderer.on('hide-kill-button', cb)
};

contextBridge.exposeInMainWorld('electronAPI', api);

window.addEventListener('DOMContentLoaded', () => {
  let currentTabId = null;

  window.electronAPI.onTabCreated(async ({ viewId }) => {
    currentTabId = viewId;
    await window.electronAPI.switchTab(viewId);
  });

  window.electronAPI.onTabClosed(closedId => {
    if (currentTabId === closedId) currentTabId = null;
  });

  window.electronAPI.onTabActivated(activatedId => {
    currentTabId = activatedId;
  });

  window.addEventListener('keydown', async e => {
    if (e.ctrlKey && e.key === 'Tab') {
      e.preventDefault();
      try {
        const tabs = await window.electronAPI.getTabList();
        if (!tabs.length) return;
        let idx = tabs.indexOf(currentTabId);
        idx = idx < 0 ? 0 : (idx + 1) % tabs.length;
        currentTabId = tabs[idx];
        await window.electronAPI.switchTab(currentTabId);
      } catch (_) {}
    }
  }, { capture: true });

  const originalOpen = window.open;
  window.open = (url, target, features) => {
    if (isString(url)) {
      window.electronAPI.createTab(url);
      return {
        focus: () => window.electronAPI.switchTab(currentTabId),
        close: () => window.electronAPI.closeTab(currentTabId),
        closed: false
      };
    }
    return originalOpen(url, target, features);
  };

  document.addEventListener('click', async (e) => {
    const anchor = e.target.closest('a[href]');
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    if (!href || href === '#' || href.startsWith('javascript:')) return;

    e.preventDefault();
    e.stopPropagation();

    try {
      const url = new URL(href, window.location.href).href;
      await window.electronAPI.createTab(url);
    } catch (_) {
      console.warn('Invalid URL:', href);
    }
  }, { capture: true });
});
