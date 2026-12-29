const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  if (typeof callback !== 'function') return () => {};
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('pixel', {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },

  getState: () => ipcRenderer.invoke('app:get-state'),
  saveState: (state) => ipcRenderer.invoke('app:save-state', state),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  notifyRendererReady: () => ipcRenderer.send('app:renderer-ready'),

  updateStudio: (studio) => ipcRenderer.invoke('overlay:update', studio),
  triggerAlert: (alert) => ipcRenderer.invoke('overlay:alert', alert),
  getOverlayInfo: () => ipcRenderer.invoke('overlay:info'),

  getShieldStats: () => ipcRenderer.invoke('shield:stats'),
  setShieldEnabled: (enabled) => ipcRenderer.invoke('shield:set', enabled),

  openStage: (url) => ipcRenderer.invoke('stage:open', url),
  togglePictureInPicture: (webContentsId) =>
    ipcRenderer.invoke('browser:picture-in-picture', webContentsId),
  capturePage: (webContentsId, title) =>
    ipcRenderer.invoke('browser:capture-page', webContentsId, title),

  getDownloads: () => ipcRenderer.invoke('downloads:list'),
  openDownload: (id) => ipcRenderer.invoke('downloads:open', id),
  showDownload: (id) => ipcRenderer.invoke('downloads:show', id),
  clearDownloads: () => ipcRenderer.invoke('downloads:clear'),
  removeDownload: (id) => ipcRenderer.invoke('downloads:remove', id),

  copyText: (text) => ipcRenderer.invoke('system:copy', text),
  openExternal: (url) => ipcRenderer.invoke('system:open-external', url),
  clearBrowsingData: () => ipcRenderer.invoke('privacy:clear'),
  clearSiteData: () => ipcRenderer.invoke('privacy:clear-sites'),

  getUpdateState: () => ipcRenderer.invoke('update:state'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  openUpdateRelease: () => ipcRenderer.invoke('update:open-release'),

  onMenuAction: (callback) => subscribe('app:menu', callback),
  onNewTabRequest: (callback) => subscribe('browser:new-tab', callback),
  onDownloadUpdate: (callback) => subscribe('downloads:changed', callback),
  onAlert: (callback) => subscribe('app:alert', callback),
  onUpdateState: (callback) => subscribe('app:update-state', callback),
});
