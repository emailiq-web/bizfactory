import { useMemo, useState } from "react";
import { m } from "framer-motion";
import { CreditCard, ShieldCheck } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Badge } from "../../../../components/ui/badge";
import { cn } from "../../../../lib/utils";
import { buildPaymentOverview, filterPaymentOrders, formatAdminEuro, type PaymentFilter } from "../../../../lib/adminInsights";
import { useAdmin } from "../AdminContext";

const FILTERS: { key: PaymentFilter; label: string }[] = [
  { key: "all", label: "Tous" },
  { key: "paid", label: "Encaissés" },
  { key: "pending", label: "En attente" },
  { key: "failed", label: "Échoués" },
  { key: "refunded", label: "Remboursés" },
  { key: "test", label: "Simulations" },
];

export default function PaymentsTab() {
  const { allOrders } = useAdmin();
  const [filter, setFilter] = useState<PaymentFilter>("all");
  const overview = useMemo(() => buildPaymentOverview(allOrders), [allOrders]);
  const orders = useMemo(() => filterPaymentOrders(allOrders, filter), [allOrders, filter]);

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="admin-intro">
        <div>
          <span>PAIEMENTS</span>
          <h2>Suivi des encaissements réels</h2>
          <p>Seules les commandes avec payment_status « paid » et hors mode test alimentent le chiffre d'affaires.</p>
        </div>
        <div className="admin-intro-icon"><CreditCard size={24} /></div>
      </div>

      <div className="admin-stat-grid">
        {[
          { label: "Chiffre encaissé", value: formatAdminEuro(overview.paidRevenue), hint: `${overview.paidCount} paiement(s) réel(s)` },
          { label: "En attente", value: overview.pendingCount, hint: "À surveiller" },
          { label: "Échecs", value: overview.failedCount, hint: "À relancer" },
          { label: "Remboursements", value: overview.refundedCount, hint: "Exclus du chiffre" },
          { label: "Simulations", value: overview.testCount, hint: "Jamais comptabilisées" },
          { label: "Preuve Stripe", value: overview.verifiedWithStripe, hint: "Avec identifiant de paiement" },
        ].map(({ label, value, hint }) => (
          <div className="admin-stat" key={label}>
            <div className="admin-stat-top"><span>{label}</span></div>
            <strong className="text-lg">{value}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </div>

      <GlassCard className="p-6">
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={cn("rounded-full border px-3 py-1.5 text-xs transition-colors", filter === item.key ? "border-purple-500 bg-purple-500 text-white" : "border-[#e7e0f9] bg-white/70 text-foreground/65 hover:bg-white")}
            >
              {item.label}
            </button>
          ))}
        </div>

        {orders.length === 0 ? (
          <p className="py-10 text-center text-sm text-foreground/60">Aucune commande pour ce filtre.</p>
        ) : (
          <div className="space-y-2">
            {orders.map((order: any) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7e0f9] bg-white/70 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-foreground">{order.customer_name || order.customer_email || "Client inconnu"}</strong>
                    <Badge className={cn("text-[10px]", order.payment_status === "paid" ? "bg-emerald-500/10 text-emerald-600" : order.payment_status === "failed" ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-600")}>
                      {order.payment_status ?? "inconnu"}
                    </Badge>
                    {order.payment_mode === "test" && <Badge className="bg-slate-500/10 text-[10px] text-slate-600">simulation</Badge>}
                  </div>
                  <p className="mt-1 text-[11px] text-foreground/55">
                    {order.id} · {order.created_at ? new Date(order.created_at).toLocaleString("fr-FR") : "date inconnue"}
                  </p>
                </div>
                <div className="text-right">
                  <strong className="block text-sm">{formatAdminEuro(Number(order.total) || 0)}</strong>
                  <small className="block text-[11px] text-foreground/50">
                    {order.stripe_payment_id ? `Stripe ${String(order.stripe_payment_id).slice(0, 12)}…` : "aucune preuve Stripe"}
                  </small>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <p className="flex items-center gap-2 text-[11px] text-foreground/50">
        <ShieldCheck className="h-3.5 w-3.5" /> Une URL de checkout n'est pas une preuve de paiement : la délivrance dépend du webhook signé et de payment_status.
      </p>
    </m.div>
  );
}
