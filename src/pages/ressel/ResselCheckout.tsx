import { useNavigate } from "react-router-dom";
import { m } from "framer-motion";
import { Sparkles, Crown, Check, AlertTriangle, ArrowLeft } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { useResselSubscriptionPlans } from "../../lib/queries";

/**
 * Page d'abonnement Ressel Elite.
 *
 * Le tarif dédié n'est pas encore câblé dans Stripe. Aucun paiement n'est
 * proposé ici : le parcours ne peut facturer un autre plan que celui affiché.
 */
export default function ResselCheckout() {
  const navigate = useNavigate();
  const { data: plans = [] } = useResselSubscriptionPlans();
  const plan = plans[0] || { name: "Ressel Elite", features: [] as string[] };

  return (
    <div className="min-h-screen bg-[#050505]">
      <div className="max-w-lg mx-auto px-4 py-12">
        <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/20">
            <Sparkles className="w-7 h-7 text-foreground" />
          </div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Ressel Elite</h1>
          <p className="text-foreground/60 text-sm mt-1">Abonnement revente tout-inclus avec IA</p>
        </m.div>

        <GlassCard className="p-6 border-emerald-500/20 mb-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
              <Crown className="w-5 h-5 text-foreground" />
            </div>
            <div>
              <p className="font-grotesk font-semibold text-foreground text-lg">{plan.name}</p>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">TOUT INCLUS</span>
            </div>
          </div>
          <div className="mb-5">
            <span className="text-lg font-semibold text-foreground">Tarif en cours de finalisation</span>
          </div>
          <div className="space-y-2">
            {(plan.features || []).slice(0, 8).map((f: string) => (
              <div key={f} className="flex items-center gap-2 text-sm text-foreground/60">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" /> {f}
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-6 border-amber-500/20">
          <div className="flex items-start gap-3 mb-4">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-grotesk font-semibold text-foreground">Paiement indisponible</h2>
              <p className="text-sm text-foreground/60 mt-1">
                Aucun tarif Ressel Elite dédié n'est câblé dans Stripe. Le bouton de paiement est désactivé : aucun montant ne sera facturé depuis cette page.
              </p>
            </div>
          </div>
          <p className="text-xs text-foreground/60">
            Les abonnements Starter, Pro et Enterprise restent disponibles depuis la page Tarifs.
          </p>
        </GlassCard>

        <button
          onClick={() => navigate("/ressel")}
          className="mt-6 w-full py-2.5 rounded-xl border border-foreground/10 text-sm text-foreground/60 hover:text-foreground hover:bg-foreground/5 flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" /> Retour à Ressel
        </button>
      </div>
    </div>
  );
}
