const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  launchGame: ({ installPath, exeRelative }) => ipcRenderer.invoke('launch:app', { installPath, exeRelative }),
  downloadGame: (game) => ipcRenderer.invoke('download:app', game),
  onDownloadProgress: (cb) => {
    const handler = (_event, data) => cb(data)
    ipcRenderer.on('download:progress', handler)
    return () => ipcRenderer.removeListener('download:progress', handler)
  },
})
