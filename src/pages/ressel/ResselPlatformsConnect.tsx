import { useState } from "react";
import { m } from "framer-motion";
import { Link2, Link2Off, RefreshCw, CheckCircle, AlertCircle, Globe, ShoppingCart, BarChart3 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselPlatformConnections } from "../../lib/queries";

export default function ResselPlatformsConnect() {
  const { data: initialPlatforms = [] } = useResselPlatformConnections();
  const [platforms, setPlatforms] = useState(initialPlatforms);

  const toggleConnection = (id: string) => {
    setPlatforms((prev) => prev.map((p) => p.id === id ? { ...p, connected: !p.connected, syncStatus: p.connected ? "disconnected" : "synced" } : p));
  };

  const syncPlatform = (id: string) => {
    setPlatforms((prev) => prev.map((p) => p.id === id
      ? { ...p, syncStatus: "synced", lastSync: "À l'instant", apiCallsUsed: p.apiCallsUsed + 1 }
      : p));
  };

  const totalListings = platforms.reduce((s, p) => s + p.totalListings, 0);
  const totalSales = platforms.reduce((s, p) => s + p.totalSales, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Plateformes Connectées</h1>
        <p className="text-foreground/60 text-sm mt-1">Gérez vos connexions aux plateformes de vente</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: Link2, label: "Connectées", value: platforms.filter((p) => p.connected).length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: Globe, label: "Annonces totales", value: totalListings.toString(), color: "from-blue-400 to-indigo-500" },
          { icon: ShoppingCart, label: "Ventes totales", value: totalSales.toString(), color: "from-violet-400 to-purple-500" },
          { icon: BarChart3, label: "API calls", value: `${platforms.reduce((s, p) => s + p.apiCallsUsed, 0).toLocaleString()}`, color: "from-amber-400 to-orange-500" },
        ].map((s, i) => (
          <m.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <GlassCard className="p-4">
              <div className={cn("w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center mb-3", s.color)}>
                <s.icon className="w-4 h-4 text-foreground" />
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-[11px] text-foreground/60 mt-0.5">{s.label}</p>
            </GlassCard>
          </m.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-3">
        {platforms.map((p, i) => (
          <m.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <GlassCard className={cn("p-5", !p.connected && "opacity-60")}>
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{p.logo}</span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{p.name}</h3>
                    {p.connected && <p className="text-[11px] text-foreground/60">{p.email}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {p.connected ? (
                    <>
                      <span className={cn(
                        "flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border",
                        p.syncStatus === "synced" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                        p.syncStatus === "error" ? "bg-red-500/10 text-red-400 border-red-500/20" :
                        "bg-foreground/5 text-foreground/50 border-foreground/10"
                      )}>
                        {p.syncStatus === "synced" ? <CheckCircle className="w-2.5 h-2.5" /> : <AlertCircle className="w-2.5 h-2.5" />}
                        {p.syncStatus === "synced" ? "Synced" : "Error"}
                      </span>
                      <button onClick={() => toggleConnection(p.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-foreground/50 hover:text-red-400 transition">
                        <Link2Off className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button onClick={() => toggleConnection(p.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition">
                      <Link2 className="w-3.5 h-3.5" /> Connecter
                    </button>
                  )}
                </div>
              </div>

              {p.connected ? (
                <>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                      <p className="text-lg font-bold text-foreground">{p.totalListings}</p>
                      <p className="text-[10px] text-foreground/60">Annonces</p>
                    </div>
                    <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                      <p className="text-lg font-bold text-emerald-400">{p.totalSales}</p>
                      <p className="text-[10px] text-foreground/60">Ventes</p>
                    </div>
                    <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                      <p className="text-lg font-bold text-foreground/80">{p.apiCallsUsed.toLocaleString()}</p>
                      <p className="text-[10px] text-foreground/60">API calls</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-foreground/60">Quota API</span>
                      <span className="text-foreground/60">{p.apiCallsUsed.toLocaleString()} / {p.apiCallsLimit.toLocaleString()}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-foreground/5 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 rounded-full" style={{ width: `${(p.apiCallsUsed / p.apiCallsLimit) * 100}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-foreground/50">Dernière synchro: {p.lastSync}</span>
                      <button type="button" onClick={() => syncPlatform(p.id)} className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 transition">
                        <RefreshCw className="w-3 h-3" /> Sync
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-6 rounded-xl bg-foreground/[0.02] border border-dashed border-foreground/10 text-center">
                  <Link2 className="w-8 h-8 text-foreground/20 mx-auto mb-2" />
                  <p className="text-sm text-foreground/60">Plateforme non connectée</p>
                  <p className="text-xs text-foreground/20 mt-1">Connectez votre compte pour synchroniser vos ventes</p>
                </div>
              )}
            </GlassCard>
          </m.div>
        ))}
      </div>
    </div>
  );
}
