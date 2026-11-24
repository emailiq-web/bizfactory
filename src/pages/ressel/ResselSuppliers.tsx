import { useState } from "react";
import { Building2, Package, DollarSign, Star, Phone, Mail } from "lucide-react";
import { useResselSuppliers } from "../../lib/queries";
import { KpiRow } from "../../components/ressel/KpiRow";
import { SearchFilters } from "../../components/ressel/SearchFilters";
import { StatusBadge } from "../../components/ressel/StatusBadge";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";

const filterOptions = [
  { value: "all", label: "Tous" },
  { value: "actif", label: "Actif" },
  { value: "inactif", label: "Inactif" },
];

export default function ResselSuppliers() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const { data: suppliers, isLoading } = useResselSuppliers();

  const filtered = (suppliers || []).filter((s) => {
    if (filter !== "all" && s.status !== filter) return false;
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const totalSpent = (suppliers || []).reduce((s, sup) => s + sup.totalSpent, 0);
  const avgRating = (suppliers || []).length
    ? ((suppliers || []).reduce((s, sup) => s + sup.rating, 0) / (suppliers || []).length).toFixed(1)
    : "0";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Fournisseurs</h1>
        <p className="text-foreground/60 text-sm mt-1">Gérez vos fournisseurs et suivez vos achats</p>
      </div>

      {!isLoading && (
        <KpiRow items={[
          { icon: Building2, label: "Fournisseurs actifs", value: (suppliers || []).filter((s) => s.status === "actif").length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: DollarSign, label: "Total dépensé", value: `$${totalSpent.toLocaleString()}`, color: "from-blue-400 to-indigo-500" },
          { icon: Package, label: "Commandes totales", value: (suppliers || []).reduce((s, sup) => s + sup.totalOrders, 0).toString(), color: "from-violet-400 to-purple-500" },
          { icon: Star, label: "Note moyenne", value: `${avgRating}/5`, color: "from-amber-400 to-orange-500" },
        ]} />
      )}

      <SearchFilters
        search={search} onSearchChange={setSearch}
        filter={filter} onFilterChange={setFilter}
        filterOptions={filterOptions}
        searchPlaceholder="Rechercher un fournisseur..."
      />

      <div className="grid md:grid-cols-2 gap-3">
        {filtered.map((sup, i) => (
          <div key={sup.id}
      className="stagger-fade-in"
      style={{ animationDelay: `${i * 40}ms` }}
          >
            <GlassCard className={cn("p-5", sup.status === "inactif" && "opacity-60")}>
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{sup.logo}</span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{sup.name}</h3>
                    <p className="text-[11px] text-foreground/60">{sup.contact}</p>
                  </div>
                </div>
                <StatusBadge status={sup.status} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div className="flex items-center gap-1.5 text-foreground/50"><Mail className="w-3 h-3" /> {sup.email}</div>
                <div className="flex items-center gap-1.5 text-foreground/50"><Phone className="w-3 h-3" /> {sup.phone}</div>
                <div className="flex items-center gap-1.5 text-foreground/50"><Package className="w-3 h-3" /> Délai: {sup.leadTime}</div>
                <div className="flex items-center gap-1.5 text-foreground/50"><DollarSign className="w-3 h-3" /> Min: {sup.minOrder} pcs</div>
              </div>
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-foreground/[0.06]">
                <div className="flex gap-1">{Array.from({ length: 5 }).map((_, j) => (<Star key={j} className={cn("w-3 h-3", j < Math.floor(sup.rating) ? "text-amber-400" : "text-foreground/10")} />))}</div>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-foreground/60">{sup.totalOrders} commandes</span>
                  <span className="text-emerald-400 font-medium">${sup.totalSpent.toLocaleString()}</span>
                </div>
              </div>
            </GlassCard>
          </div>
        ))}
      </div>
    </div>
  );
}
