import { useState, useMemo } from "react";
import { Wallet, Copy, Check, Download } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";

import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";

import { formatPrice } from "../../lib/utils";
import { useTranslation } from "../../lib/i18n";
import { useOrders } from "../../lib/queries";
import { selectPaidOrders, sumPaidOrders } from "../../lib/paidSales";

export default function Payouts() {
  const { t } = useTranslation();
  const { data: orders = [] } = useOrders();
  // Solde = somme des commandes réellement encaissées, hors simulations et hors
  // remboursements. Aucun virement n'est déclenché depuis cet écran.
  const paidOrders = useMemo(() => selectPaidOrders(orders), [orders]);
  const balance = useMemo(() => sumPaidOrders(orders), [orders]);

  // Historique des encaissements (pas des virements) :aucune date de virement
  // n'est disponible côté base, on affiche celle de la commande.
  const recentPayouts = useMemo(() =>
    paidOrders.slice(0, 5).map((o) => ({
      id: o.id,
      method: "Encaissement boutique",
      amount: Number(o.total) || 0,
      date: o.created_at
        ? new Date(o.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })
        : "Date inconnue",
      email: o.customer_email,
    })),
    [paidOrders]
  );

  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(balance.toFixed(2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="font-grotesk text-2xl font-bold">{t("payouts.title")}</h1>
            <p className="text-foreground/50 text-sm">{t("payouts.subtitle")}</p>
          </div>
        </div>
      </div>

      {/* Balance card */}
      <GlassCard className="p-6 mb-8 glow-primary border-emerald-500/20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-foreground/60 uppercase tracking-wider mb-1">Encaissements (commandes payées, hors tests)</p>
            <div className="flex items-center gap-3">
              <span className="text-4xl font-grotesk font-bold text-gradient">{formatPrice(balance)}</span>
              <button
                type="button"
                onClick={handleCopy}
                aria-label={copied ? "Solde copié" : "Copier le solde"}
                className="p-2 rounded-lg hover:bg-foreground/10 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-foreground/70" />}
              </button>
            </div>
            <p className="text-xs text-foreground/50 mt-1">Ce montant n'est pas un solde bancaire : les virements sont gérés par votre prestataire de paiement.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2" disabled>
              <Download className="w-4 h-4" /> {t("payouts.statement")} (bientôt disponible)
            </Button>
          </div>
        </div>
      </GlassCard>

      {/* Methods — aucun retrait n'est opérationnel en l'état */}
      <GlassCard className="p-6 mb-8">
        <h2 className="font-grotesk text-lg font-semibold mb-4">{t("payouts.withdraw_methods")}</h2>
        <p className="text-sm text-foreground/60">
          Les retraits ne sont pas encore disponibles : aucun virement n'est déclenché depuis BizFactory. Vos fonds sont gérés directement par votre compte de paiement (Stripe). Les moyens ci-dessous sont désactivés en attendant cette intégration.
        </p>
      </GlassCard>

      {/* Historique des encaissements, pas des virements */}
      <GlassCard className="p-6">
        <h2 className="font-grotesk text-lg font-semibold mb-4">Derniers encaissements</h2>
        <div className="space-y-3">
          {recentPayouts.map((p) => (
            <div key={p.id} className="flex items-center justify-between glass rounded-xl p-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm bg-emerald-500/10">
                💳
              </div>
                <div>
                  <p className="text-sm font-medium">{p.method}</p>
                  <p className="text-xs text-foreground/60">{p.date} — {p.email}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{formatPrice(p.amount)}</p>
                <Badge variant="success" className="text-[10px]">Encaissé</Badge>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

    </div>
  );
}
