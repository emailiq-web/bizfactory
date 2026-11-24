import { useState } from "react";
import { m } from "framer-motion";
import { Search, Star, TrendingUp, BarChart3, Eye } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselCompetitors } from "../../lib/queries";

export default function ResselCompetitors() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const { data: competitors = [] } = useResselCompetitors();

  const platforms = [...new Set(competitors.map((c) => c.platform))];

  const filtered = competitors.filter((c) => {
    if (filter !== "all" && c.platform !== filter) return false;
    if (search && !c.product.toLowerCase().includes(search.toLowerCase()) && !c.competitorName.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Analyse Concurrents</h1>
        <p className="text-foreground/60 text-sm mt-1">Surveillez les prix et performances de vos concurrents</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: Eye, label: "Concurrents suivis", value: [...new Set(competitors.map((c) => c.competitorName))].length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: BarChart3, label: "Produits analysés", value: [...new Set(competitors.map((c) => c.product))].length.toString(), color: "from-blue-400 to-indigo-500" },
          { icon: TrendingUp, label: "Prix moyen concurrents", value: `$${(competitors.reduce((s, c) => s + c.price, 0) / competitors.length).toFixed(2)}`, color: "from-violet-400 to-purple-500" },
          { icon: Star, label: "Note moyenne", value: `${(competitors.reduce((s, c) => s + c.rating, 0) / competitors.length).toFixed(1)}/5`, color: "from-amber-400 to-orange-500" },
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

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher..." className="w-full bg-foreground/[0.04] border border-foreground/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-foreground placeholder:text-foreground/25 focus:outline-none focus:border-emerald-500/50 transition" />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-foreground/[0.04] border border-foreground/10">
          <button onClick={() => setFilter("all")} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition", filter === "all" ? "bg-emerald-500/15 text-emerald-300" : "text-foreground/60 hover:text-foreground/60")}>Toutes</button>
          {platforms.map((p) => (
            <button key={p} onClick={() => setFilter(p)} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition", filter === p ? "bg-emerald-500/15 text-emerald-300" : "text-foreground/60 hover:text-foreground/60")}>{p}</button>
          ))}
        </div>
      </div>

      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
                <th className="text-left px-4 py-3 font-medium">Produit</th>
                <th className="text-left px-4 py-3 font-medium">Concurrent</th>
                <th className="text-left px-4 py-3 font-medium">Plateforme</th>
                <th className="text-right px-4 py-3 font-medium">Prix</th>
                <th className="text-right px-4 py-3 font-medium">Frais envoi</th>
                <th className="text-center px-4 py-3 font-medium">Note</th>
                <th className="text-center px-4 py-3 font-medium">Avis</th>
                <th className="text-center px-4 py-3 font-medium">Rang</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, i) => (
                <m.tr key={`${c.competitorName}-${c.product}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="border-b border-foreground/[0.04] hover:bg-foreground/[0.02] transition-colors">
                  <td className="px-4 py-3"><span className="text-foreground font-medium">{c.product}</span></td>
                  <td className="px-4 py-3 text-foreground/60">{c.competitorName}</td>
                  <td className="px-4 py-3"><span className="text-[10px] px-2 py-0.5 rounded bg-foreground/[0.04] text-foreground/60 border border-foreground/10">{c.platform}</span></td>
                  <td className="px-4 py-3 text-right text-foreground font-medium">${c.price.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right text-foreground/50">${c.shipping.toFixed(2)}</td>
                  <td className="px-4 py-3 text-center"><span className="flex items-center justify-center gap-0.5 text-amber-400 text-xs"><Star className="w-3 h-3" /> {c.rating}</span></td>
                  <td className="px-4 py-3 text-center text-foreground/50 text-xs">{c.reviews}</td>
                  <td className="px-4 py-3 text-center"><span className="text-xs px-2 py-0.5 rounded bg-foreground/[0.04] text-foreground/60">{c.sellerRank}</span></td>
                </m.tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
