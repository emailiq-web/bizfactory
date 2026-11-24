import { create } from "zustand"
import type { DownloadProgress, InstallStatus } from "./types"
import { LAUNCHER_APPS } from "./apps"

interface LauncherState {
  installStatuses: Record<string, InstallStatus>
  downloadProgress: Record<string, DownloadProgress>
  currentUserPlan: string | null
  sidebarCollapsed: boolean

  setInstallStatus: (appId: string, status: InstallStatus) => void
  updateProgress: (appId: string, progress: Partial<DownloadProgress>) => void
  setCurrentUserPlan: (plan: string | null) => void
  toggleSidebar: () => void
  getAppsForPlan: () => typeof LAUNCHER_APPS
}

export const useLauncherStore = create<LauncherState>((set, get) => ({
  installStatuses: {},
  downloadProgress: {},
  currentUserPlan: null,
  sidebarCollapsed: false,

  setInstallStatus: (appId, status) =>
    set((s) => ({ installStatuses: { ...s.installStatuses, [appId]: status } })),

  updateProgress: (appId, progress) =>
    set((s) => ({
      downloadProgress: {
        ...s.downloadProgress,
        [appId]: { ...(s.downloadProgress[appId] || { app_id: appId }), ...progress } as DownloadProgress,
      },
    })),

  setCurrentUserPlan: (plan) => set({ currentUserPlan: plan }),

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  getAppsForPlan: () => {
    const plan = get().currentUserPlan
    return LAUNCHER_APPS.filter((app) => !plan || app.plan_required.includes(plan))
  },
}))
