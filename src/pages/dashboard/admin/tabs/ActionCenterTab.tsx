import { useMemo } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { ArrowUpRight, BellRing, CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { buildActionCenter, type AdminAlert, type AlertSeverity } from "../../../../lib/adminInsights";

const SEVERITY: Record<AlertSeverity, { icon: typeof CircleAlert; className: string; label: string }> = {
  critical: { icon: CircleAlert, className: "bg-red-500/10 text-red-500", label: "Critique" },
  warning: { icon: TriangleAlert, className: "bg-amber-500/10 text-amber-600", label: "À surveiller" },
  info: { icon: Info, className: "bg-slate-500/10 text-slate-600", label: "Information" },
};

export default function ActionCenterTab({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const { users, allOrders, licenses, tickets, webhookLogs } = useAdmin();
  const alerts = useMemo(
    () => buildActionCenter({ users, orders: allOrders, licenses, tickets, webhookLogs }),
    [users, allOrders, licenses, tickets, webhookLogs],
  );
  const criticalCount = alerts.filter((alert) => alert.severity === "critical").length;

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="admin-intro">
        <div>
          <span>PRIORITÉS DU JOUR</span>
          <h2>À traiter</h2>
          <p>Les signaux sont calculés à partir des données réelles : paiements, licences, support et webhooks.</p>
        </div>
        <div className="admin-intro-icon"><BellRing size={24} /></div>
      </div>

      <div className="admin-stat-grid">
        {[
          { label: "Alertes critiques", value: criticalCount, hint: "Action immédiate requise" },
          { label: "Alertes à surveiller", value: alerts.filter((alert) => alert.severity === "warning").length, hint: "À traiter dans la journée" },
          { label: "Informations", value: alerts.filter((alert) => alert.severity === "info").length, hint: "Suivi de routine" },
        ].map(({ label, value, hint }) => (
          <div className="admin-stat" key={label}>
            <div className="admin-stat-top"><span>{label}</span></div>
            <strong>{value}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </div>

      <GlassCard className="p-6">
        <div className="mb-4 flex items-center gap-3">
          <BellRing className="h-5 w-5 text-purple-500" />
          <h2 className="font-grotesk font-semibold">File d'attente</h2>
        </div>
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <CircleCheck className="h-8 w-8 text-emerald-500" />
            <p className="text-sm font-medium text-foreground">Aucune action en attente</p>
            <p className="text-xs text-foreground/60">Les nouveaux signaux apparaîtront ici automatiquement.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map((alert: AdminAlert) => {
              const severity = SEVERITY[alert.severity];
              const Icon = severity.icon;
              return (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => onNavigate?.(alert.tab)}
                  className="flex w-full items-start gap-3 rounded-xl border border-[#e7e0f9] bg-white/70 p-4 text-left transition-colors hover:bg-white"
                >
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", severity.className)}><Icon size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-foreground">{alert.title}</strong>
                      <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-[10px] uppercase tracking-wide text-foreground/60">{severity.label}</span>
                    </span>
                    <span className="mt-1 block text-xs text-foreground/70">{alert.detail}</span>
                    {alert.customerEmail && <span className="mt-1 block text-[11px] text-foreground/50">{alert.customerEmail}</span>}
                  </span>
                  <ArrowUpRight className="mt-1 shrink-0 text-foreground/40" size={16} />
                </button>
              );
            })}
          </div>
        )}
      </GlassCard>

      <p className="text-[11px] text-foreground/50">
        Les commandes de test n'alimentent aucune alerte financière. Aucune alerte n'est inventée : chaque signal provient d'une donnée existante.
      </p>
    </m.div>
  );
}
