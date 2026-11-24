import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Database, AlertCircle } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";

/**
 * Aucune sauvegarde n'est encore opérationnelle : il n'existe ni source de
 * données, ni planification, ni endpoint de restauration côté Supabase.
 * On affiche donc volontairement un état vide et non actionnable plutôt que
 * des sauvegardes et des statuts fictifs.
 */
export default function BackupTab() {
  useAdmin();

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center gap-3 mb-4">
        <Database className="w-5 h-5 text-purple-400" />
        <h2 className="font-grotesk font-semibold text-lg">Sauvegardes</h2>
      </div>

      <GlassCard className="p-6 border-amber-500/20">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h3 className="font-medium text-foreground">Sauvegarde et restauration non disponibles</h3>
            <p className="text-sm text-foreground/60">
              BizFactory ne dispose pas encore de sauvegarde automatique ni de restauration.
              Aucune sauvegarde n'a été créée et aucune action n'est possible depuis cet écran.
              La protection des données repose aujourd'hui sur les sauvegardes de votre hébergeur.
            </p>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <h3 className="font-medium text-foreground mb-3">Historique des sauvegardes</h3>
        <p className="text-sm text-foreground/50">Aucune sauvegarde enregistrée.</p>
      </GlassCard>
    </m.div>
  );
}
