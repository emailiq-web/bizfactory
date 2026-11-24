import { useState, useMemo } from "react";
import { BarChart3, Store } from "lucide-react";
import { useTranslation } from "../../lib/i18n";
import { GlassCard } from "../../components/GlassCard";

import { Badge } from "../../components/ui/badge";
import { Select } from "../../components/ui/select";
import { useStores, useOrders, useProducts } from "../../lib/queries";
import { selectPaidOrders, sumPaidOrders } from "../../lib/paidSales";
import { cn, formatPrice } from "../../lib/utils";

const statusColors: Record<string, string> = {
  pending: "text-amber-400 bg-amber-500/10",
  confirmed: "text-purple-400 bg-purple-500/10",
  shipped: "text-purple-400 bg-purple-500/10",
  delivered: "text-emerald-400 bg-emerald-500/10",
  cancelled: "text-red-400 bg-red-500/10",
  refunded: "text-red-400 bg-red-500/10",
};

export default function Analytics() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("overview");

  const { data: stores = [] } = useStores();
  const { data: orders = [] } = useOrders();
  const { data: products = [] } = useProducts();
  const [selectedStore, setSelectedStore] = useState("all");

  const filteredOrders = selectedStore === "all" ? orders : orders.filter((o) => o.store_id === selectedStore);
  // Uniquement les ventes réellement encaissées : cohérent avec Overview et Payouts.
  const paidOrders = selectPaidOrders(filteredOrders);
  const totalRevenue = sumPaidOrders(filteredOrders);

  const ordersByStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredOrders.forEach((o) => { counts[o.status] = (counts[o.status] || 0) + 1; });
    return counts;
  }, [filteredOrders]);

  const totalOrders = paidOrders.length;
  const maxStatus = Math.max(...Object.values(ordersByStatus), 1);
  const totalProducts = products.filter((p) => selectedStore === "all" || p.store_id === selectedStore).length;
  const avgOrderValue = totalOrders ? totalRevenue / totalOrders : 0;
  const deliveredOrders = paidOrders.filter((o) => o.status === "delivered").length;
  const deliveryRate = totalOrders ? ((deliveredOrders / totalOrders) * 100).toFixed(1) : "0.0";

  const handleExport = () => {
    const header = "id,store_id,statut,total,date";
    const rows = filteredOrders.map((o) =>
      [o.id, o.store_id, o.status, o.total, o.created_at || ""].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
    );
    const blob = new Blob(["\uFEFF" + [header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bizfactory-analytics.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="font-grotesk text-2xl font-bold">{t("analytics.title")}</h1>
            <p className="text-foreground/50 text-sm">{t("analytics.subtitle")}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Select value={selectedStore} onChange={(e) => setSelectedStore(e.target.value)} className="w-48">
            <option value="all">{t("analytics.all_stores")}</option>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
      </div>

      <div className="w-full rounded-2xl p-6 md:p-8 transition-all duration-300 ease-out bg-[#0d0d1f] border border-foreground/10 shadow-[0_1px_3px_rgba(0,0,0,0.3),0_10px_40px_rgba(0,0,0,0.4)]">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h2 className="text-xl font-grotesk font-semibold mb-1">{t("analytics.analytics_overview")}</h2>
            <p className="text-sm text-foreground/50">{t("analytics.subtitle")}</p>
          </div>
        </div>

        <div className="mb-6">
          <div className="flex space-x-1 relative border-b border-foreground/10">
            {["overview", "analytics", "reports"].map((tab) => {
              const tabKey = tab === "overview" ? "analytics.overview" : tab === "analytics" ? "analytics.analytics" : "analytics.reports";
              return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-4 py-2 text-sm font-medium capitalize transition-colors relative z-10",
                  activeTab === tab ? "text-purple-400" : "text-foreground/50 hover:text-foreground/80"
                )}
              >
                  {t(tabKey)}
                </button>
              );
            })}
            <div
              className="absolute bottom-0 h-0.5 bg-gradient-to-r from-purple-500 to-purple-500 transition-all duration-300 ease-in-out"
              style={{
                left: activeTab === "overview" ? "0px" : activeTab === "analytics" ? "96px" : "192px",
                width: "96px",
              }}
            />
          </div>
        </div>

        <div className="space-y-4">
          {activeTab === "overview" && (
            <>
              <div className="rounded-lg p-4 bg-foreground/[0.03] border border-foreground/10">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-foreground/50">{t("analytics.monthly_revenue")}</span>
                </div>
                <p className="text-2xl font-grotesk font-semibold">{formatPrice(totalRevenue, "EUR", "fr-FR")}</p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: t("analytics.products_label"), value: totalProducts.toString() },
                  { label: t("analytics.orders"), value: totalOrders.toString() },
                  { label: t("analytics.avg_order"), value: formatPrice(avgOrderValue, "EUR", "fr-FR") },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-lg p-3 bg-foreground/[0.03] border border-foreground/10">
                    <p className="text-xs mb-1 text-foreground/50">{metric.label}</p>
                    <p className="text-lg font-grotesk font-semibold">{metric.value}</p>
                  </div>
                ))}
              </div>
              {Object.keys(ordersByStatus).length > 0 && (
                <div className="rounded-lg p-4 bg-foreground/[0.03] border border-foreground/10">
                  <p className="text-sm text-foreground/50 mb-3">{t("analytics.orders_by_status")}</p>
                  <div className="space-y-2">
                    {Object.entries(ordersByStatus).map(([status, count]) => (
                      <div key={status} className="flex items-center gap-3">
                        <span className={`w-2 h-2 rounded-full ${statusColors[status]?.split(" ")[0] || "text-foreground/50"}`} />
                        <span className="text-xs capitalize text-foreground/60 w-20">{status}</span>
                        <span className="text-xs text-foreground/80 w-8 text-right">{count}</span>
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden bg-foreground/5">
                          <div className="h-full bg-foreground/30 rounded-full" style={{ width: `${(count / maxStatus) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === "analytics" && (
            <div className="space-y-3">
              {[
                { color: "bg-purple-500", label: t("analytics.total_orders"), value: totalOrders.toString() },
                { color: "bg-purple-500", label: t("analytics.products_label"), value: totalProducts.toString() },
                { color: "bg-emerald-500", label: t("analytics.delivery_rate"), value: `${deliveryRate}%` },
                { color: "bg-amber-500", label: t("analytics.avg_order"), value: `$${avgOrderValue.toFixed(2)}` },
              ].map((item, index) => (
                <div key={item.label} className={`flex items-center justify-between py-3 ${index < 3 ? "border-b border-foreground/10" : ""}`}>
                  <div className="flex items-center space-x-3">
                    <div className={`w-2 h-2 rounded-full ${item.color}`} />
                    <span className="text-sm text-foreground/70">{item.label}</span>
                  </div>
                  <span className="text-sm font-medium">{item.value}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "reports" && (
            <div className="space-y-3">
              <div className="rounded-lg p-4 bg-gradient-to-r from-purple-500/10 to-purple-500/10 border border-foreground/10">
                <h3 className="text-sm font-grotesk font-medium mb-2">{t("analytics.weekly_summary")}</h3>
                <p className="text-xs leading-relaxed text-foreground/50">
                  {t("analytics.weekly_summary_desc")}
                </p>
              </div>
              <div className="rounded-lg p-4 bg-foreground/[0.03] border border-foreground/10">
                <h3 className="text-sm font-grotesk font-medium mb-2">{t("analytics.key_insights")}</h3>
                <ul className="space-y-2">
                  {[t("analytics.insight_mobile"), t("analytics.insight_peak"), t("analytics.insight_source")].map((insight) => (
                    <li key={insight} className="flex items-start space-x-2">
                      <span className="text-xs mt-0.5 text-foreground/50">•</span>
                      <span className="text-xs text-foreground/50">{insight}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-3">
          <button onClick={() => setActiveTab("analytics")} className="flex-1 py-2.5 px-4 bg-gradient-to-r from-purple-500 to-purple-500 text-foreground rounded-lg font-medium text-sm hover:from-purple-600 hover:to-purple-600 transition-all duration-200 shadow-sm hover:shadow-md">
            {t("analytics.view_details")}
          </button>
          <button onClick={handleExport} disabled={!filteredOrders.length} className="flex-1 py-2.5 px-4 rounded-lg font-medium text-sm transition-all duration-200 border border-foreground/10 bg-foreground/5 text-foreground/70 hover:bg-foreground/10 disabled:opacity-50 disabled:cursor-not-allowed">
            {t("analytics.export")}
          </button>
        </div>
      </div>

      {selectedStore !== "all" && stores.find((s) => s.id === selectedStore) && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {stores.filter((s) => s.id === selectedStore).map((s) => {
            const so = selectPaidOrders(orders.filter((o) => o.store_id === s.id));
            const sp = products.filter((p) => p.store_id === s.id);
            return (
              <GlassCard key={s.id} className="p-4 border-purple-500/20">
                <div className="flex items-center gap-3 mb-3">
                  <Store className="w-5 h-5 text-purple-400" />
                  <div>
                    <p className="font-grotesk font-semibold">{s.name}</p>
                    <p className="text-xs text-foreground/60">{s.niche}</p>
                  </div>
                  <Badge variant={s.status === "active" ? "success" : "warning"} className="ml-auto">{s.status}</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="glass rounded-lg p-2">
                    <p className="text-foreground/60">{t("analytics.orders")}</p>
                    <p className="font-grotesk font-semibold">{so.length}</p>
                  </div>
                  <div className="glass rounded-lg p-2">
                    <p className="text-foreground/60">{t("analytics.products_label")}</p>
                    <p className="font-grotesk font-semibold">{sp.length}</p>
                  </div>
                  <div className="glass rounded-lg p-2">
                    <p className="text-foreground/60">{t("analytics.revenue")}</p>
                    <p className="font-grotesk font-semibold">{formatPrice(sumPaidOrders(so), "EUR", "fr-FR")}</p>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

