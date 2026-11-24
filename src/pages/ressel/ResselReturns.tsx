import { useState } from "react";
import { m } from "framer-motion";
import { Search, RotateCcw, DollarSign, Clock, AlertTriangle } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselReturns } from "../../lib/queries";

const statusStyles: Record<string, string> = {
  "en attente": "bg-amber-500/10 text-amber-400 border-amber-500/20",
  "approuvé": "bg-blue-500/10 text-blue-400 border-blue-500/20",
  "remboursé": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  "refusé": "bg-red-500/10 text-red-400 border-red-500/20",
};

export default function ResselReturns() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const { data: returns = [] } = useResselReturns();

  const filtered = returns.filter((r) => {
    if (filter !== "all" && r.status !== filter) return false;
    if (search && !r.product.toLowerCase().includes(search.toLowerCase()) && !r.customer.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const totalRefunded = returns.filter((r) => r.status === "remboursé").reduce((s, r) => s + r.amount, 0);
  const pendingAmount = returns.filter((r) => r.status === "en attente" || r.status === "approuvé").reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Retours & Remboursements</h1>
        <p className="text-foreground/60 text-sm mt-1">Gérez les retours produits et les remboursements</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: RotateCcw, label: "Retours total", value: returns.length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: DollarSign, label: "Remboursé", value: `$${totalRefunded.toFixed(2)}`, color: "from-blue-400 to-indigo-500" },
          { icon: Clock, label: "En attente", value: `$${pendingAmount.toFixed(2)}`, color: "from-amber-400 to-orange-500" },
          { icon: AlertTriangle, label: "Taux retour", value: `${((returns.length / 12) * 100).toFixed(1)}%`, color: "from-violet-400 to-purple-500" },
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
          {["all", "en attente", "approuvé", "remboursé", "refusé"].map((s) => (
            <button key={s} onClick={() => setFilter(s)} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium transition", filter === s ? "bg-emerald-500/15 text-emerald-300" : "text-foreground/60 hover:text-foreground/60")}>{s === "all" ? "Tous" : s.charAt(0).toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
      </div>

      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
                <th className="text-left px-4 py-3 font-medium">Produit</th>
                <th className="text-left px-4 py-3 font-medium">Client</th>
                <th className="text-left px-4 py-3 font-medium">Raison</th>
                <th className="text-right px-4 py-3 font-medium">Montant</th>
                <th className="text-center px-4 py-3 font-medium">Statut</th>
                <th className="text-left px-4 py-3 font-medium">Notes</th>
                <th className="text-right px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <m.tr key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="border-b border-foreground/[0.04] hover:bg-foreground/[0.02] transition-colors">
                  <td className="px-4 py-3"><span className="text-foreground font-medium">{r.product}</span></td>
                  <td className="px-4 py-3 text-foreground/60">{r.customer}</td>
                  <td className="px-4 py-3"><span className="text-[11px] text-foreground/60">{r.reason}</span></td>
                  <td className="px-4 py-3 text-right text-foreground font-medium">${r.amount.toFixed(2)}</td>
                  <td className="px-4 py-3 text-center"><span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border", statusStyles[r.status])}>{r.status}</span></td>
                  <td className="px-4 py-3 text-[11px] text-foreground/60 max-w-[200px] truncate">{r.notes}</td>
                  <td className="px-4 py-3 text-right text-foreground/60 text-xs">{r.dateRequested}</td>
                </m.tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
