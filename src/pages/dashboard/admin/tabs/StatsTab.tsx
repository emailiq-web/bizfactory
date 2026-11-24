import { useMemo } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { BarChart3, Users, ShoppingCart, Store } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { selectPaidOrders, sumPaidOrders } from "../../../../lib/paidSales";
import { formatPrice } from "../../../../lib/utils";

export default function StatsTab() {
  const { t, users, allOrders, stats } = useAdmin();
  const orders = allOrders || [];

  // Revenu quotidien réel : 30 derniers jours, commandes payées hors tests.
  const revenueByDay = useMemo(() => {
    const paid = selectPaidOrders(orders);
    const totals = new Map<string, number>();
    paid.forEach((o: any) => {
      const day = String(o.created_at || "").slice(0, 10);
      if (!day) return;
      totals.set(day, (totals.get(day) || 0) + (Number(o.total) || 0));
    });
    const today = new Date();
    const max = Math.max(1, ...totals.values());
    return Array.from({ length: 30 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (29 - i));
      const key = d.toISOString().slice(0, 10);
      const value = Math.round((totals.get(key) || 0) * 100) / 100;
      return {
        day: d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }),
        value,
        pct: Math.round((value / max) * 100),
      };
    });
  }, [orders]);

  const hasRevenue = revenueByDay.some((d) => d.value > 0);
  const paidOrders = useMemo(() => selectPaidOrders(orders), [orders]);

  const userStats = useMemo(() => {
    const all = users || [];
    const actifs = all.filter((u: any) => u.subscription?.status === "active").length;
    return [
      { label: "Total", value: all.length },
      { label: "Administrateurs", value: all.filter((u: any) => u.role === "admin").length },
      { label: "Abonnements actifs", value: actifs },
      { label: "Sans abonnement", value: all.length - actifs },
    ];
  }, [users]);

  const orderStats = useMemo(() => [
    { label: "Total", value: orders.length },
    { label: "Payées (hors tests)", value: paidOrders.length },
    { label: "En attente", value: orders.filter((o: any) => o.payment_status === "pending").length },
    { label: "Remboursées", value: orders.filter((o: any) => o.payment_status === "refunded").length },
    { label: "Revenu encaissé", value: formatPrice(sumPaidOrders(orders), "EUR", "fr-FR") },
  ], [orders, paidOrders.length]);

  const storeStats = useMemo(() => [
    { label: "Total", value: Number(stats?.totalStores) || 0 },
  ], [stats?.totalStores]);

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <BarChart3 className="w-5 h-5 text-purple-400" />
          <h2 className="font-grotesk font-semibold">{t("admin.stats.revenue")}</h2>
        </div>
        {!hasRevenue && (
          <p className="text-sm text-foreground/60 mb-4">
            Aucune vente encaissée sur les 30 derniers jours. Seules les commandes payées, hors tests, sont comptées.
          </p>
        )}
        <div className="space-y-2">
          {revenueByDay.map((d, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-xs text-foreground/60 w-14 shrink-0 text-right">{d.day}</span>
              <div className="flex-1 h-5 rounded-full bg-foreground/5 overflow-hidden">
                <m.div
                  initial={{ width: 0 }}
                  animate={{ width: `${d.pct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 to-purple-500"
                />
              </div>
              <span className="text-xs text-foreground/60 w-24 text-right">{formatPrice(d.value, "EUR", "fr-FR")}</span>
            </div>
          ))}
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Users className="w-4 h-4 text-purple-400" />
            <h3 className="font-grotesk font-semibold text-sm">{t("admin.stats.users")}</h3>
          </div>
          {userStats.map((s, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-foreground/5 last:border-0">
              <span className="text-xs text-foreground/60">{s.label}</span>
              <span className="text-sm font-bold text-foreground">{s.value}</span>
            </div>
          ))}
        </GlassCard>
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <ShoppingCart className="w-4 h-4 text-purple-400" />
            <h3 className="font-grotesk font-semibold text-sm">{t("admin.stats.orders")}</h3>
          </div>
          {orderStats.map((s, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-foreground/5 last:border-0">
              <span className="text-xs text-foreground/60">{s.label}</span>
              <span className="text-sm font-bold text-foreground">{s.value}</span>
            </div>
          ))}
        </GlassCard>
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Store className="w-4 h-4 text-purple-400" />
            <h3 className="font-grotesk font-semibold text-sm">{t("admin.stats.stores")}</h3>
          </div>
          {storeStats.map((s, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-foreground/5 last:border-0">
              <span className="text-xs text-foreground/60">{s.label}</span>
              <span className="text-sm font-bold text-foreground">{s.value}</span>
            </div>
          ))}
        </GlassCard>
      </div>
    </m.div>
  );
}
