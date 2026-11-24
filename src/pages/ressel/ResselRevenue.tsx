import { m } from "framer-motion";
import { TrendingUp, DollarSign, BarChart3, PieChart } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { formatPrice } from "../../lib/utils";
import { useResselMonthlyRevenue, useResselSalesMargin } from "../../lib/queries";
import { KpiRow } from "../../components/ressel/KpiRow";

const euro = (value: number) => formatPrice(value, "EUR", "fr-FR");

export default function ResselRevenue() {
  const { data: monthlyRevenue } = useResselMonthlyRevenue();
  const { data: salesMargin } = useResselSalesMargin();

  const totalRevenue = (monthlyRevenue || []).reduce((s, m) => s + m.revenue, 0);
  const totalProfit = (monthlyRevenue || []).reduce((s, m) => s + m.profit, 0);
  const totalOrders = (monthlyRevenue || []).reduce((s, m) => s + m.orders, 0);
  const avgMargin = totalRevenue ? ((totalProfit / totalRevenue) * 100).toFixed(1) : "0";
  const maxRevenue = Math.max(...(monthlyRevenue || []).map(m => m.revenue), 1);

  const totals = salesMargin?.totals;
  const saleRows = salesMargin?.rows || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Revenus & Profits</h1>
        <p className="text-foreground/60 text-sm mt-1">Analysez vos performances financières</p>
      </div>

      <KpiRow items={[
        { icon: DollarSign, label: "Revenu total (5 mois)", value: euro(totalRevenue), color: "from-emerald-400 to-teal-500" },
        { icon: TrendingUp, label: "Profit total", value: euro(totalProfit), color: "from-blue-400 to-indigo-500" },
        { icon: BarChart3, label: "Marge moyenne", value: `${avgMargin}%`, color: "from-violet-400 to-purple-500" },
        { icon: PieChart, label: "Commandes totales", value: totalOrders.toString(), color: "from-amber-400 to-orange-500" },
      ]} />

      <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-5">Évolution mensuelle</h2>
          <div className="space-y-3">
            {(monthlyRevenue || []).map((m) => (
              <div key={m.month}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-foreground/60 font-medium">{m.month}</span>
                  <div className="flex items-center gap-4">
                    <span className="text-foreground/60">{euro(m.revenue)}</span>
                    <span className="text-emerald-400 font-medium">{euro(m.profit)}</span>
                    <span className="text-foreground/60">{m.orders} cmd</span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-foreground/5 overflow-hidden flex">
                  <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 rounded-full transition-all" style={{ width: `${(m.revenue / maxRevenue) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </m.div>

      <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground">Marge par vente (données réelles)</h2>
          <p className="text-foreground/50 text-[11px] mt-1 mb-5">
            Commandes payées issues de vos ventes · frais de paiement estimés (1,5 % + 0,25 €) · frais de port non disponibles
          </p>

          {!totals || totals.ordersCount === 0 ? (
            <div className="py-12 text-center rounded-xl border border-dashed border-foreground/10 bg-foreground/[0.02]">
              <BarChart3 className="w-8 h-8 mx-auto mb-3 text-foreground/25" />
              <p className="text-sm font-medium text-foreground/80">Aucune vente payée pour le moment</p>
              <p className="text-xs text-foreground/50 mt-1">
                Les marges réelles apparaîtront ici dès qu'une commande sera réglée.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                {[
                  { label: "Encaissé", value: euro(totals.revenue), accent: "text-foreground" },
                  { label: "Gain net", value: euro(totals.net), accent: "text-emerald-400" },
                  { label: "Commandes payées", value: String(totals.ordersCount), accent: "text-foreground" },
                  { label: "Coûts manquants", value: String(totals.missingCount), accent: "text-amber-400" },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-3 rounded-xl bg-foreground/[0.03] border border-foreground/5">
                    <p className="text-[10px] uppercase tracking-wide text-foreground/50">{kpi.label}</p>
                    <p className={`font-grotesk text-lg font-semibold mt-1 ${kpi.accent}`}>{kpi.value}</p>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[720px]">
                  <thead>
                    <tr className="border-b border-foreground/10 text-foreground/50 text-[10px] uppercase tracking-wide">
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Article(s)</th>
                      <th className="py-2 pr-3 font-medium text-right">Encaissé</th>
                      <th className="py-2 pr-3 font-medium text-right">Coût</th>
                      <th className="py-2 pr-3 font-medium text-right">Frais estimés</th>
                      <th className="py-2 font-medium text-right">Gain net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saleRows.map((row) => (
                      <tr key={row.id} className="border-b border-foreground/5 last:border-0">
                        <td className="py-2.5 pr-3 text-foreground/60 whitespace-nowrap">
                          {row.createdAt ? new Date(row.createdAt).toLocaleDateString("fr-FR") : "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-foreground/80">
                          <span>{row.itemsLabel}</span>
                          {row.isTest && (
                            <span className="ml-2 inline-flex items-center rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-300">
                              Commande de test
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-foreground whitespace-nowrap">{euro(row.revenue)}</td>
                        <td className="py-2.5 pr-3 text-right text-foreground/70 whitespace-nowrap">
                          {row.productCost == null ? "—" : euro(row.productCost)}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-foreground/60 whitespace-nowrap">
                          {euro(row.fees)}
                          <span className="block text-[9px] text-foreground/40">estimés</span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          {row.net == null ? (
                            <span className="text-amber-400 text-[11px]">coût manquant</span>
                          ) : (
                            <span className="font-medium text-emerald-400">{euro(row.net)}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </GlassCard>
      </m.div>

      <GlassCard className="p-5 bg-gradient-to-r from-emerald-500/[0.03] to-blue-500/[0.03] border-emerald-500/10">
        <h3 className="font-grotesk font-semibold text-foreground mb-3">Conseils pour maximiser vos profits</h3>
        <div className="grid md:grid-cols-3 gap-4 text-sm">
          {[
            { title: "Optimisez vos prix", desc: "Utilisez l'estimateur photo IA pour trouver le prix idéal" },
            { title: "Produits tendance", desc: "Le Product Finder IA détecte les produits qui montent" },
            { title: "Multipliez les plateformes", desc: "Vendez sur Amazon, eBay, Vinted et Leboncoin" },
          ].map((t) => (
            <div key={t.title} className="p-3 rounded-xl bg-foreground/[0.03] border border-foreground/5">
              <p className="text-foreground font-medium text-xs mb-1">{t.title}</p>
              <p className="text-foreground/60 text-[11px]">{t.desc}</p>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
