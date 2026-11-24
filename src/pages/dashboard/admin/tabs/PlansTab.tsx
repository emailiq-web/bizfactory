import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Sparkles, Zap, Store, Crown } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { ALL_FEATURES, STATUS_CONFIG, STATUS_OPTIONS, planColors } from "../shared";
import type { FeatureStatus, PlanId } from "../../../../lib/types";

export default function PlansTab() {
  const { features, setFeatures, t } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {(["free", "starter", "pro", "enterprise"] as PlanId[]).map((planId) => (
        <GlassCard key={planId} className="p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className={cn("w-8 h-8 rounded-lg bg-foreground/5 border border-foreground/10 flex items-center justify-center", planColors[planId])}>
              {planId === "free" ? <Sparkles className="w-4 h-4" /> : planId === "starter" ? <Zap className="w-4 h-4" /> : planId === "pro" ? <Store className="w-4 h-4" /> : <Crown className="w-4 h-4" />}
            </div>
            <h3 className="font-grotesk font-semibold text-lg text-foreground capitalize">{planId}</h3>
            <span className="text-[10px] text-foreground/50 ml-auto">
              {features[planId]?.filter(f => f.enabled).length ?? 0}/{ALL_FEATURES.length} actives
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {ALL_FEATURES.map((af) => {
              const feat = features[planId]?.find((f) => f.key === af.key);
              const enabled = feat?.enabled ?? false;
              const status = feat?.status || (enabled ? "active" : "blocked");
              const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.active;
              const StatusIcon = cfg.icon;
              return (
                <div
                  key={af.key}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-all",
                    cfg.bg,
                    !enabled && status === "blocked" && "opacity-50"
                  )}
                >
                  <StatusIcon className={cn("w-3 h-3 shrink-0", cfg.color)} />
                  <span className="flex-1">{t(af.labelKey || af.key)}</span>
                  <select
                    value={status}
onChange={(e) => {
                      const newStatus = e.target.value as FeatureStatus;
                      const updated = { ...features };
                      const f = updated[planId].find(x => x.key === af.key);
                      if (f) {
                        f.status = newStatus;
                        f.enabled = newStatus !== "blocked" && newStatus !== "maintenance";
                      }
                      setFeatures(updated);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                      "text-[10px] rounded-md px-1.5 py-0.5 border bg-transparent cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc]/70 focus-visible:border-[#c084fc]/60",
                      cfg.color, "border-foreground/10 hover:border-foreground/30"
                    )}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </GlassCard>
      ))}
    </m.div>
  );
}


