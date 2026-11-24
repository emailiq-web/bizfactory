const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')
const { exec } = require('child_process')
const https = require('https')
const extract = require('extract-zip')

const APPS_DIR = path.join(app.getPath('userData'), 'apps', 'launcher')
let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    frame: false,
    backgroundColor: '#080808',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  const isDev = process.argv.includes('--dev')
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools({ mode: 'bottom' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

// ── Window controls ──
ipcMain.handle('window-minimize', () => mainWindow.minimize())
ipcMain.handle('window-maximize', () => {
  if (mainWindow.isMaximized()) mainWindow.unmaximize()
  else mainWindow.maximize()
  return mainWindow.isMaximized()
})
ipcMain.handle('window-close', () => mainWindow.close())
ipcMain.handle('window-is-maximized', () => mainWindow.isMaximized())

// ── Launch game ──
ipcMain.handle('launch-game', async (_, { installPath, exeRelative }) => {
  const exe = path.join(installPath, exeRelative)
  if (!fs.existsSync(exe)) {
    throw new Error(`Executable not found: ${exe}`)
  }
  return new Promise((resolve, reject) => {
    exec(`"${exe}"`, { cwd: installPath }, (err) => {
      if (err) reject(new Error(`Launch failed: ${err.message}`))
      else resolve(true)
    })
  })
})

// ── Download game ──
ipcMain.handle('download-game', async (_, game) => {
  const dest = path.join(APPS_DIR, game.id)
  const progressCallback = (downloaded, total) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download-progress', {
        appId: game.id,
        bytesDownloaded: downloaded,
        totalBytes: total,
      })
    }
  }

  fs.mkdirSync(dest, { recursive: true })
  const zipPath = path.join(dest, 'game.zip')
  const url = `https://cdn.bizfactory.com/games/${game.id}/v${game.version}.zip`

  await new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode}`))
        return
      }
      const total = parseInt(res.headers['content-length'] || '0', 10)
      let downloaded = 0
      const file = fs.createWriteStream(zipPath)
      res.on('data', (chunk) => {
        downloaded += chunk.length
        progressCallback(downloaded, total)
      })
      res.pipe(file)
      file.on('finish', () => { file.close(); resolve() })
    }).on('error', reject)
  })

  await extract(zipPath, { dir: dest })
  fs.unlinkSync(zipPath)
  return true
})

// ── Check if a game is installed ──
ipcMain.handle('check-installed', async (_, gameId) => {
  const dest = path.join(APPS_DIR, gameId)
  const exePath = path.join(dest, `${gameId}.exe`)
  return fs.existsSync(exePath)
})

// ── Get install path for a game ──
ipcMain.handle('get-install-path', async (_, gameId) => {
  return path.join(APPS_DIR, gameId)
})

app.whenReady().then(createWindow)
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
