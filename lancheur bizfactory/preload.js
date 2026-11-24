const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // Fenêtre
  minimize: () => ipcRenderer.invoke('window-minimize'),
  maximize: () => ipcRenderer.invoke('window-maximize'),
  close: () => ipcRenderer.invoke('window-close'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),

  // Games
  launchGame: (args) => ipcRenderer.invoke('launch-game', args),
  downloadGame: (game) => ipcRenderer.invoke('download-game', game),
  checkInstalled: (gameId) => ipcRenderer.invoke('check-installed', gameId),
  getInstallPath: (gameId) => ipcRenderer.invoke('get-install-path', gameId),

  // Progression téléchargement (du main → renderer)
  onDownloadProgress: (callback) => {
    const handler = (_event, data) => callback(data)
    ipcRenderer.on('download-progress', handler)
    return () => ipcRenderer.removeListener('download-progress', handler)
  },
})
