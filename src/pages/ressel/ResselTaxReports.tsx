import { m } from "framer-motion";
import { FileText, DollarSign, TrendingUp, Landmark, Percent, Download } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselTaxReports } from "../../lib/queries";

export default function ResselTaxReports() {
  const { data: reports = [] } = useResselTaxReports();
  const totalGross = reports.reduce((s, r) => s + r.grossRevenue, 0);
  const totalNetAfterTax = reports.reduce((s, r) => s + r.netAfterTax, 0);
  const totalTva = reports.reduce((s, r) => s + r.estimatedTva, 0);

  const handleExport = () => {
    const header = "periode,ca_brut,commissions,frais_envoi,cout_produits,profit_net,tva,charges_sociales,impot_revenu";
    const rows = reports.map((r) => [
      r.period, r.grossRevenue, r.commissionFees, r.shippingCosts,
      r.productCosts, r.netProfit, r.estimatedTva,
      r.estimatedSocialCharges, r.estimatedIncomeTax,
    ].join(","));
    const blob = new Blob(["\uFEFF" + [header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bizfactory-rapports-fiscaux.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Rapports Fiscaux</h1>
        <p className="text-foreground/60 text-sm mt-1">Estimation TVA, charges et bénéfice net pour votre activité</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: DollarSign, label: "CA brut total", value: `$${totalGross.toLocaleString()}`, color: "from-emerald-400 to-teal-500" },
          { icon: TrendingUp, label: "Net après impôts", value: `$${totalNetAfterTax.toLocaleString()}`, color: "from-blue-400 to-indigo-500" },
          { icon: Landmark, label: "TVA estimée", value: `$${totalTva.toLocaleString()}`, color: "from-amber-400 to-orange-500" },
          { icon: Percent, label: "Charge fiscale", value: `${((1 - totalNetAfterTax / totalGross) * 100).toFixed(0)}%`, color: "from-violet-400 to-purple-500" },
        ].map((s, i) => (
          <m.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <GlassCard className="p-4">
              <div className={cn("w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center mb-3", s.color)}>
                <s.icon className="w-4 h-4 text-foreground" />
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-[11px] text-foreground/60 mt-0.5">{s.label}</p>
            </GlassCard>
          </m.div>
        ))}
      </div>

      <div className="space-y-3">
        {reports.map((r, i) => {
          const taxRate = ((r.estimatedTva + r.estimatedSocialCharges + r.estimatedIncomeTax) / r.grossRevenue) * 100;
          return (
            <m.div key={r.period} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
              <GlassCard className="p-5">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-grotesk font-semibold text-foreground">{r.period}</h3>
                  <span className="text-xs text-foreground/60">Taux d'imposition effectif: <strong className="text-amber-400">{taxRate.toFixed(0)}%</strong></span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                  {[
                    { label: "CA brut", value: `$${r.grossRevenue.toLocaleString()}`, color: "text-foreground" },
                    { label: "Commissions", value: `-$${r.commissionFees.toLocaleString()}`, color: "text-red-400" },
                    { label: "Frais envoi", value: `-$${r.shippingCosts.toLocaleString()}`, color: "text-red-400" },
                    { label: "Coût produits", value: `-$${r.productCosts.toLocaleString()}`, color: "text-red-400" },
                    { label: "Profit net", value: `$${r.netProfit.toLocaleString()}`, color: "text-emerald-400" },
                    { label: "TVA (20%)", value: `-$${r.estimatedTva.toLocaleString()}`, color: "text-amber-400" },
                    { label: "Charges sociales", value: `-$${r.estimatedSocialCharges.toLocaleString()}`, color: "text-amber-400" },
                    { label: "Impôt revenu", value: `-$${r.estimatedIncomeTax.toLocaleString()}`, color: "text-amber-400" },
                  ].map((item) => (
                    <div key={item.label} className="p-3 rounded-xl bg-foreground/[0.03] border border-foreground/[0.06]">
                      <p className="text-[10px] text-foreground/60 mb-0.5">{item.label}</p>
                      <p className={cn("text-sm font-bold", item.color)}>{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="h-4 rounded-full bg-foreground/5 overflow-hidden flex">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(r.netProfit / r.grossRevenue) * 100}%` }} title="Profit" />
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${(r.estimatedTva / r.grossRevenue) * 100}%` }} title="TVA" />
                  <div className="h-full bg-orange-500 rounded-full" style={{ width: `${(r.estimatedSocialCharges / r.grossRevenue) * 100}%` }} title="Charges" />
                  <div className="h-full bg-red-500 rounded-full" style={{ width: `${(r.estimatedIncomeTax / r.grossRevenue) * 100}%` }} title="Impôt" />
                </div>
                <div className="flex items-center justify-center gap-4 mt-2 text-[10px]">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Profit</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> TVA</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> Charges</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Impôt</span>
                </div>
              </GlassCard>
            </m.div>
          );
        })}
      </div>

      <GlassCard className="p-5 bg-gradient-to-r from-amber-500/[0.03] to-orange-500/[0.03] border-amber-500/10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-foreground" />
            </div>
            <div>
              <h3 className="font-grotesk font-semibold text-foreground text-sm">Déclaration fiscale</h3>
              <p className="text-xs text-foreground/50 mt-0.5">Ces chiffres sont des estimations. Consultez votre expert-comptable pour vos déclarations officielles.</p>
            </div>
          </div>
          <button type="button" onClick={handleExport} disabled={!reports.length} className="px-4 py-2 rounded-lg bg-foreground/[0.04] border border-foreground/10 text-xs text-foreground/60 hover:text-foreground/60 transition flex items-center gap-1.5 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
            <Download className="w-3 h-3" /> Export
          </button>
        </div>
      </GlassCard>
    </div>
  );
}
