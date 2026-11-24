import { m } from "framer-motion";
import { Package, AlertTriangle, TrendingUp, Truck, ShoppingCart, ArrowUp } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselStockForecasts } from "../../lib/queries";

const urgencyColors: Record<string, string> = {
  critique: "bg-red-500/10 text-red-400 border-red-500/20",
  haute: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  moyenne: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  basse: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
};

const urgencyBarColors: Record<string, string> = {
  critique: "from-red-500 to-rose-500",
  haute: "from-amber-400 to-orange-500",
  moyenne: "from-blue-400 to-indigo-500",
  basse: "from-emerald-400 to-teal-500",
};

export default function ResselStockForecast() {
  const { data: forecasts = [] } = useResselStockForecasts();
  const criticalCount = forecasts.filter((s) => s.urgency === "critique").length;
  const totalSuggested = forecasts.reduce((s, f) => s + f.suggestedOrder, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Prévisions de Stock</h1>
        <p className="text-foreground/60 text-sm mt-1">Anticipez les ruptures et optimisez vos réapprovisionnements</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: Package, label: "Produits suivis", value: forecasts.length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: AlertTriangle, label: "Ruptures imminentes", value: criticalCount.toString(), color: "from-red-400 to-rose-500" },
          { icon: TrendingUp, label: "Ventes mensuelles", value: forecasts.reduce((s, f) => s + f.monthlySales, 0).toString(), color: "from-blue-400 to-indigo-500" },
          { icon: ShoppingCart, label: "À commander", value: totalSuggested.toString(), color: "from-amber-400 to-orange-500" },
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
        {forecasts.map((f, i) => {
          const stockPercent = f.currentStock > 0 ? Math.min((f.currentStock / f.optimalStock) * 100, 100) : 0;
          return (
            <m.div key={f.product} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <GlassCard className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <span className="text-3xl">{f.image}</span>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-semibold text-foreground">{f.product}</h3>
                      <p className="text-[11px] text-foreground/60">Fournisseur: {f.supplier} • Délai: {f.leadTimeDays} jours</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border", urgencyColors[f.urgency])}>{f.urgency}</span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-4 mt-4">
                  <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                    <p className="text-lg font-bold" style={{ color: f.currentStock === 0 ? "#ef4444" : f.currentStock < 10 ? "#f59e0b" : "#a3e635" }}>{f.currentStock}</p>
                    <p className="text-[10px] text-foreground/60">Stock actuel</p>
                  </div>
                  <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                    <p className="text-lg font-bold text-foreground">{f.reorderPoint}</p>
                    <p className="text-[10px] text-foreground/60">Seuil d'alerte</p>
                  </div>
                  <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                    <p className="text-lg font-bold text-foreground">{f.optimalStock}</p>
                    <p className="text-[10px] text-foreground/60">Stock optimal</p>
                  </div>
                  <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                    <p className="text-lg font-bold text-foreground/80">{f.monthlySales}/mois</p>
                    <p className="text-[10px] text-foreground/60">Ventes moyennes</p>
                  </div>
                  <div className="p-3 rounded-xl bg-foreground/[0.03] text-center">
                    <p className={cn("text-lg font-bold", f.daysUntilStockout !== null ? "text-red-400" : "text-foreground/60")}>{f.daysUntilStockout !== null ? `${f.daysUntilStockout}j` : "N/A"}</p>
                    <p className="text-[10px] text-foreground/60">Stock épuisé dans</p>
                  </div>
                </div>

                <div className="mt-3 h-2 rounded-full bg-foreground/5 overflow-hidden">
                  <div className={cn("h-full rounded-full bg-gradient-to-r transition-all", urgencyBarColors[f.urgency])} style={{ width: `${stockPercent}%` }} />
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-foreground/[0.06]">
                  <span className="text-xs text-foreground/60">Dernier réappro: {f.lastRestock}</span>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                    <Truck className="w-3 h-3" /> Commander {f.suggestedOrder} unités <ArrowUp className="w-3 h-3" />
                  </div>
                </div>
              </GlassCard>
            </m.div>
          );
        })}
      </div>
    </div>
  );
}
