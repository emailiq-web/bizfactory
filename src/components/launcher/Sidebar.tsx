import { NavLink } from "react-router-dom"
import { Library, Download, Settings, ChevronLeft, ChevronRight, Gamepad2 } from "lucide-react"
import { cn } from "../../lib/utils"
import { useLauncherStore } from "../../lib/launcher/store"

const navItems = [
  { to: "/launcher", icon: Library, label: "Bibliothèque", end: true },
  { to: "/launcher/downloads", icon: Download, label: "Téléchargements" },
  { to: "/launcher/settings", icon: Settings, label: "Paramètres" },
]

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useLauncherStore()

  return (
    <div
      className={cn(
        "h-full bg-[#0c0c0c] border-r border-white/5 flex flex-col transition-all duration-200 shrink-0",
        sidebarCollapsed ? "w-16" : "w-56",
      )}
    >
      <div className="flex items-center gap-3 px-4 h-14 border-b border-white/5">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shrink-0">
          <Gamepad2 className="w-4 h-4 text-white" />
        </div>
        {!sidebarCollapsed && (
          <span className="text-sm font-semibold text-white/80 tracking-wide">Launcher</span>
        )}
      </div>

      <nav className="flex-1 py-3 space-y-0.5 px-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                isActive
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "text-white/60 hover:text-white/70 hover:bg-white/5",
              )
            }
          >
            <item.icon className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <button
        onClick={toggleSidebar}
        className="flex items-center justify-center h-10 border-t border-white/5 text-white/50 hover:text-white/60 transition-colors"
      >
        {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
    </div>
  )
}
