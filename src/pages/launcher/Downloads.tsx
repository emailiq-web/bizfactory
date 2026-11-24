import { useLauncherStore } from "../../lib/launcher/store"
import { LAUNCHER_APPS } from "../../lib/launcher/apps"
import { DownloadProgress } from "../../components/launcher/DownloadProgress"
import { Download, CheckCircle2, XCircle } from "lucide-react"

export default function Downloads() {
  const { downloadProgress } = useLauncherStore()
  const activeDownloads = Object.entries(downloadProgress).filter(
    ([, dl]) => dl.status === "downloading" || dl.status === "installed" || dl.status === "error",
  )

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
          <Download className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white/90">Téléchargements</h1>
          <p className="text-sm text-white/60">Suivi des installations</p>
        </div>
      </div>

      {activeDownloads.length === 0 ? (
        <div className="text-center py-20 text-white/50">
          <Download className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-sm">Aucun téléchargement actif</p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeDownloads.map(([appId, dl]) => {
            const app = LAUNCHER_APPS.find((a) => a.id === appId)
            if (!app) return null
            return (
              <div key={appId} className="p-5 rounded-xl bg-[#111] border border-white/[0.06]">
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shrink-0">
                    <span className="text-lg font-bold text-white">{app.title[0]}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white/80 truncate">{app.title}</p>
                    <p className="text-xs text-white/50">
                      {dl.status === "downloading" && "Téléchargement en cours..."}
                      {dl.status === "installed" && "Installation terminée"}
                      {dl.status === "error" && `Erreur : ${dl.error || "inconnue"}`}
                    </p>
                  </div>
                  <div>
                    {dl.status === "installed" && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                    {dl.status === "error" && <XCircle className="w-5 h-5 text-red-400" />}
                  </div>
                </div>
                {dl.status === "downloading" && (
                  <DownloadProgress
                    progress={(dl.bytes_downloaded / (dl.total_bytes || 1)) * 100}
                    status="downloading"
                    speed={`${(dl.speed / 1024 / 1024).toFixed(1)} MB/s`}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
