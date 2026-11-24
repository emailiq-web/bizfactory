import { useMemo } from "react";
import { m } from "framer-motion";
import { ArrowUpRight, Radar, HeartHandshake } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { buildCustomerRadar, type CustomerRadarEntry } from "../../../../lib/adminInsights";
import { useAdmin } from "../AdminContext";

export default function RadarTab({ onNavigate }: { onNavigate?: (tab: any) => void }) {
  const { users, allOrders, licenses, tickets, webhookLogs, redemptions, stores, setFocusedCustomerId } = useAdmin();
  const entries = useMemo(
    () => buildCustomerRadar({ users, orders: allOrders, licenses, tickets, webhookLogs, purchases: redemptions, stores }),
    [users, allOrders, licenses, tickets, webhookLogs, redemptions, stores],
  );

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="admin-intro">
        <div>
          <span>RADAR CLIENTS</span>
          <h2>Comptes à aider en priorité</h2>
          <p>Score calculé à partir de signaux réels : licence, support, paiements, boutique et ancienneté.</p>
        </div>
        <div className="admin-intro-icon"><Radar size={24} /></div>
      </div>

      <div className="admin-stat-grid">
        {[
          { label: "Priorité haute", value: entries.filter((e) => e.severity === "high").length, hint: "À contacter rapidement" },
          { label: "Priorité moyenne", value: entries.filter((e) => e.severity === "medium").length, hint: "À programmer" },
          { label: "Suivi léger", value: entries.filter((e) => e.severity === "low").length, hint: "Simple veille" },
        ].map(({ label, value, hint }) => (
          <div className="admin-stat" key={label}>
            <div className="admin-stat-top"><span>{label}</span></div>
            <strong>{value}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </div>

      <GlassCard className="p-6">
        {entries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <HeartHandshake className="h-8 w-8 text-emerald-500" />
            <p className="text-sm font-medium text-foreground">Aucun signal critique</p>
            <p className="text-xs text-foreground/60">Les comptes nécessitant une attention apparaîtront ici.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry: CustomerRadarEntry) => (
              <div key={entry.userId} className="rounded-xl border border-[#e7e0f9] bg-white/70 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <strong className="text-sm text-foreground">{entry.name}</strong>
                    <p className="text-[11px] text-foreground/55">{entry.email}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", entry.severity === "high" ? "bg-red-500/10 text-red-500" : entry.severity === "medium" ? "bg-amber-500/10 text-amber-600" : "bg-purple-500/10 text-purple-600")}>
                      {entry.score}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => { setFocusedCustomerId(entry.userId); onNavigate?.("customers"); }}
                      className="flex items-center gap-1 rounded-lg border border-[#e7e0f9] px-3 py-1.5 text-xs hover:bg-white"
                    >
                      Fiche <ArrowUpRight size={13} />
                    </button>
                  </div>
                </div>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {entry.reasons.map((reason) => (
                    <li key={reason} className="rounded-full bg-foreground/5 px-2.5 py-1 text-[11px] text-foreground/65">{reason}</li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-purple-600">Action suggérée : {entry.nextAction}</p>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}
