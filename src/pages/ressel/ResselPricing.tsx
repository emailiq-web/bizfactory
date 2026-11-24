import { m } from "framer-motion";
import { TrendingUp, TrendingDown, Sparkles } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselPricingSuggestions } from "../../lib/queries";

type Suggestion = {
  id: string;
  product: string;
  image: string;
  currentPrice: number;
  suggestedPrice: number;
  minPrice: number;
  maxPrice: number;
  confidence: number;
  trend: string;
  reason: string;
  demand: string;
};

const num = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Les lignes Supabase sont en snake_case ; on les normalise ici. */
function normalize(row: any): Suggestion {
  return {
    id: String(row?.id ?? row?.product ?? ""),
    product: String(row?.product ?? "Produit"),
    image: String(row?.image ?? "📦"),
    currentPrice: num(row?.current_price ?? row?.currentPrice),
    suggestedPrice: num(row?.suggested_price ?? row?.suggestedPrice),
    minPrice: num(row?.min_price ?? row?.minPrice),
    maxPrice: num(row?.max_price ?? row?.maxPrice),
    confidence: num(row?.confidence),
    trend: String(row?.trend ?? ""),
    reason: String(row?.reason ?? "Aucune justification disponible."),
    demand: String(row?.demand ?? ""),
  };
}

export default function ResselPricing() {
  const { data: rows = [] } = useResselPricingSuggestions();
  const suggestions = (rows as any[]).map(normalize);
  const averageConfidence = suggestions.length
    ? Math.round(suggestions.reduce((sum, p) => sum + p.confidence, 0) / suggestions.length)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Pricing Dynamique IA</h1>
        <p className="text-foreground/60 text-sm mt-1">Suggestions de prix enregistrées pour vos produits</p>
      </div>

      <GlassCard className="p-4 border-amber-500/20">
        <p className="text-sm text-foreground/70">
          Ces suggestions sont conservées telles quelles. L'application automatique d'un prix
          n'est pas encore opérationnelle : aucun prix de vente n'est modifié depuis cet écran.
        </p>
      </GlassCard>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: Sparkles, label: "Produits analysés", value: suggestions.length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: TrendingUp, label: "Hausses suggérées", value: suggestions.filter((p) => p.suggestedPrice > p.currentPrice).length.toString(), color: "from-blue-400 to-indigo-500" },
          { icon: TrendingDown, label: "Baisses suggérées", value: suggestions.filter((p) => p.suggestedPrice < p.currentPrice).length.toString(), color: "from-amber-400 to-orange-500" },
          { icon: Sparkles, label: "Confiance moyenne", value: suggestions.length ? `${averageConfidence}%` : "—", color: "from-violet-400 to-purple-500" },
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

      {suggestions.length === 0 ? (
        <GlassCard className="p-6">
          <p className="text-sm text-foreground/50">Aucune suggestion de prix enregistrée.</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {suggestions.map((p, i) => {
            const isUp = p.suggestedPrice > p.currentPrice;
            return (
              <m.div key={p.id || p.product} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <GlassCard className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <span className="text-3xl">{p.image}</span>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-foreground">{p.product}</h3>
                        <p className="text-xs text-foreground/50 mt-0.5">{p.reason}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-foreground/60 line-through">{p.currentPrice.toFixed(2)} €</span>
                        <span className={cn("text-lg font-bold", isUp ? "text-emerald-400" : "text-red-400")}>{p.suggestedPrice.toFixed(2)} €</span>
                      </div>
                      <div className="flex items-center gap-2 justify-end mt-1">
                        {p.demand && <span className="text-[10px] text-foreground/60">{p.demand}</span>}
                        {p.trend && (
                          <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", isUp ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400")}>
                            {isUp ? "▲" : "▼"} {p.trend}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-4 pt-3 border-t border-foreground/[0.06] text-[11px]">
                    <span className="text-foreground/60">Min : <strong className="text-foreground/70">{p.minPrice.toFixed(2)} €</strong></span>
                    <span className="text-foreground/60">Max : <strong className="text-foreground/70">{p.maxPrice.toFixed(2)} €</strong></span>
                    <span className="text-foreground/60">Confiance : <span className="text-emerald-400 font-medium">{p.confidence}%</span></span>
                  </div>
                </GlassCard>
              </m.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
