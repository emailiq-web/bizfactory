import { useMemo } from "react";
import { m } from "framer-motion";
import { TrendingUp, ShoppingCart, BarChart3, DollarSign } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { useResselOrders, useResselProducts } from "../../lib/queries";
import { KpiRow } from "../../components/ressel/KpiRow";

const DAY_NAMES = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

function getDayName(dateStr: string) {
  try { return DAY_NAMES[new Date(dateStr + "T12:00:00").getDay()]; } catch { return "N/A"; }
}

export default function ResselAnalytics() {
  const { data: orders = [] } = useResselOrders();
  const { data: products = [] } = useResselProducts();

  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((s, o) => s + o.amount, 0);
  const totalProfit = orders.reduce((s, o) => s + o.profit, 0);

  // Build product name → category map
  const productCategory = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => map.set(p.name, p.category));
    return map;
  }, [products]);

  // Best days: group orders by day of week
  const bestDays = useMemo(() => {
    const dayMap: Record<string, { revenue: number; orders: number }> = {};
    orders.forEach((o) => {
      const day = getDayName(o.date);
      if (!dayMap[day]) dayMap[day] = { revenue: 0, orders: 0 };
      dayMap[day].revenue += o.amount;
      dayMap[day].orders++;
    });
    return DAY_NAMES.map((d) => ({ day: d, ...(dayMap[d] || { revenue: 0, orders: 0 }) }));
  }, [orders]);

  const maxDayRevenue = Math.max(...bestDays.map((d) => d.revenue), 1);

  // Categories: join orders with products
  const categories = useMemo(() => {
    const catMap: Record<string, { orders: number; revenue: number; margins: number[] }> = {};
    orders.forEach((o) => {
      const cat = productCategory.get(o.product) || "Autre";
      if (!catMap[cat]) catMap[cat] = { orders: 0, revenue: 0, margins: [] };
      catMap[cat].orders++;
      catMap[cat].revenue += o.amount;
      const product = products.find((p) => p.name === o.product);
      if (product) catMap[cat].margins.push(product.margin);
    });
    return Object.entries(catMap).map(([category, data]) => ({
      category,
      orders: data.orders,
      revenue: data.revenue,
      margin: data.margins.length ? Math.round(data.margins.reduce((a, b) => a + b, 0) / data.margins.length) : 0,
    }));
  }, [orders, productCategory, products]);

  const maxCategoryOrders = Math.max(...categories.map((c) => c.orders), 1);

  // Platforms: group by platform
  const platforms = useMemo(() => {
    const platMap: Record<string, { revenue: number; count: number; profit: number }> = {};
    orders.forEach((o) => {
      if (!platMap[o.platform]) platMap[o.platform] = { revenue: 0, count: 0, profit: 0 };
      platMap[o.platform].revenue += o.amount;
      platMap[o.platform].count++;
      platMap[o.platform].profit += o.profit;
    });
    const totalRev = Object.values(platMap).reduce((s, p) => s + p.revenue, 0) || 1;
    return Object.entries(platMap).map(([platform, data]) => ({
      platform,
      revenue: data.revenue,
      share: (data.revenue / totalRev) * 100,
    }));
  }, [orders]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Analytics</h1>
        <p className="text-foreground/60 text-sm mt-1">Analysez vos performances et tendances de revente</p>
      </div>

      <KpiRow items={[
        { icon: ShoppingCart, label: "Commandes totales", value: totalOrders.toString(), color: "from-emerald-400 to-teal-500" },
        { icon: TrendingUp, label: "Revenu total", value: `$${totalRevenue.toFixed(0)}`, color: "from-blue-400 to-indigo-500" },
        { icon: BarChart3, label: "Profit total", value: `$${totalProfit.toFixed(0)}`, color: "from-violet-400 to-purple-500" },
        { icon: DollarSign, label: "Prix moyen", value: `$${(totalRevenue / (totalOrders || 1)).toFixed(2)}`, color: "from-amber-400 to-orange-500" },
      ]} />

      <div className="grid lg:grid-cols-2 gap-6">
        <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-5">Meilleurs jours de vente</h2>
            <div className="space-y-2.5">
              {bestDays.map((d) => (
                <div key={d.day}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-foreground/60 font-medium w-8">{d.day}</span>
                    <div className="flex-1 mx-3">
                      <div className="h-2 rounded-full bg-foreground/5 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400" style={{ width: `${(d.revenue / maxDayRevenue) * 100}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="text-emerald-400 font-medium w-16 text-right">${d.revenue}</span>
                      <span className="text-foreground/60 w-8 text-right">{d.orders} cmd</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-foreground/50 mt-4 text-center">Répartition des ventes par jour de la semaine</p>
          </GlassCard>
        </m.div>

        <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-5">Performance par catégorie</h2>
            <div className="space-y-3">
              {categories.map((c) => (
                <div key={c.category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-foreground/80 font-medium">{c.category}</span>
                      <span className="text-emerald-400 text-[10px]">Marge {c.margin}%</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-foreground/50">${c.revenue}</span>
                      <span className="text-foreground/60">{c.orders} cmd</span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-foreground/5 overflow-hidden flex">
                    <div className="h-full bg-gradient-to-r from-violet-400 to-purple-500 rounded-full" style={{ width: `${(c.orders / maxCategoryOrders) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </m.div>
      </div>

      <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-4">Revenu par plateforme</h2>
          <div className="grid md:grid-cols-4 gap-4">
            {platforms.map((p) => (
              <div key={p.platform} className="p-4 rounded-xl bg-foreground/[0.03] border border-foreground/[0.06] text-center">
                <p className="text-sm font-medium text-foreground mb-1">{p.platform}</p>
                <p className="text-2xl font-bold text-emerald-400">${p.revenue.toFixed(0)}</p>
                <p className="text-[10px] text-foreground/60 mt-1">{p.share.toFixed(0)}% du revenu</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </m.div>
    </div>
  );
}
