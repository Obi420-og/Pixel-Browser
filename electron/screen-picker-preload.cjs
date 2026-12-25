const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pixelPicker', {
  getSources: () => ipcRenderer.invoke('picker:get-sources'),
  select: (id) => ipcRenderer.send('picker:select', id),
  cancel: () => ipcRenderer.send('picker:cancel'),
});
