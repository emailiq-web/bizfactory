import { motion } from "framer-motion";
import { FileText, Download, ShoppingCart, TrendingUp, DollarSign, Package, Printer } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselOrders, useResselProducts, useResselMonthlyRevenue } from "../../lib/queries";

export default function ResselReports() {
  const { data: orders = [] } = useResselOrders();
  const { data: products = [] } = useResselProducts();
  const { data: monthlyRevenue = [] } = useResselMonthlyRevenue();

  const totalRevenue = orders.reduce((s, o) => s + o.amount, 0);
  const totalProfit = orders.reduce((s, o) => s + o.profit, 0);
  const totalOrders = orders.length;
  const totalProducts = products.length;

  const handleExport = (format: string) => {
    const a = document.createElement("a");
    a.href = "#";
    a.download = `ressel-report.${format}`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Rapports & Export</h1>
        <p className="text-foreground/60 text-sm mt-1">Exportez vos données pour la comptabilité et l'analyse</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: DollarSign, label: "Revenu total", value: `$${totalRevenue.toFixed(0)}`, color: "from-emerald-400 to-teal-500" },
          { icon: TrendingUp, label: "Profit total", value: `$${totalProfit.toFixed(0)}`, color: "from-blue-400 to-indigo-500" },
          { icon: ShoppingCart, label: "Commandes", value: totalOrders.toString(), color: "from-violet-400 to-purple-500" },
          { icon: Package, label: "Produits", value: totalProducts.toString(), color: "from-amber-400 to-orange-500" },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <GlassCard className="p-4">
              <div className={cn("w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center mb-3", s.color)}>
                <s.icon className="w-4 h-4 text-foreground" />
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-[11px] text-foreground/60 mt-0.5">{s.label}</p>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-4">Export PDF</h2>
          <p className="text-sm text-foreground/50 mb-4">Générer un rapport complet au format PDF imprimable</p>
          <div className="space-y-2 mb-5">
            {[
              { label: "Rapport d'activité complet", desc: "Commandes, revenus, produits" },
              { label: "Rapport fiscal simplifié", desc: "Chiffre d'affaires, charges, TVA estimée" },
              { label: "Fiche de stock", desc: "État des stocks et valeur totale" },
            ].map((r) => (
              <div key={r.label} className="flex items-center justify-between p-3 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] transition-colors cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-foreground">{r.label}</p>
                  <p className="text-[11px] text-foreground/60">{r.desc}</p>
                </div>
                <Printer className="w-4 h-4 text-emerald-400" />
              </div>
            ))}
          </div>
          <button onClick={() => handleExport("pdf")} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-sm font-medium flex items-center justify-center gap-2 hover:opacity-90 transition">
            <FileText className="w-4 h-4" /> Générer le PDF
          </button>
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-4">Export CSV</h2>
          <p className="text-sm text-foreground/50 mb-4">Exportez vos données pour Excel / Google Sheets</p>
          <div className="space-y-2 mb-5">
            {[
              { label: "Commandes", desc: `${totalOrders} lignes` },
              { label: "Produits", desc: `${totalProducts} lignes` },
              { label: "Revenus mensuels", desc: `${monthlyRevenue.length} lignes` },
              { label: "Clients", desc: "Export du carnet clients" },
            ].map((r) => (
              <div key={r.label} className="flex items-center justify-between p-3 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] transition-colors cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-foreground">{r.label}</p>
                  <p className="text-[11px] text-foreground/60">{r.desc}</p>
                </div>
                <Download className="w-4 h-4 text-emerald-400" />
              </div>
            ))}
          </div>
          <button onClick={() => handleExport("csv")} className="w-full py-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10 text-sm font-medium flex items-center justify-center gap-2 text-foreground/60 hover:text-foreground hover:bg-foreground/[0.06] transition">
            <Download className="w-4 h-4" /> Télécharger CSV
          </button>
        </GlassCard>
      </div>

      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-4">Aperçu du rapport d'activité</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
                <th className="text-left px-4 py-3 font-medium">Période</th>
                <th className="text-right px-4 py-3 font-medium">Revenu</th>
                <th className="text-right px-4 py-3 font-medium">Profit</th>
                <th className="text-right px-4 py-3 font-medium">Commandes</th>
                <th className="text-right px-4 py-3 font-medium">Marge</th>
              </tr>
            </thead>
            <tbody>
              {monthlyRevenue.map((m, i) => (
                <motion.tr key={m.month} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }} className="border-b border-foreground/[0.04]">
                  <td className="px-4 py-3 text-foreground font-medium">{m.month}</td>
                  <td className="px-4 py-3 text-right text-foreground">${m.revenue.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">${m.profit.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-foreground/60">{m.orders}</td>
                  <td className="px-4 py-3 text-right text-foreground/60">{((m.profit / m.revenue) * 100).toFixed(0)}%</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
