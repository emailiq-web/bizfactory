import { useState } from "react";
import { Users, ShoppingCart, DollarSign, Star, MapPin, Mail } from "lucide-react";
import { useResselClients } from "../../lib/queries";
import { KpiRow } from "../../components/ressel/KpiRow";
import { SearchFilters } from "../../components/ressel/SearchFilters";
import { StatusBadge } from "../../components/ressel/StatusBadge";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";

const filterOptions = [
  { value: "all", label: "Tous" },
  { value: "fidèle", label: "Fidèle" },
  { value: "régulier", label: "Régulier" },
  { value: "nouveau", label: "Nouveau" },
  { value: "perdu", label: "Perdu" },
];

export default function ResselClients() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const { data: clients, isLoading } = useResselClients();

  const filtered = (clients || []).filter((c) => {
    if (filter !== "all" && c.status !== filter) return false;
    if (search && !c.name.toLowerCase().includes(search.toLowerCase()) && !c.email.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const avgSpent = (clients || []).length
    ? ((clients || []).reduce((s, c) => s + c.totalSpent, 0) / (clients || []).length).toFixed(0)
    : "0";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Clients</h1>
        <p className="text-foreground/60 text-sm mt-1">Carnet clients et historique d'achats</p>
      </div>

      {!isLoading && (
        <KpiRow items={[
          { icon: Users, label: "Total clients", value: (clients || []).length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: ShoppingCart, label: "Commandes totales", value: (clients || []).reduce((s, c) => s + c.totalOrders, 0).toString(), color: "from-blue-400 to-indigo-500" },
          { icon: DollarSign, label: "Panier moyen", value: `$${avgSpent}`, color: "from-violet-400 to-purple-500" },
          { icon: Star, label: "Clients fidèles", value: (clients || []).filter((c) => c.status === "fidèle").length.toString(), color: "from-amber-400 to-orange-500" },
        ]} />
      )}

      <SearchFilters
        search={search} onSearchChange={setSearch}
        filter={filter} onFilterChange={setFilter}
        filterOptions={filterOptions}
        searchPlaceholder="Rechercher un client..."
      />

      <div className="grid md:grid-cols-2 gap-3">
        {filtered.map((c, i) => (
          <div key={c.id}
      className="stagger-fade-in"
      style={{ animationDelay: `${i * 40}ms` }}
          >
            <GlassCard className={cn("p-4", c.status === "perdu" && "opacity-60")}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-sm font-bold text-foreground">{c.avatar}</div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{c.name}</h3>
                    <div className="flex items-center gap-1.5 text-[11px] text-foreground/60"><Mail className="w-3 h-3" /> {c.email}</div>
                  </div>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-2 rounded-lg bg-foreground/[0.03]"><p className="text-sm font-bold text-foreground">{c.totalOrders}</p><p className="text-[10px] text-foreground/60">Commandes</p></div>
                <div className="p-2 rounded-lg bg-foreground/[0.03]"><p className="text-sm font-bold text-emerald-400">${c.totalSpent.toFixed(0)}</p><p className="text-[10px] text-foreground/60">Dépensé</p></div>
                <div className="p-2 rounded-lg bg-foreground/[0.03]"><p className="text-sm font-bold text-foreground/80">{c.favoritePlatform}</p><p className="text-[10px] text-foreground/60">Plateforme</p></div>
              </div>
              <div className="flex items-center justify-between mt-3 text-[10px] text-foreground/50">
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {c.location}</span>
                <span>Client depuis {c.joinedDate}</span>
                <span>Dernière commande: {c.lastOrder}</span>
              </div>
            </GlassCard>
          </div>
        ))}
      </div>
    </div>
  );
}
