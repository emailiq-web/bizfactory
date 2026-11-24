export interface LauncherApp {
  id: string
  title: string
  description: string
  cover_url: string
  background_url: string
  version: string
  size_mb: number
  install_path: string
  exe_relative_path: string
  plan_required: string[]
  features: string[]
  screenshots: string[]
}

export type InstallStatus = "not_installed" | "downloading" | "installed" | "updating" | "error"

export interface DownloadProgress {
  app_id: string
  bytes_downloaded: number
  total_bytes: number
  speed: number
  status: InstallStatus
  error?: string
}
