import { minimizeWindow, maximizeWindow, closeWindow } from "../../lib/launcher/compat"
import { Minus, Square, X } from "lucide-react"

export function TitleBar() {
  const handleMinimize = () => minimizeWindow()
  const handleMaximize = () => maximizeWindow()
  const handleClose = () => closeWindow()

  return (
    <div
      data-tauri-drag-region
      className="h-10 bg-[#0a0a0a] border-b border-white/5 flex items-center justify-between select-none shrink-0"
    >
      <div data-tauri-drag-region className="flex items-center gap-2 pl-4">
        <div className="w-3 h-3 rounded-full bg-emerald-500" />
        <span data-tauri-drag-region className="text-xs font-medium text-white/60 tracking-wide">
          BizFactory Launcher
        </span>
      </div>
      <div className="flex">
        <button
          onClick={handleMinimize}
          className="w-11 h-10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleMaximize}
          className="w-11 h-10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          onClick={handleClose}
          className="w-11 h-10 flex items-center justify-center text-white/60 hover:text-white hover:bg-red-500/80 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
