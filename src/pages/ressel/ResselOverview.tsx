import { useState } from "react";
import { m } from "framer-motion";
import {
  TrendingUp, ShoppingCart, DollarSign, Package, Sparkles, Bell,
  AlertTriangle, Percent, Truck, Users, Target,
  PackagePlus, Send, ClipboardList, RefreshCw, AlertCircle, ArrowRight,
  FlaskConical, HelpCircle, CheckCircle2,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useNavigate } from "react-router-dom";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { computeMargin } from "../../lib/margin";
import { ResselLoadError } from "../../components/ressel/ResselLoadError";
import {
  useResselStats, useResselRecentOrders, useResselBestProducts, useResselMonthlyRevenue,
  useResselPlatformRevenue, useResselAlerts, useResselStockForecasts, useResselSalesMargin,
  useResselProductsToPublish, useResselOrdersToShip,
} from "../../lib/queries";
import RegisterPurchaseDialog from "../../components/ressel/RegisterPurchaseDialog";
import { Skeleton } from "../../components/Skeleton";

const eur = (n: number | null | undefined) =>
  n == null ? "à renseigner" : new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);

const statusStyles: Record<string, string> = {
  "livré": "bg-emerald-500/10 text-emerald-400",
  "expédié": "bg-blue-500/10 text-blue-400",
  "en attente": "bg-amber-500/10 text-amber-400",
  "remboursé": "bg-red-500/10 text-red-400",
};

const urgencyStyles: Record<string, string> = {
  critique: "bg-red-500/15 text-red-400 border-red-500/20",
  haute: "bg-orange-500/15 text-orange-400 border-orange-500/20",
  moyenne: "bg-amber-500/15 text-amber-400 border-amber-500/20",
  basse: "bg-emerald-500/10 text-emerald-400 border-emerald-500/15",
};

const alertIcons: Record<string, React.FC<{ className?: string }>> = {
  opportunité: TrendingUp,
  baisse_prix: DollarSign,
  rupture: AlertTriangle,
  info: Bell,
};

const CHART_COLORS = ["#10b981", "#6366f1", "#f59e0b", "#3b82f6"];

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[1, 2, 3, 4].map((i) => (
        <GlassCard key={i} className="p-4"><Skeleton className="h-8 w-8 rounded-xl mb-3" /><Skeleton className="h-7 w-24 mb-1" /><Skeleton className="h-3 w-20" /></GlassCard>
      ))}
    </div>
  );
}

/** État d'erreur compact, avec une action réessayer accessible au clavier. */
function CardError({ onRetry, label = "Impossible de charger ces données." }: { onRetry: () => void; label?: string }) {
  return (
    <div className="text-center py-6 space-y-2">
      <AlertCircle className="w-5 h-5 text-red-400 mx-auto" />
      <p className="text-xs text-foreground/60 px-2">{label}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded px-1"
      >
        <RefreshCw className="w-3 h-3" /> Réessayer
      </button>
    </div>
  );
}

function EmptyWork({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-6 px-3 gap-2">
      <CheckCircle2 className="w-5 h-5 text-emerald-400/70" />
      <p className="text-xs text-foreground/50 leading-relaxed">{children}</p>
    </div>
  );
}

