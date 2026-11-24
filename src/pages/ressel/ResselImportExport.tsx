import { useCallback } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselOrders, useResselProducts } from "../../lib/queries";
import { ResselCsvImport } from "./ResselCsvImport";

export default function ResselImportExport() {
  const { data: orders = [] } = useResselOrders();
  const { data: products = [] } = useResselProducts();

  const downloadCSV = useCallback((rows: string[][], filename: string) => {
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${filename}.csv`; a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleExport = (type: "orders" | "products" | "clients" | "report" | "tax") => {
    if (type === "orders") {
      downloadCSV([
        ["ID", "Client", "Total", "Statut", "Date"],
        ...orders.map((o) => [o.id, o.customer, String(o.amount), o.status, o.date]),
      ], "commandes");
    } else if (type === "products") {
      downloadCSV([
        ["ID", "Nom", "Prix", "Stock", "Statut"],
        ...products.map((p) => [p.id, p.name, String(p.sellPrice), String(p.stock), p.status]),
      ], "produits");
    } else {
      const seen = new Set<string>();
      const uniqueClients = orders.filter((o) => { if (seen.has(o.email)) return false; seen.add(o.email); return true; });
      downloadCSV([
        ["Email", "Nom"],
        ...uniqueClients.map((o) => [o.email, o.customer]),
      ], "clients");
    }
  };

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

        {/* Export — conservé à l'identique */}
        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-2">Export CSV / PDF</h2>
          <p className="text-sm text-foreground/50 mb-4">Exportez vos données pour analyse ou comptabilité</p>

          <div className="space-y-2">
            {[
              { icon: FileSpreadsheet, label: "Commandes", desc: `${orders.length} commandes`, format: "CSV", color: "from-emerald-400 to-teal-500", key: "orders" as const },
              { icon: FileSpreadsheet, label: "Produits", desc: `${products.length} produits`, format: "CSV", color: "from-blue-400 to-indigo-500", key: "products" as const },
              { icon: FileSpreadsheet, label: "Clients", desc: `${new Set(orders.map((o) => o.email)).size} clients`, format: "CSV", color: "from-violet-400 to-purple-500", key: "clients" as const },
              { icon: FileText, label: "Rapport d'activité", desc: "Récapitulatif complet", format: "PDF", color: "from-amber-400 to-orange-500", key: "report" as const },
              { icon: FileText, label: "Rapport fiscal", desc: "TVA, charges, bénéfice", format: "PDF", color: "from-red-400 to-rose-500", key: "tax" as const },
            ].map((e) => (
              <div key={e.label} onClick={() => ["orders", "products", "clients"].includes(e.key) && handleExport(e.key)} className="flex items-center justify-between p-3 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] transition-colors cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className={cn("w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center", e.color)}>
                    <e.icon className="w-4 h-4 text-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{e.label}</p>
                    <p className="text-[11px] text-foreground/60">{e.desc}</p>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-foreground/[0.04] text-foreground/60">{e.format}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
