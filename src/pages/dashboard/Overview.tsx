import { useMemo } from "react";
import { useTranslation } from "../../lib/i18n";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { TrendingUp, ShoppingCart, Store, Users, ArrowRight, Sparkles, Package, Globe, Clock } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { formatPrice } from "../../lib/utils";
import { useStores, useOrders, useCurrentUser } from "../../lib/queries";
import { selectPaidOrders, sumPaidOrders } from "../../lib/paidSales";
import { SkeletonCard } from "../../components/ui/skeleton";

import { GlassCard } from "../../components/GlassCard";
import { StaggerContainer } from "../../components/StaggerContainer";

const statusColors: Record<string, string> = {
  active: "text-green-400 bg-green-500/10 border-green-500/20",
  generating: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  draft: "text-foreground/50 bg-foreground/5 border-foreground/10",
  paused: "text-red-400 bg-red-500/10 border-red-500/20",
  pending: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  confirmed: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  shipped: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  delivered: "text-green-400 bg-green-500/10 border-green-500/20",
  cancelled: "text-red-400 bg-red-500/10 border-red-500/20",
};

export default function Overview() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data: stores = [], isLoading: storesLoading } = useStores();
  const { data: orders = [], isLoading: ordersLoading } = useOrders();
  const { data: user, isLoading: userLoading } = useCurrentUser();

  const loading = storesLoading || ordersLoading || userLoading;

  // Tous les hooks doivent être appelés avant le retour anticipé (règles des hooks).
  const chartData = useMemo(() => {
    const storeRev: Record<string, { revenue: number; orders: number }> = {};
    selectPaidOrders(orders).forEach((o) => {
      const name = stores.find((s) => s.id === o.store_id)?.name || o.store_id;
      if (!storeRev[name]) storeRev[name] = { revenue: 0, orders: 0 };
      storeRev[name].revenue += o.total;
      storeRev[name].orders++;
    });
    return Object.entries(storeRev).map(([store, data]) => ({ store, ...data }));
  }, [orders, stores]);

  if (loading) {
    return <SkeletonCard />;
  }

  const paidOrders = selectPaidOrders(orders);
  const totalRevenue = sumPaidOrders(orders);
  const activeStores = stores.filter((s) => s.status === "active").length;
  const uniqueCustomers = new Set(paidOrders.map((o) => o.customer_email)).size;

  const stats = [
    { icon: TrendingUp, label: t("overview.total_revenue"), value: formatPrice(totalRevenue, "EUR", "fr-FR"), color: "text-green-400" },
    { icon: ShoppingCart, label: t("overview.total_orders"), value: paidOrders.length.toString(), color: "text-purple-400" },
    { icon: Store, label: t("overview.active_stores"), value: activeStores.toString(), color: "text-purple-400" },
    { icon: Users, label: t("overview.customers"), value: uniqueCustomers.toString(), color: "text-purple-400" },
  ];

  const recentOrders = paidOrders.slice(-4).reverse();

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="font-grotesk text-2xl font-bold">{t("overview.welcome", { name: user?.name || "there" })} 👋</h1>
          <p className="text-foreground/50 text-sm mt-0.5">{t("overview.subtitle")}</p>
        </div>
        <button
          onClick={() => navigate("/ai-generator")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl gradient-primary text-foreground font-medium text-sm hover:opacity-90 transition-opacity glow-primary"
        >
          <Sparkles className="w-4 h-4" />
          {t("overview.create_ai")}
        </button>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {stats.map((stat, i) => (
          <m.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: i * 0.05 }}
          >
            <GlassCard className="p-4">
              <div className="flex items-start justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                  <stat.icon className="w-4 h-4 text-purple-400" />
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 ${stat.color}`}>
                  {stat.label}
                </span>
              </div>
              <div className="text-xl font-bold">{stat.value}</div>
              <div className="text-sm text-foreground/50 mt-0.5">{stat.label}</div>
            </GlassCard>
          </m.div>
        ))}
      </div>

      {/* Chart + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2">
          <GlassCard className="p-4">
            <h3 className="font-grotesk font-semibold mb-4">Revenu encaissé par boutique</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  role="img"
                  aria-label="Revenu encaissé par boutique (commandes payées hors tests)"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="store" stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v} €`} />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(0,0,0,0.95)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "12px",
                      color: "#fff",
                      fontSize: "13px",
                    }}
                    formatter={(v: any) => [formatPrice(Number(v), "EUR", "fr-FR"), "Revenu"]}
                  />
                  <Bar dataKey="revenue" fill="rgba(255,255,255,0.3)" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </div>

        <div>
          <GlassCard className="p-4">
            <h3 className="font-grotesk font-semibold mb-3">{t("overview.quick_actions")}</h3>
            <div className="space-y-1.5">
              {[
                { icon: Sparkles, label: t("overview.gen_ai_store"), color: "text-purple-400", onClick: () => navigate("/ai-generator") },
                { icon: Package, label: t("overview.add_product"), color: "text-emerald-400", onClick: () => navigate("/products") },
                { icon: ShoppingCart, label: t("overview.view_orders"), color: "text-purple-400", onClick: () => navigate("/orders") },
                { icon: Globe, label: t("overview.browse_packs"), color: "text-purple-400", onClick: () => navigate("/packs") },
              ].map((action) => (
                <button
                  key={action.label}
                  onClick={action.onClick}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl glass hover:bg-foreground/[0.06] transition-colors group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-foreground/5 flex items-center justify-center">
                      <action.icon className={`w-3.5 h-3.5 ${action.color}`} />
                    </div>
                    <span className="text-sm">{action.label}</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-foreground/20 group-hover:text-foreground/50 transition-colors" />
                </button>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Stores + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* My Stores */}
        <GlassCard className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-grotesk font-semibold">{t("overview.my_stores")}</h3>
            <button onClick={() => navigate("/my-store")} className="text-xs text-purple-400 hover:text-purple-300">{t("overview.view_all")}</button>
          </div>
          {stores.length === 0 ? (
            <div className="text-center py-8">
              <Store className="w-8 h-8 mx-auto mb-2 text-foreground/20" />
              <p className="text-sm text-foreground/50">{t("overview.no_stores")}</p>
              <button onClick={() => navigate("/ai-generator")} className="mt-2 text-sm text-purple-400 hover:text-purple-300">{t("overview.create_first_store")}</button>
            </div>
          ) : (
            <StaggerContainer className="space-y-2" staggerMs={60}>
              {stores.slice(0, 3).map((s) => (
                <div key={s.id} className="flex items-center justify-between p-2.5 rounded-xl glass">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-lg" style={{ background: `linear-gradient(135deg, ${s.primary_color}, ${s.secondary_color})` }}>
                      🏪
                    </div>
                    <div>
                      <p className="text-sm font-medium">{s.name}</p>
                      <p className="text-xs text-foreground/60">{s.niche}</p>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[s.status]}`}>{s.status}</span>
                </div>
              ))}
            </StaggerContainer>
          )}
        </GlassCard>

        {/* Recent Orders */}
        <GlassCard className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-grotesk font-semibold">{t("overview.recent_orders")}</h3>
            <button onClick={() => navigate("/orders")} className="text-xs text-purple-400 hover:text-purple-300">{t("overview.view_all")}</button>
          </div>
          {recentOrders.length === 0 ? (
            <div className="text-center py-8">
              <Clock className="w-8 h-8 mx-auto mb-2 text-foreground/20" />
              <p className="text-sm text-foreground/50">{t("overview.no_orders")}</p>
            </div>
          ) : (
            <StaggerContainer className="space-y-2" staggerMs={50}>
              {recentOrders.map((o) => (
                <div key={o.id} className="flex items-center justify-between p-2.5 rounded-xl glass">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ background: o.status === "delivered" ? "rgba(255,255,255,0.6)" : o.status === "pending" ? "rgba(255,255,255,0.3)" : o.status === "shipped" ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.4)" }} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{o.customer_name}</p>
                      <p className="text-xs text-foreground/60 truncate">{o.customer_email}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold">{formatPrice(o.total)}</p>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${statusColors[o.status]}`}>{o.status}</span>
                  </div>
                </div>
              ))}
            </StaggerContainer>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

