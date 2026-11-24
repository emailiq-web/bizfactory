import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Flag, Eye } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { ALL_FEATURES, STATUS_CONFIG, STATUS_OPTIONS } from "../shared";
import {
  normalizeFeatureFlag,
  readCachedFlags,
  saveFeatureFlag,
  withFeatureStatus,
} from "../../../../lib/featureFlags";
import type { FeatureStatus, GlobalFeatureFlags } from "../../../../lib/types";

export default function FeaturesTab() {
  const { t, siteSettings, setSiteSettings, setFeaturesRev, toast, user } = useAdmin();
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // Les flags arrivent de Supabase via site_settings ; le cache local évite un
  // écran vide avant le chargement initial.
  const flags: GlobalFeatureFlags = siteSettings.global_feature_flags ?? readCachedFlags();

  const handleStatusChange = async (key: string, status: FeatureStatus) => {
    const current = flags;
    const meta = {
      updatedAt: new Date().toISOString(),
      updatedBy: user?.email || user?.name || "admin",
    };

    setSavingKey(key);
    const { error } = await saveFeatureFlag(key, status, current, meta);
    setSavingKey(null);

    if (error) {
      // Typiquement une erreur RLS : on ne fait pas croire à un succès.
      toast("error", "Enregistrement impossible", error);
      return;
    }

    // Reflet immédiat dans le contexte admin. withFeatureStatus conserve toutes
    // les autres clés, y compris la configuration `waitlist`.
    const next = withFeatureStatus(current, key, status, meta);
    setSiteSettings((prev) => ({ ...prev, global_feature_flags: next }));
    setFeaturesRev((n) => n + 1);
    window.dispatchEvent(new Event("features-updated"));
    toast("success", "Statut enregistré");
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <Flag className="w-5 h-5 text-purple-400" />
          <div>
            <h2 className="font-grotesk font-semibold text-foreground">Feature Flags</h2>
            <p className="text-xs text-foreground/60">Gérez le statut global des fonctionnalités (indépendant des plans)</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ALL_FEATURES.map((af) => {
            const flag = normalizeFeatureFlag(af.key, flags[af.key]);
            const currentStatus = flag?.status ?? "active";
            const cfg = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.active;
            const StatusIcon = cfg.icon;
            const isSaving = savingKey === af.key;

            return (
              <div key={af.key} className={cn("rounded-xl p-4 border transition-all", cfg.bg)}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <StatusIcon className={cn("w-4 h-4", cfg.color)} />
                    <span className="text-sm font-medium text-foreground">{t(af.labelKey || af.key)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleStatusChange(af.key, opt.value)}
                      className={cn(
                        "px-2 py-1 rounded-md text-[10px] font-medium transition-all disabled:opacity-50 disabled:cursor-wait",
                        currentStatus === opt.value
                          ? (STATUS_CONFIG[opt.value]?.bg + " " + STATUS_CONFIG[opt.value]?.color)
                          : "bg-foreground/5 text-foreground/50 hover:text-foreground/60"
                      )}
                    >
                      <opt.icon className="w-3 h-3 inline mr-1" />
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="mt-2 min-h-4">
                  {isSaving ? (
                    <p className="text-[10px] text-purple-400">Enregistrement…</p>
                  ) : flag?.updatedAt ? (
                    <p className="text-[10px] text-foreground/50">
                      Mis à jour {new Date(flag.updatedAt).toLocaleString("fr-FR")}
                      {flag.updatedBy ? ` par ${flag.updatedBy}` : ""}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Badges in sidebar */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <Eye className="w-5 h-5 text-purple-400" />
          <div>
            <h3 className="font-grotesk font-semibold text-foreground">Badges dans la sidebar</h3>
            <p className="text-xs text-foreground/60">Contrôle les badges NEW / BETA / MAINTENANCE visibles dans le menu</p>
          </div>
        </div>
        <p className="text-sm text-foreground/60">
          Les badges sont automatiquement définis selon le statut : <strong className="text-purple-400">Nouveau</strong>, <strong className="text-purple-400">Beta</strong>, <strong className="text-amber-400">Maintenance</strong>.
        </p>
      </GlassCard>
    </m.div>
  );
}
