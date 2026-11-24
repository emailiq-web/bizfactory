import { useState, useMemo } from "react";
import { m } from "framer-motion";
import { Bell, TrendingUp, Package, Info, CheckCheck, ArrowUp, Send, ExternalLink } from "lucide-react";
import { cn } from "../../lib/utils";
import { useResselAlerts, useMarkAllResselAlertsRead, useScrapedAlerts } from "../../lib/queries";

const typeConfig: Record<string, { icon: React.FC<{ className?: string }>; label: string; color: string }> = {
  "opportunité": { icon: TrendingUp, label: "Opportunité", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  "baisse_prix": { icon: ArrowUp, label: "Baisse de prix", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  "rupture": { icon: Package, label: "Rupture", color: "bg-red-500/10 text-red-400 border-red-500/20" },
  "info": { icon: Info, label: "Info", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  "new_product": { icon: Send, label: "Telegram", color: "bg-sky-500/10 text-sky-400 border-sky-500/20" },
};

export default function ResselAlerts() {
  const [filter, setFilter] = useState("all");
  const { data: alerts = [], isLoading, isError, refetch } = useResselAlerts();
  const { data: scrapedAlerts = [] } = useScrapedAlerts();
  const markAllReadMut = useMarkAllResselAlertsRead();
  const [markError, setMarkError] = useState("");

  const allAlerts = useMemo(() => {
    const merged = [...alerts];
    for (const sa of scrapedAlerts) {
      const exists = merged.find((a) => a.id === sa.id);
      if (!exists) {
        merged.push({
          id: sa.id,
          type: sa.type,
          message: sa.message,
          product: sa.title,
          date: sa.date,
          read: sa.read,
          source_url: sa.source_url,
        } as any);
      }
    }
    return merged.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
  }, [alerts, scrapedAlerts]);

  const filtered = allAlerts.filter((a) => filter === "all" || a.type === filter);
  const unreadCount = allAlerts.filter((a) => !a.read).length;

  const markAllRead = async () => {
    setMarkError("");
    try {
      await markAllReadMut.mutateAsync(undefined as any);
    } catch {
      setMarkError("Impossible de marquer les alertes comme lues. Réessayez.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Alertes IA</h1>
          <p className="text-foreground/60 text-sm mt-1">Opportunités et notifications intelligentes pour votre revente</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={() => void markAllRead()} disabled={markAllReadMut.isPending} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-foreground/[0.04] border border-foreground/10 text-xs text-foreground/60 hover:text-foreground/60 transition disabled:opacity-50">
            <CheckCheck className="w-3.5 h-3.5" /> Tout marquer lu
          </button>
        )}
      </div>

      {markError && <p role="alert" className="text-sm text-red-300">{markError}</p>}
      {isLoading && <p className="text-sm text-foreground/60">Chargement des alertes…</p>}
      {isError && <p role="alert" className="text-sm text-red-300">Impossible de charger les alertes. <button type="button" className="underline" onClick={() => void refetch()}>Réessayer</button></p>}

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-foreground/[0.04] border border-foreground/10 w-fit">
        {[
          { key: "all", label: `Toutes (${allAlerts.length})` },
          { key: "opportunité", label: "Opportunités" },
          { key: "baisse_prix", label: "Baisse de prix" },
          { key: "rupture", label: "Ruptures" },
          { key: "info", label: "Infos" },
          { key: "new_product", label: "Telegram" },
        ].map((t) => (
          <button key={t.key} onClick={() => setFilter(t.key)} className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap",
            filter === t.key ? "bg-emerald-500/15 text-emerald-300" : "text-foreground/60 hover:text-foreground/60"
          )}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map((alert, i) => {
          const config = typeConfig[alert.type] || typeConfig.info;
          const Icon = config.icon;
          const src = (alert as any).source_url;
          return (
            <m.div
              key={alert.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className={cn(
                "flex items-start gap-3 p-4 rounded-xl border transition-colors",
                alert.read
                  ? "bg-foreground/[0.02] border-foreground/[0.06]"
                  : "bg-emerald-500/[0.03] border-emerald-500/15",
              )}
            >
              <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border", config.color)}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded-full border", config.color)}>
                    {config.label}
                  </span>
                  {!alert.read && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                  {src && (
                    <a href={src} target="_blank" rel="noopener noreferrer" className="ml-auto text-foreground/20 hover:text-sky-400 transition-colors">
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className={cn("text-sm", alert.read ? "text-foreground/50" : "text-foreground/90")}>{alert.message}</p>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-foreground/50">
                  <span>{alert.product}</span>
                  <span>•</span>
                  <span>{alert.date}</span>
                </div>
              </div>
            </m.div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-2xl bg-foreground/[0.04] border border-foreground/10 flex items-center justify-center mx-auto mb-4">
            <Bell className="w-8 h-8 text-foreground/20" />
          </div>
          <h3 className="text-lg font-semibold text-foreground/70">Aucune alerte</h3>
          <p className="text-sm text-foreground/50 mt-1">Vous serez notifié dès qu'une opportunité se présente</p>
        </div>
      )}
    </div>
  );
}
