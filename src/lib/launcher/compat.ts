type ElectronAPI = {
  minimize: () => Promise<void>
  maximize: () => Promise<boolean>
  close: () => Promise<void>
  isMaximized: () => Promise<boolean>
  launchGame: (args: { installPath: string; exeRelative: string }) => Promise<boolean>
  downloadGame: (game: any) => Promise<boolean>
  checkInstalled: (gameId: string) => Promise<boolean>
  getInstallPath: (gameId: string) => Promise<string>
  onDownloadProgress: (cb: (data: { appId: string; bytesDownloaded: number; totalBytes: number }) => void) => () => void
}

const isElectron = () => !!(window as any).electronAPI

function getElectronAPI(): ElectronAPI {
  return (window as any).electronAPI
}

// ── Window ──
export async function minimizeWindow() {
  if (isElectron()) return getElectronAPI().minimize()
  const { getCurrentWindow } = await import("@tauri-apps/api/window")
  return getCurrentWindow().minimize()
}

export async function maximizeWindow() {
  if (isElectron()) return getElectronAPI().maximize()
  const { getCurrentWindow } = await import("@tauri-apps/api/window")
  const win = getCurrentWindow()
  const maximized = await win.isMaximized()
  if (maximized) win.unmaximize()
  else win.maximize()
  return !maximized
}

export async function closeWindow() {
  if (isElectron()) return getElectronAPI().close()
  const { getCurrentWindow } = await import("@tauri-apps/api/window")
  return getCurrentWindow().close()
}

// ── Game ──
export async function launchGame(installPath: string, exeRelative: string) {
  if (isElectron()) return getElectronAPI().launchGame({ installPath, exeRelative })
  const { invoke } = await import("@tauri-apps/api/core")
  return invoke("launch_game", { installPath, exeRelative })
}

export async function downloadGame(game: any) {
  if (isElectron()) return getElectronAPI().downloadGame(game)
  const { invoke } = await import("@tauri-apps/api/core")
  return invoke("download_game", { game })
}
