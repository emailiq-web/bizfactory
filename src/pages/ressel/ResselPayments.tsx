import { m } from "framer-motion";
import { CreditCard, Wallet } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { useResselRecentOrders, useResselStats } from "../../lib/queries";
import { formatPrice } from "../../lib/utils";

function paymentLabel(status: string): string {
  const value = status.toLowerCase();
  if (value === "paid" || value === "completed" || value === "complete") return "Réglée";
  if (value === "refunded") return "Remboursée";
  if (value === "pending" || value === "attente" || value.includes("en attente")) return "En attente";
  return status || "Statut inconnu";
}

export default function ResselPayments() {
  const { data: stats } = useResselStats();
  const { data: recent = [] } = useResselRecentOrders();
  const stripeKeyPresent = Boolean(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Paiements</h2>
          <p className="text-foreground/60 text-sm mt-1">
            Chiffres calculés à partir des ventes enregistrées. Les simulations de test sont exclues.
          </p>
        </div>
        <Button disabled title="La création d'un paiement se fait depuis une commande, pas depuis cet écran.">
          <CreditCard /> Nouveau paiement
        </Button>
      </div>

      <div className="grid lg:grid-cols-4 gap-4">
        <GlassCard className="p-4">
          <p className="text-[11px] text-foreground/50 mb-1">Revenu encaissé</p>
          <p className="text-2xl font-bold text-emerald-400">{formatPrice(stats?.total_revenue ?? 0, "EUR", "fr-FR")}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[11px] text-foreground/50 mb-1">Ventes enregistrées</p>
          <p className="text-2xl font-bold text-blue-400">{stats?.total_orders ?? 0}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[11px] text-foreground/50 mb-1">En attente</p>
          <p className="text-2xl font-bold text-amber-400">{stats?.pending_orders ?? 0}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[11px] text-foreground/50 mb-1">Plateformes connectées</p>
          <p className="text-2xl font-bold text-purple-400">{stats?.platform_count ?? 0}</p>
        </GlassCard>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <CreditCard className="w-5 h-5 text-emerald-400" />
            <h3 className="font-grotesk font-semibold text-foreground">Stripe</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-foreground/10">
              <span className="text-sm text-foreground">Clé publique incluse au build</span>
              <span className={`text-[10px] px-2 py-0.5 rounded border ${stripeKeyPresent ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border-amber-500/20"}`}>
                {stripeKeyPresent ? "Présente" : "Absente"}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-foreground/10">
              <span className="text-sm text-foreground">Webhook de paiement</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-foreground/5 text-foreground/60 border border-foreground/10">
                Non vérifiable depuis le navigateur
              </span>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Wallet className="w-5 h-5 text-blue-400" />
            <h3 className="font-grotesk font-semibold text-foreground">PayPal</h3>
          </div>
          <p className="text-sm text-foreground/60">
            PayPal n'est pas intégré : aucun paiement PayPal n'est accepté ni affiché comme configuré.
          </p>
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <h3 className="font-grotesk font-semibold text-foreground mb-4">Dernières ventes</h3>
        {recent.length === 0 && (
          <p className="text-sm text-foreground/60">Aucune vente enregistrée pour le moment.</p>
        )}
        {recent.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-foreground/60 border-b border-foreground/5">
                  <th className="pb-3 pr-4">Date</th>
                  <th className="pb-3 pr-4">Client</th>
                  <th className="pb-3 pr-4">Montant</th>
                  <th className="pb-3 pr-4">Origine</th>
                  <th className="pb-3">Statut</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((sale) => (
                  <tr key={sale.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                    <td className="py-3 pr-4 text-foreground/60 text-xs">
                      {sale.date ? new Date(sale.date).toLocaleDateString("fr-FR") : "Date inconnue"}
                    </td>
                    <td className="py-3 pr-4 text-foreground text-xs">{sale.customer}</td>
                    <td className="py-3 text-right text-foreground">{formatPrice(sale.amount, "EUR", "fr-FR")}</td>
                    <td className="py-3 pr-4 text-foreground/60 text-xs">{sale.platform}</td>
                    <td className="py-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded ${paymentLabel(sale.status) === "En attente" ? "bg-amber-500/10 text-amber-400" : "bg-emerald-500/10 text-emerald-400"}`}>
                        {paymentLabel(sale.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}
