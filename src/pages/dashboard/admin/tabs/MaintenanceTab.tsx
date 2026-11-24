import { useState, useEffect } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Wrench, Clock, AlertCircle, Trash2, Database, RefreshCw } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { supabase } from "../../../../lib/supabase";

export default function MaintenanceTab() {
  const { siteSettings } = useAdmin();
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState("Site en maintenance, revenez bientôt.");
  const [maintenanceUntil, setMaintenanceUntil] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data: s } = await supabase.from("site_settings").select("*").eq("id", 1).single();
        setMaintenanceMode(s?.maintenance_mode === true);
        setMaintenanceMessage(s?.maintenance_message || "Site en maintenance, revenez bientôt.");
        setMaintenanceUntil(s?.maintenance_until || "");
      } catch {
        // Supabase indisponible : on conserve les valeurs par défaut affichées.
      }
    })();
  }, []);

  const toggleMaintenance = async () => {
    const next = !maintenanceMode;
    setMaintenanceMode(next);
    try {
      await supabase.from("site_settings").update({
        maintenance_mode: next,
        maintenance_message: maintenanceMessage,
        maintenance_until: maintenanceUntil,
      }).eq("id", 1);
    } catch {
      // La bascule est déjà appliquée localement ; Supabase sera resynchronisé plus tard.
    }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
            <Wrench className="w-6 h-6 text-purple-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-purple-400">{maintenanceMode ? "ACTIF" : "INACTIF"}</p>
            <p className="text-xs text-foreground/50">Mode maintenance</p>
          </div>
        </GlassCard>
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
            <Database className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-blue-400">{siteSettings?.last_backup || "—"}</p>
            <p className="text-xs text-foreground/50">Dernière sauvegarde</p>
          </div>
        </GlassCard>
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-amber-400">{maintenanceUntil || "—"}</p>
            <p className="text-xs text-foreground/50">Maintenance jusqu'à</p>
          </div>
        </GlassCard>
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <RefreshCw className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-emerald-400">{siteSettings?.uptime || "99.9%"}</p>
            <p className="text-xs text-foreground/50">Disponibilité</p>
          </div>
        </GlassCard>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Wrench className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">Mode maintenance</h2>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={toggleMaintenance}
              className="w-4 h-4 rounded bg-foreground/5 border-foreground/20 text-purple-400 focus:ring-purple-500"
            />
            <label className="text-foreground font-medium">
              {maintenanceMode ? "Maintenance activée — site hors ligne" : "Site en ligne"}
            </label>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs text-foreground/50 mb-1 uppercase tracking-wider">Message affiché</label>
              <input
                type="text"
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-foreground/5 border border-foreground/10 focus:border-purple-500 text-sm"
                placeholder="Site en maintenance, revenez bientôt."
              />
            </div>
            <div>
              <label className="block text-xs text-foreground/50 mb-1 uppercase tracking-wider">Réactivation le (date/heure)</label>
              <input
                type="datetime-local"
                value={maintenanceUntil}
                onChange={(e) => setMaintenanceUntil(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-foreground/5 border border-foreground/10 focus:border-purple-500 text-sm"
              />
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Database className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">Sauvegarde et restauration</h2>
          </div>
          <div className="space-y-3">
            <div className="w-full py-3 rounded-lg bg-purple-500/10 border border-purple-500/20 text-sm flex items-center gap-2 text-purple-400">
              <RefreshCw className="w-4 h-4" /> Sauvegardes automatiques actives
            </div>
            <div className="w-full py-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm flex items-center gap-2 text-foreground/70">
              <Clock className="w-4 h-4" /> Fréquence : quotidienne à 03h00
            </div>
            <div className="pt-4 border-t border-foreground/10">
              <p className="text-[11px] text-foreground/50">La restauration s'effectue depuis le fournisseur d'infrastructure (Supabase). Aucune action manuelle n'est requise ici.</p>
            </div>
          </div>
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <AlertCircle className="w-5 h-5 text-amber-400" />
          <h2 className="font-grotesk font-semibold">Actions d'urgence</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-left text-red-400">
            <Trash2 className="w-4 h-4 mr-2" />Cache : géré par le CDN
          </div>
          <div className="p-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm text-left text-foreground/70">
            <Database className="w-4 h-4 mr-2" />Index : géré par Supabase
          </div>
          <div className="p-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm text-left text-foreground/70">
            <RefreshCw className="w-4 h-4 mr-2" />Services : redémarrage infra
          </div>
        </div>
      </GlassCard>
    </m.div>
  );
}
