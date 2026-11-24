import { useParams, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft, Play, Download, Trash2, CheckCircle2, Loader2, HardDrive, Tag } from "lucide-react"
import { LAUNCHER_APPS } from "../../lib/launcher/apps"
import { useLauncherStore } from "../../lib/launcher/store"
import { DownloadProgress } from "../../components/launcher/DownloadProgress"
import { cn } from "../../lib/utils"
import { launchGame, downloadGame } from "../../lib/launcher/compat"
import { useCurrentUser } from "../../lib/queries"

export default function AppDetail() {
  const { appId } = useParams<{ appId: string }>()
  const navigate = useNavigate()
  const { data: user } = useCurrentUser()
  const app = LAUNCHER_APPS.find((a) => a.id === appId)
  const { installStatuses, downloadProgress, setInstallStatus, updateProgress } = useLauncherStore()
  const status = installStatuses[appId || ""] || "not_installed"
  const dl = downloadProgress[appId || ""]
  const hasAccess = user ? app?.plan_required.includes(user.subscription?.plan || "free") || user.role === "admin" : true

  if (!app) {
    return (
      <div className="flex items-center justify-center h-full text-white/60">
        <p>Application introuvable</p>
      </div>
    )
  }

  const handleInstall = async () => {
    if (!appId) return
    setInstallStatus(appId, "downloading")
    try {
      updateProgress(appId, { bytes_downloaded: 0, total_bytes: app.size_mb * 1024 * 1024, speed: 0, status: "downloading" })

      await downloadGame({
        id: app.id,
        title: app.title,
        cover_url: app.cover_url,
        exe_relative_path: app.exe_relative_path,
        version: app.version,
        install_path: app.install_path,
        size_mb: app.size_mb,
      })

      setInstallStatus(appId, "installed")
      updateProgress(appId, {
        bytes_downloaded: app.size_mb * 1024 * 1024,
        total_bytes: app.size_mb * 1024 * 1024,
        status: "installed",
      })
    } catch (e: any) {
      setInstallStatus(appId, "error")
      updateProgress(appId, { status: "error", error: String(e) })
    }
  }

  const handleLaunch = async () => {
    try {
      await launchGame(app.install_path, app.exe_relative_path)
    } catch (e: any) {
      console.error("Launch error:", e)
    }
  }

  const handleUninstall = () => {
    if (!appId) return
    setInstallStatus(appId, "not_installed")
    updateProgress(appId, { status: "not_installed", bytes_downloaded: 0 })
  }

  return (
    <div className="h-full flex flex-col">
      <div className="h-48 bg-gradient-to-br from-zinc-900 to-black relative shrink-0">
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-transparent to-transparent" />
        <button
          onClick={() => navigate("/launcher")}
          className="absolute top-6 left-8 flex items-center gap-2 text-sm text-white/60 hover:text-white/70 transition-colors z-10"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour
        </button>
        <div className="absolute bottom-6 left-8 flex items-end gap-6 z-10">
          <div className={cn("w-20 h-20 rounded-2xl flex items-center justify-center shadow-xl", app.id === "bizfactory" ? "bg-gradient-to-br from-sky-500 to-blue-600" : "bg-gradient-to-br from-emerald-400 to-teal-600")}>
            <span className="text-4xl font-bold text-white">{app.title[0]}</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{app.title}</h1>
            <div className="flex items-center gap-3 mt-1 text-xs text-white/60">
              <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> v{app.version}</span>
              <span className="flex items-center gap-1"><HardDrive className="w-3 h-3" /> {app.size_mb} MB</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 p-8 pt-6 overflow-y-auto">
        <div className="flex gap-4 mb-8">
          {status === "installed" ? (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleLaunch}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition"
            >
              <Play className="w-4 h-4" /> Lancer
            </motion.button>
          ) : hasAccess ? (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleInstall}
              disabled={status === "downloading"}
              className="px-6 py-2.5 rounded-xl bg-white/10 text-sm font-semibold flex items-center gap-2 hover:bg-white/20 transition disabled:opacity-50"
            >
              {status === "downloading" ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Installation...</>
              ) : (
                <><Download className="w-4 h-4" /> Installer</>
              )}
            </motion.button>
          ) : (
            <span className="px-6 py-2.5 rounded-xl bg-white/5 text-white/50 text-sm font-semibold flex items-center gap-2">
              Plan requis : {app.plan_required.join(", ")}
            </span>
          )}

          {status === "installed" && (
            <button
              type="button"
              onClick={handleUninstall}
              className="px-4 py-2.5 rounded-xl bg-white/5 text-xs text-white/50 hover:text-red-400 hover:bg-red-500/10 transition flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" /> Désinstaller
            </button>
          )}
        </div>

        {status === "downloading" && dl && (
          <div className="mb-6 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <DownloadProgress
              progress={(dl.bytes_downloaded / (dl.total_bytes || 1)) * 100}
              status="downloading"
              speed={`${(dl.speed / 1024 / 1024).toFixed(1)} MB/s`}
            />
          </div>
        )}

        {status === "installed" && (
          <div className="mb-6 flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 px-4 py-2 rounded-lg w-fit border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Installé dans {app.install_path}
          </div>
        )}

        <div className="mb-8">
          <h2 className="text-sm font-semibold text-white/70 mb-3">Description</h2>
          <p className="text-sm text-white/50 leading-relaxed">{app.description}</p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-white/70 mb-3">Fonctionnalités</h2>
          <div className="grid grid-cols-2 gap-2">
            {app.features.map((f) => (
              <div key={f} className="flex items-center gap-2 text-xs text-white/50">
                <div className="w-1 h-1 rounded-full bg-emerald-400/50" />
                {f}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
