import { m } from "framer-motion";
import { CreditCard } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";

export default function ResselBankReconciliation() {
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="font-grotesk text-xl font-bold text-foreground">Rapprochement Bancaire</h2>
        <p className="text-foreground/60 text-sm mt-1">Rapprochez vos transactions bancaires avec vos commandes</p>
      </div>

      <GlassCard className="p-6 border-amber-500/20">
        <div className="flex items-start gap-3">
          <CreditCard className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h3 className="font-medium text-foreground">Import de relevé non disponible</h3>
            <p className="text-sm text-foreground/60">
              L'import de relevés bancaires et le rapprochement automatique ne sont pas encore
              opérationnels. Aucune transaction n'est chargée et aucune action n'est possible
              depuis cet écran.
            </p>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <h3 className="font-grotesk font-semibold text-foreground mb-3">Transactions</h3>
        <p className="text-sm text-foreground/50">Aucune transaction importée.</p>
      </GlassCard>
    </m.div>
  );
}
