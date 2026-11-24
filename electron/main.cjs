const { app, BrowserWindow } = require('electron')
const path = require('path')
const fs = require('fs')
const http = require('http')

const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev')

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
}

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.webp': 'image/webp',
  '.map': 'application/json',
}

const distPath = path.join(__dirname, 'dist')

const server = http.createServer((req, res) => {
  let filePath = req.url.split('?')[0]
  if (filePath === '/') filePath = '/index.html'
  const fullPath = path.join(distPath, filePath)
  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      // SPA fallback: serve index.html for any unknown route
      fs.readFile(path.join(distPath, 'index.html'), (err2, data2) => {
        if (err2) {
          res.writeHead(500)
          res.end('Internal Server Error')
          return
        }
        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end(data2)
      })
      return
    }
    res.writeHead(200, { 'Content-Type': contentType })
    res.end(data)
  })
})

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    frame: false,
    backgroundColor: '#080808',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  const port = 19587
  server.listen(port, () => {
    const url = isDev ? 'http://localhost:5173' : `http://localhost:${port}`
    mainWindow.loadURL(url)
    if (isDev) mainWindow.webContents.openDevTools()
    mainWindow.webContents.openDevTools()
  })
}

app.whenReady().then(() => {
  if (!gotLock) {
    app.quit()
    return
  }
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('will-quit', () => {
  server.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

const ipcMain = require('electron').ipcMain
ipcMain.handle('window:minimize', () => mainWindow?.minimize())
ipcMain.handle('window:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize()
    return false
  } else {
    mainWindow?.maximize()
    return true
  }
})
ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized())
ipcMain.handle('window:close', () => app.quit())

ipcMain.handle('launch:app', async (_, { installPath, exeRelative }) => {
  try {
    const fullPath = path.join(installPath, exeRelative)
    if (!fs.existsSync(fullPath)) return false
    const { execFile } = require('child_process')
    execFile(fullPath, [], { cwd: path.dirname(fullPath) })
    return true
  } catch {
    return false
  }
})

ipcMain.handle('download:app', async () => true)

let progressCallbacks = new Map()
ipcMain.handle('download:onProgress', (event, appId) => {
  const cb = (_event, data) => {
    if (data.appId === appId) {
      event.sender.send('download:progress', data)
    }
  }
  progressCallbacks.set(appId, cb)
  return () => {}
})
