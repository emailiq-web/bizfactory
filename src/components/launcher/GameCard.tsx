import { motion } from "framer-motion"
import { Play, Download, CheckCircle2, Loader2, AlertCircle, Lock } from "lucide-react"
import { useLauncherStore } from "../../lib/launcher/store"
import type { LauncherApp } from "../../lib/launcher/types"
import { DownloadProgress } from "./DownloadProgress"
import { cn } from "../../lib/utils"
import { useNavigate } from "react-router-dom"

interface Props {
  app: LauncherApp
}

export function GameCard({ app }: Props) {
  const navigate = useNavigate()
  const { installStatuses, downloadProgress, currentUserPlan } = useLauncherStore()
  const status = installStatuses[app.id] || "not_installed"
  const dl = downloadProgress[app.id]
  const hasAccess = currentUserPlan ? app.plan_required.includes(currentUserPlan) : true

  const getIcon = () => {
    switch (status) {
      case "installed":
        return <Play className="w-5 h-5" />
      case "downloading":
      case "updating":
        return <Loader2 className="w-5 h-5 animate-spin" />
      case "error":
        return <AlertCircle className="w-5 h-5" />
      default:
        return hasAccess ? <Download className="w-5 h-5" /> : <Lock className="w-5 h-5" />
    }
  }

  const getLabel = () => {
    switch (status) {
      case "installed":
        return "Lancer"
      case "downloading":
        return "Téléchargement..."
      case "updating":
        return "Mise à jour..."
      case "error":
        return "Réessayer"
      default:
        return hasAccess ? "Installer" : "Verrouillé"
    }
  }

  const handleClick = () => {
    if (status === "installed") {
      navigate(`/launcher/app/${app.id}`)
    } else {
      navigate(`/launcher/app/${app.id}`)
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      className="group relative rounded-xl overflow-hidden bg-[#111] border border-white/[0.06] hover:border-emerald-500/20 transition-all cursor-pointer"
      onClick={handleClick}
    >
      <div className="aspect-[16/10] bg-gradient-to-br from-zinc-800 to-zinc-900 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center", app.id === "bizfactory" ? "bg-gradient-to-br from-sky-500 to-blue-600" : "bg-gradient-to-br from-emerald-400 to-teal-600")}>
            <span className="text-2xl font-bold text-white">{app.title[0]}</span>
          </div>
        </div>

        <div className="absolute top-3 left-3">
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/60 text-white/60 border border-white/10">
            v{app.version}
          </span>
        </div>

        {!hasAccess && (
          <div className="absolute top-3 right-3">
            <Lock className="w-3.5 h-3.5 text-white/50" />
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="font-semibold text-sm text-white/90 mb-1">{app.title}</h3>
        <p className="text-xs text-white/60 line-clamp-2 mb-3">{app.description}</p>

        {status === "installed" && <CheckCircle2 className="absolute bottom-4 right-4 w-4 h-4 text-emerald-400" />}

        {status === "downloading" && dl && (
          <DownloadProgress
            progress={(dl.bytes_downloaded / dl.total_bytes) * 100}
            status="downloading"
            speed={`${(dl.speed / 1024 / 1024).toFixed(1)} MB/s`}
          />
        )}

        <button
          onClick={(e) => { e.stopPropagation(); handleClick() }}
          className={cn(
            "w-full mt-2 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-all",
            status === "installed"
              ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
              : hasAccess
                ? "bg-white/10 text-white/70 hover:bg-white/20"
                : "bg-white/5 text-white/50 cursor-not-allowed",
          )}
        >
          {getIcon()}
          {getLabel()}
          {status === "installed" && (
            <span className="text-[10px] text-white/20">{app.size_mb} MB</span>
          )}
        </button>
      </div>
    </motion.div>
  )
}
