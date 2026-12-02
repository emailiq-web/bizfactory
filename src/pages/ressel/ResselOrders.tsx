import { useState } from "react";
import { Package } from "lucide-react";
import { useResselOrders } from "../../lib/queries";
import { DataTable, type Column } from "../../components/ressel/DataTable";
import { SearchFilters } from "../../components/ressel/SearchFilters";
import { StatusBadge } from "../../components/ressel/StatusBadge";
import { ResselLoadError } from "../../components/ressel/ResselLoadError";
import type { ResselOrder } from "../../lib/data/ressel";

const columns: Column<ResselOrder>[] = [
  {
    key: "product",
    header: "Produit",
    render: (o) => (
      <div className="flex items-center gap-2">
        <Package className="w-3.5 h-3.5 text-foreground/50 shrink-0" />
        <span className="text-foreground font-medium">{o.product}</span>
      </div>
    ),
  },
  { key: "customer", header: "Client", render: (o) => <span className="text-foreground/60">{o.customer}</span> },
  {
    key: "platform",
    header: "Plateforme",
    render: (o) => (
      <span className="text-[10px] px-2 py-0.5 rounded bg-foreground/[0.04] text-foreground/60 border border-foreground/10">{o.platform}</span>
    ),
  },
  { key: "amount", header: "Montant", align: "right", render: (o) => <span className="text-foreground font-medium">${o.amount.toFixed(2)}</span> },
  { key: "profit", header: "Profit", align: "right", render: (o) => <span className="text-emerald-400 font-medium">+${o.profit.toFixed(2)}</span> },
  { key: "status", header: "Statut", align: "center", render: (o) => <StatusBadge status={o.status} /> },
  { key: "date", header: "Date", align: "right", render: (o) => <span className="text-foreground/60 text-xs">{o.date}</span> },
];

const filterOptions = [
  { value: "all", label: "Tous" },
  { value: "livré", label: "Livré" },
  { value: "expédié", label: "Expédié" },
  { value: "en attente", label: "En attente" },
  { value: "remboursé", label: "Remboursé" },
];

export default function ResselOrders() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const { data: allOrders, isLoading, isError, isFetching, refetch } = useResselOrders();

  const filtered = (allOrders || []).filter((o) => {
    if (filter !== "all" && o.status !== filter) return false;
    if (search && !o.product.toLowerCase().includes(search.toLowerCase()) && !o.customer.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Commandes</h1>
        <p className="text-foreground/60 text-sm mt-1">Gérez et suivez toutes vos ventes</p>
      </div>

      {isError ? (
        <ResselLoadError message="Impossible de charger les commandes." retry={() => void refetch()} retrying={isFetching} />
      ) : <>
      <SearchFilters
        search={search} onSearchChange={setSearch}
        filter={filter} onFilterChange={setFilter}
        filterOptions={filterOptions}
        searchPlaceholder="Rechercher une commande..."
      />

      <DataTable
        columns={columns}
        data={filtered}
        isLoading={isLoading}
        rowKey={(o) => o.id}
        emptyMessage="Aucune commande trouvée"
      />
      </>}
    </div>
  );
}
