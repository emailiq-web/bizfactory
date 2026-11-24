import { motion } from "framer-motion"
import { cn } from "../../lib/utils"

interface Props {
  progress: number
  status: "downloading" | "installing" | "done" | "error"
  speed?: string
  className?: string
}

export function DownloadProgress({ progress, status, speed, className }: Props) {
  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-white/60">
          {status === "downloading" && "Téléchargement..."}
          {status === "installing" && "Installation..."}
          {status === "done" && "Installé"}
          {status === "error" && "Erreur"}
        </span>
        <span className="text-white/50">
          {Math.round(progress)}% {speed && `— ${speed}`}
        </span>
      </div>
      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          className={cn(
            "h-full rounded-full",
            status === "error" ? "bg-red-500" : "bg-gradient-to-r from-emerald-400 to-teal-500",
          )}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>
    </div>
  )
}
