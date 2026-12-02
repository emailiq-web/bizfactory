import { FileSpreadsheet } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselOrders, useResselProducts } from "../../lib/queries";
import { ResselCsvImport } from "./ResselCsvImport";
import { ResselLoadError } from "../../components/ressel/ResselLoadError";
import { exportCSV } from "../../lib/export";

export default function ResselImportExport() {
  const orderQuery = useResselOrders();
  const productQuery = useResselProducts();
  const orders = orderQuery.data ?? [];
  const products = productQuery.data ?? [];
  const clients = [...new Map(orders.filter((order) => order.email)
    .map((order) => [order.email.trim().toLowerCase(), order])).values()];

  const exports = [
    { label: "Commandes", query: orderQuery, count: orders.length, color: "from-emerald-400 to-teal-500",
      download: () => exportCSV("commandes", orders.map((o) => ({ ID: o.id, Client: o.customer, Total: o.amount, Statut: o.status, Date: o.date })), ["ID", "Client", "Total", "Statut", "Date"]) },
    { label: "Produits", query: productQuery, count: products.length, color: "from-blue-400 to-indigo-500",
      download: () => exportCSV("produits", products.map((p) => ({ ID: p.id, Nom: p.name, Prix: p.sell_price, Stock: p.stock, Statut: p.status })), ["ID", "Nom", "Prix", "Stock", "Statut"]) },
    { label: "Clients", query: orderQuery, count: clients.length, color: "from-violet-400 to-purple-500",
      download: () => exportCSV("clients", clients.map((o) => ({ Email: o.email, Nom: o.customer })), ["Email", "Nom"]) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Import / Export</h1>
        <p className="text-foreground/60 text-sm mt-1">Importez et exportez vos données en masse au format CSV</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Import — lecture réelle du fichier, mapping, aperçu et insertion */}
        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-2">Import CSV</h2>
          <p className="text-sm text-foreground/50 mb-4">
            Importez des produits dans le catalogue : le fichier est analysé, les colonnes sont associées, puis seules les lignes valides sont enregistrées.
          </p>
          <ResselCsvImport />
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-2">Export CSV</h2>
          <p className="text-sm text-foreground/50 mb-4">Exportez vos données pour analyse ou comptabilité</p>

          <div className="space-y-2">
            {orderQuery.isError && <ResselLoadError message="Impossible de charger les commandes et clients." retry={() => void orderQuery.refetch()} retrying={orderQuery.isFetching} />}
            {productQuery.isError && <ResselLoadError message="Impossible de charger les produits." retry={() => void productQuery.refetch()} retrying={productQuery.isFetching} />}
            {exports.map((e) => (
              <button type="button" key={e.label} disabled={e.query.isError || e.query.isPending || !e.count} onClick={e.download} className="w-full text-left flex items-center justify-between p-3 rounded-xl bg-foreground/[0.03] enabled:hover:bg-foreground/[0.06] disabled:opacity-60 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={cn("w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center", e.color)}>
                    <FileSpreadsheet className="w-4 h-4 text-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{e.label}</p>
                    <p className="text-[11px] text-foreground/60">{e.query.isError ? "Indisponible" : e.query.isPending ? "Chargement…" : `${e.count} lignes`}</p>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-foreground/[0.04] text-foreground/60">CSV</span>
              </button>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
