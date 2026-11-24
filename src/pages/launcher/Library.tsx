import { useMemo } from "react"
import { GameCard } from "../../components/launcher/GameCard"
import { LAUNCHER_APPS } from "../../lib/launcher/apps"
import { useCurrentUser } from "../../lib/queries"
import { Gamepad2 } from "lucide-react"

export default function Library() {
  const { data: user } = useCurrentUser()

  const availableApps = useMemo(() => {
    if (!user) return LAUNCHER_APPS
    const plan = user.subscription?.plan || "free"
    return LAUNCHER_APPS.filter((app) => app.plan_required.includes(plan) || user.role === "admin")
  }, [user])

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center">
          <Gamepad2 className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white/90">Bibliothèque</h1>
          <p className="text-sm text-white/60">Applications disponibles pour votre abonnement</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {availableApps.map((app) => (
          <GameCard key={app.id} app={app} />
        ))}
      </div>

      {availableApps.length === 0 && (
        <div className="text-center py-20 text-white/50">
          <Gamepad2 className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-sm">Aucune application disponible pour votre plan</p>
          <p className="text-xs mt-1 text-white/20">Souscrivez à un abonnement pour accéder aux applications</p>
        </div>
      )}
    </div>
  )
}
