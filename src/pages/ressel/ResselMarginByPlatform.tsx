import { m } from "framer-motion";
import { DollarSign, TrendingUp, Percent, PieChart } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselMargins } from "../../lib/queries";

export default function ResselMarginByPlatform() {
  const { data: margins = [] } = useResselMargins();
  const totalNetRevenue = margins.reduce((s, p) => s + p.netRevenue, 0);
  const avgNetMargin = (margins.reduce((s, p) => s + p.netMargin, 0) / margins.length).toFixed(1);
  const totalFees = margins.reduce((s, p) => s + p.commissionAmount + p.shippingCost + p.fees, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Marge par Plateforme</h1>
        <p className="text-foreground/60 text-sm mt-1">Analyse détaillée des marges après frais et commissions</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: DollarSign, label: "Revenu net total", value: `$${totalNetRevenue.toLocaleString()}`, color: "from-emerald-400 to-teal-500" },
          { icon: Percent, label: "Marge nette moy.", value: `${avgNetMargin}%`, color: "from-blue-400 to-indigo-500" },
          { icon: TrendingUp, label: "Profit net total", value: `$${margins.reduce((s, p) => s + p.grossProfit, 0).toLocaleString()}`, color: "from-violet-400 to-purple-500" },
          { icon: PieChart, label: "Frais totaux", value: `$${totalFees.toLocaleString()}`, color: "from-red-400 to-rose-500" },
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

      <div className="grid lg:grid-cols-2 gap-3">
        {margins.map((p, i) => {
          const revenueShare = (p.netRevenue / totalNetRevenue) * 100;
          return (
            <m.div key={p.platform} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
              <GlassCard className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-grotesk font-semibold text-foreground">{p.platform}</h3>
                  <span className={cn("text-sm font-bold", p.netMargin > 40 ? "text-emerald-400" : p.netMargin > 30 ? "text-amber-400" : "text-red-400")}>{p.netMargin}% net</span>
                </div>

                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground/50">Revenu brut</span>
                    <span className="text-foreground">${p.grossRevenue.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground/50">Commission ({p.commissionRate * 100}%)</span>
                    <span className="text-red-400">-${p.commissionAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground/50">Frais d'envoi</span>
                    <span className="text-red-400">-${p.shippingCost.toLocaleString()}</span>
                  </div>
                  {p.fees > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-foreground/50">Autres frais</span>
                      <span className="text-red-400">-${p.fees.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-foreground/[0.06] flex items-center justify-between text-xs font-medium">
                    <span className="text-foreground/70">Revenu net</span>
                    <span className="text-emerald-400">${p.netRevenue.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-foreground/70">Coût d'achat</span>
                    <span className="text-foreground/50">-${p.costPrice.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-foreground/80">Profit net</span>
                    <span className={cn(p.grossProfit > 0 ? "text-emerald-400" : "text-red-400")}>${p.grossProfit.toLocaleString()}</span>
                  </div>
                </div>

                <div className="h-2 rounded-full bg-foreground/5 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 rounded-full" style={{ width: `${revenueShare}%` }} />
                </div>
                <p className="text-[10px] text-foreground/50 text-center mt-1">{revenueShare.toFixed(0)}% du revenu net total</p>
              </GlassCard>
            </m.div>
          );
        })}
      </div>

      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-3">Comparatif des marges nettes</h2>
        <div className="flex items-end gap-3 h-32">
          {margins.map((p) => (
            <div key={p.platform} className="flex-1 flex flex-col items-center gap-2">
              <span className="text-[10px] font-bold" style={{ color: p.netMargin > 40 ? "#34d399" : p.netMargin > 30 ? "#fbbf24" : "#f87171" }}>{p.netMargin}%</span>
              <div className="w-full rounded-t-lg" style={{ height: `${p.netMargin}%`, background: `linear-gradient(180deg, ${p.netMargin > 40 ? "#10b981" : p.netMargin > 30 ? "#f59e0b" : "#ef4444"}, transparent)` }} />
              <span className="text-[10px] text-foreground/60">{p.platform}</span>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