export default function ResselOverview() {
  const navigate = useNavigate();
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const { data: stats, isLoading: statsLoading, isError: statsError, isFetching: statsFetching, refetch: reloadStats } = useResselStats();
  const { data: recentOrders, isLoading: ordersLoading } = useResselRecentOrders();
  const { data: products, isLoading: productsLoading } = useResselBestProducts();
  const { data: monthlyRevenue, isLoading: revenueLoading } = useResselMonthlyRevenue();
  const { data: platformRevenue, isLoading: platformLoading } = useResselPlatformRevenue();
  const { data: alerts } = useResselAlerts();
  const { data: stockForecasts } = useResselStockForecasts();
  const { data: salesMargin } = useResselSalesMargin();
  const toPublish = useResselProductsToPublish();
  const toShip = useResselOrdersToShip();

  const unreadAlerts = alerts?.filter((a) => !(a as any).read) ?? [];
  const criticalStock = (stockForecasts ?? []).filter(
    (s: any) => s.urgency === "critique" || s.urgency === "haute",
  );

  const marginTotals = salesMargin?.totals;
  const testCount = salesMargin ? salesMargin.rows.filter((r) => r.isTest).length : 0;

  const kpis = [
    { icon: DollarSign, label: "Chiffre d'affaires", value: eur(stats?.total_revenue), color: "from-emerald-400 to-teal-500" },
    { icon: ShoppingCart, label: "Commandes", value: String(stats?.total_orders ?? 0), color: "from-amber-400 to-orange-500" },
    { icon: Package, label: "Produits actifs", value: String(stats?.active_products ?? 0), color: "from-blue-400 to-indigo-500" },
    { icon: Bell, label: "Alertes actives", value: String(stats?.active_alerts ?? 0), color: "from-violet-400 to-purple-500" },
  ];

  const container = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };

  return (
    <m.div variants={container} initial="hidden" animate="show" className="space-y-6">
      {/* En-tête avec l'action principale du revendeur */}
      <m.div variants={itemAnim} className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Mon travail du jour</h1>
          <p className="text-foreground/60 text-sm mt-1">
            Trois choses à faire : publier, expédier, et savoir ce que vos ventes vous ont vraiment rapporté.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPurchaseOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 transition-colors shrink-0"
        >
          <PackagePlus className="w-4 h-4" /> Enregistrer un achat
        </button>
      </m.div>

      {/* ── Les trois tâches du jour ── */}
      <m.div variants={itemAnim} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Articles à publier */}
        <GlassCard className="p-5 flex flex-col">
          <div className="flex items-center justify-between mb-1 gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-500/15 flex items-center justify-center shrink-0">
                <Send className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <h2 className="font-grotesk font-semibold text-foreground text-sm">À publier</h2>
                <p className="text-[10px] text-foreground/50">Articles en stock pas encore en ligne</p>
              </div>
            </div>
            {toPublish.data && (
              <span className="text-lg font-bold text-blue-400 shrink-0">{toPublish.data.length}</span>
            )}
          </div>

          <div className="flex-1 mt-3">
            {toPublish.isLoading ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
            ) : toPublish.isError ? (
              <CardError onRetry={() => toPublish.refetch()} />
            ) : !toPublish.data?.length ? (
              <EmptyWork>Tous vos articles en stock sont publiés. Enregistrez un achat pour en ajouter un.</EmptyWork>
            ) : (
              <div className="space-y-2">
                {toPublish.data.slice(0, 4).map((p: any) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate(`/ressel/products/${p.id}`)}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{p.name || "Article sans titre"}</p>
                      <p className="text-[10px] text-foreground/50 mt-0.5">
                        Vente {eur(Number(p.sell_price) || null)} · stock {Number(p.stock) || 0}
                      </p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-foreground/30 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate("/ressel/products")}
            className="mt-3 self-start text-[11px] font-medium text-emerald-400 hover:text-emerald-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded"
          >
            Voir tout le catalogue →
          </button>
        </GlassCard>

        {/* 2. Commandes à expédier */}
        <GlassCard className="p-5 flex flex-col">
          <div className="flex items-center justify-between mb-1 gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h2 className="font-grotesk font-semibold text-foreground text-sm">À expédier</h2>
                <p className="text-[10px] text-foreground/50">Commandes payées à préparer</p>
              </div>
            </div>
            {toShip.data && (
              <span className="text-lg font-bold text-amber-400 shrink-0">{toShip.data.length}</span>
            )}
          </div>

          <div className="flex-1 mt-3">
            {toShip.isLoading ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
            ) : toShip.isError ? (
              <CardError onRetry={() => toShip.refetch()} />
            ) : !toShip.data?.length ? (
              <EmptyWork>Aucune commande à préparer. Les nouvelles commandes payées apparaîtront ici.</EmptyWork>
            ) : (
              <div className="space-y-2">
                {toShip.data.slice(0, 4).map((o: any) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => navigate("/ressel/orders")}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{o.product || "Commande"}</p>
                      <p className="text-[10px] text-foreground/50 mt-0.5 truncate">{o.customer} · {o.source}</p>
                    </div>
                    <span className="text-xs font-semibold text-foreground shrink-0">{eur(Number(o.amount) || 0)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate("/ressel/orders")}
            className="mt-3 self-start text-[11px] font-medium text-emerald-400 hover:text-emerald-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded"
          >
            Voir toutes les commandes →
          </button>
        </GlassCard>

        {/* 3. Marge réalisée */}
        <GlassCard className="p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-grotesk font-semibold text-foreground text-sm">Marge réalisée</h2>
              <p className="text-[10px] text-foreground/50">Sur vos ventes réelles payées</p>
            </div>
          </div>

          <div className="flex-1 mt-3">
            {!salesMargin ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 rounded-xl" />)}</div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => navigate("/ressel/margins?view=net")}
                  className="w-full p-3 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/15 text-left hover:bg-emerald-500/[0.1] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                >
                  <p className="text-lg font-bold text-emerald-400">
                    {marginTotals && marginTotals.ordersCount > 0 ? eur(marginTotals.net) : "—"}
                  </p>
                  <p className="text-[10px] text-foreground/50 mt-0.5">Gain net · voir le détail →</p>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/ressel/margins?view=revenue")}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                >
                  <span className="text-[11px] text-foreground/60">Ventes encaissées</span>
                  <span className="text-xs font-semibold text-foreground">{eur(marginTotals?.revenue ?? 0)}</span>
                </button>
                {(marginTotals?.missingCount ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate("/ressel/margins?view=missing")}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-amber-500/[0.06] hover:bg-amber-500/[0.1] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                  >
                    <span className="text-[11px] text-amber-300/90 flex items-center gap-1.5"><HelpCircle className="w-3 h-3" /> À renseigner</span>
                    <span className="text-xs font-semibold text-amber-300">{marginTotals?.missingCount}</span>
                  </button>
                )}
                {testCount > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate("/ressel/margins?view=test")}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                  >
                    <span className="text-[11px] text-foreground/60 flex items-center gap-1.5"><FlaskConical className="w-3 h-3" /> Simulations (test)</span>
                    <span className="text-xs font-semibold text-foreground/70">{testCount}</span>
                  </button>
                )}
              </div>
            )}
          </div>
          <p className="mt-3 text-[10px] text-foreground/40 leading-relaxed">
            Les simulations et les remboursements sont exclus du chiffre d'affaires. Cliquez sur un montant pour voir les ventes qui le composent.
          </p>
        </GlassCard>
      </m.div>

      {/* ── Chiffres d'ensemble ── */}
      {statsError ? <ResselLoadError message="Impossible de charger les indicateurs Ressel." retry={() => void reloadStats()} retrying={statsFetching} />
        : statsLoading ? <StatsSkeleton /> : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <m.div key={k.label} variants={itemAnim}>
                <GlassCard className="p-4">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center mb-3">
                    <Icon className="w-4 h-4 text-foreground" />
                  </div>
                  <p className="text-2xl font-bold text-foreground">{k.value}</p>
                  <p className="text-[11px] text-foreground/60 mt-0.5">{k.label}</p>
                </GlassCard>
              </m.div>
            );
          })}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <m.div variants={itemAnim} className="lg:col-span-2">
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-5">Revenus & bénéfices par mois</h2>
            {revenueLoading ? (
              <Skeleton className="h-64 w-full rounded-xl" />
            ) : !monthlyRevenue?.length ? (
              <div className="h-64 flex items-center justify-center text-sm text-foreground/50 text-center px-6">
                Aucune commande enregistrée pour le moment. Vos revenus apparaîtront ici après votre première vente.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyRevenue} barGap={4} barCategoryGap="20%">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis dataKey="month" stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => eur(v)} />
                    <Tooltip
                      contentStyle={{ background: "rgba(0,0,0,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", color: "#fff", fontSize: "13px" }}
                      formatter={(v: any, name: any) => [eur(Number(v)), name === "revenue" ? "Revenu" : "Bénéfice"]}
                    />
                    <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="profit" fill="#818cf8" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </GlassCard>
        </m.div>

        <m.div variants={itemAnim}>
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-5">Revenu par plateforme</h2>
            {platformLoading ? (
              <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
            ) : !platformRevenue?.length ? (
              <p className="text-sm text-foreground/50 text-center py-8">Aucune plateforme renseignée sur vos commandes.</p>
            ) : (
              <div className="space-y-3">
                {platformRevenue.map((p, idx) => {
                  const total = platformRevenue.reduce((s, x) => s + x.revenue, 0) || 1;
                  const pct = (p.revenue / total) * 100;
                  return (
                    <div key={p.name}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-foreground/80 font-medium">{p.name}</span>
                        <span className="text-foreground font-semibold">{eur(p.revenue)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-foreground/5 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                      </div>
                      <div className="flex justify-between text-[10px] text-foreground/50 mt-0.5">
                        <span>Bénéfice : {eur(p.profit)}</span>
                        <span>{pct.toFixed(0)} % du total</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </m.div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <m.div variants={itemAnim}>
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-grotesk font-semibold text-foreground">Dernières commandes</h2>
              <button onClick={() => navigate("/ressel/orders")} className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium transition-colors">Voir tout</button>
            </div>
            <div className="space-y-2">
              {ordersLoading ? (
                [1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)
              ) : !recentOrders?.length ? (
                <p className="text-sm text-foreground/50 text-center py-4">Aucune commande récente.</p>
              ) : recentOrders.map((o: any) => (
                <div key={o.id} className="flex items-center justify-between p-2.5 rounded-xl bg-foreground/[0.03]">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{o.product}</p>
                      <span className="text-[9px] text-foreground/20 font-mono">{o.id}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-foreground/60 mt-0.5">
                      <span>{o.customer}</span><span>•</span><span>{o.date}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-3 flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{eur(Number(o.amount) || 0)}</p>
                    <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded", statusStyles[o.status] || "bg-foreground/5 text-foreground/60")}>{o.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </m.div>

        <m.div variants={itemAnim}>
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-grotesk font-semibold text-foreground">Catalogue & marge</h2>
              <button onClick={() => navigate("/ressel/products")} className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium transition-colors">Voir tout</button>
            </div>
            <div className="space-y-2">
              {productsLoading ? (
                [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)
              ) : !products?.length ? (
                <p className="text-sm text-foreground/50 text-center py-4">Aucun produit dans votre catalogue.</p>
              ) : products.map((p: any) => {
                const margin = computeMargin({ revenue: Number(p.sell_price) || 0, productCost: Number(p.cost_price) || 0 });
                return (
                  <div key={p.id} className="p-2.5 rounded-xl bg-foreground/[0.03]">
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <p className="text-sm font-medium text-foreground truncate">{p.name}</p>
                      <p className="text-sm font-semibold text-emerald-400 shrink-0">{eur(Number(p.sell_price) || 0)}</p>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-foreground/60">
                      <span>Coût : {eur(Number(p.cost_price) || 0)}</span>
                      <span>Gain : {eur(margin.net)}</span>
                      <span>Stock : {Number(p.stock) || 0}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </m.div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <m.div variants={itemAnim}>
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                <h2 className="font-grotesk font-semibold text-foreground">Alertes IA</h2>
                {unreadAlerts.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-amber-500/15 text-amber-400 border border-amber-500/25">
                    {unreadAlerts.length} nouvelle{unreadAlerts.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              <button onClick={() => navigate("/ressel/alerts")} className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium">Voir tout</button>
            </div>
            {unreadAlerts.length === 0 ? (
              <p className="text-sm text-foreground/50 text-center py-4">Aucune alerte non lue.</p>
            ) : unreadAlerts.slice(0, 4).map((a: any) => {
              const AlertIcon = alertIcons[a.type] || Bell;
              return (
                <div key={a.id} className="flex items-start gap-3 p-2.5 rounded-xl bg-foreground/[0.03] mb-2">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 bg-amber-500/10 text-amber-400">
                    <AlertIcon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-foreground/80">{a.message}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] font-medium text-foreground/50">{a.product}</span>
                      <span className="text-[9px] text-foreground/20">•</span>
                      <span className="text-[9px] text-foreground/20">{a.date}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </GlassCard>
        </m.div>

        <m.div variants={itemAnim}>
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <h2 className="font-grotesk font-semibold text-foreground">Stock critique</h2>
              </div>
              <button onClick={() => navigate("/ressel/stock-forecast")} className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium">Voir tout</button>
            </div>
            {criticalStock.length === 0 ? (
              <p className="text-sm text-foreground/50 text-center py-4">Aucun stock critique.</p>
            ) : criticalStock.slice(0, 4).map((s: any) => (
              <div key={s.product} className="flex items-center justify-between p-2.5 rounded-xl bg-foreground/[0.03] mb-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground truncate">{s.product}</p>
                  <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded border", urgencyStyles[s.urgency])}>{s.urgency}</span>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <p className={cn("text-sm font-bold", s.currentStock === 0 ? "text-red-400" : "text-amber-400")}>{s.currentStock}</p>
                  <p className="text-[9px] text-foreground/50">stock</p>
                </div>
              </div>
            ))}
          </GlassCard>
        </m.div>

        <m.div variants={itemAnim}>
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-4">Actions rapides</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { icon: Sparkles, label: "Product Finder IA", desc: "Trouvez des produits", to: "/ressel/product-finder", color: "from-emerald-400 to-teal-500" },
                { icon: Percent, label: "Marge par vente", desc: "Profits réels", to: "/ressel/margins", color: "from-blue-400 to-indigo-500" },
                { icon: ClipboardList, label: "Achats fournisseurs", desc: "Suivre les commandes", to: "/ressel/purchase-orders", color: "from-violet-400 to-purple-500" },
                { icon: Target, label: "Pricing Dynamique", desc: "Optimisez vos prix", to: "/ressel/pricing", color: "from-rose-400 to-pink-500" },
                { icon: Truck, label: "Expéditions", desc: "Suivez vos colis", to: "/ressel/shipments", color: "from-cyan-400 to-teal-500" },
                { icon: Users, label: "Clients", desc: "Votre carnet", to: "/ressel/clients", color: "from-amber-400 to-orange-500" },
              ].map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.label}
                    onClick={() => navigate(a.to)}
                    className="p-3 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] border border-foreground/[0.06] text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                  >
                    <div className={cn("w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center mb-2", a.color)}>
                      <Icon className="w-4 h-4 text-foreground" />
                    </div>
                    <p className="text-xs font-medium text-foreground group-hover:text-emerald-300">{a.label}</p>
                    <p className="text-[9px] text-foreground/50 mt-0.5">{a.desc}</p>
                  </button>
                );
              })}
            </div>
          </GlassCard>
        </m.div>
      </div>

      <m.div variants={itemAnim}>
        <GlassCard className="p-5 bg-gradient-to-r from-emerald-500/[0.04] to-teal-500/[0.04] border-emerald-500/10">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-foreground" />
              </div>
              <div>
                <h3 className="font-grotesk font-semibold text-foreground">Boostez vos ventes avec l'IA</h3>
                <p className="text-sm text-foreground/50 mt-1">Trouvez les meilleurs produits à revendre et estimez vos prix en un clic.</p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button onClick={() => navigate("/ressel/product-finder")} className="px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60">Product Finder</button>
              <button onClick={() => navigate("/ressel/estimator")} className="px-4 py-2 rounded-lg bg-teal-500/10 border border-teal-500/20 text-xs font-medium text-teal-300 hover:bg-teal-500/20 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60">Estimateur</button>
            </div>
          </div>
        </GlassCard>
      </m.div>

      <RegisterPurchaseDialog open={purchaseOpen} onOpenChange={setPurchaseOpen} />
    </m.div>
  );
}
