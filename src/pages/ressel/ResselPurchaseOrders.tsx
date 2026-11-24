import { useState } from "react";
import { m } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useResselPurchaseOrders, useCreateResselPurchaseOrder, useUpdateResselPurchaseOrder, useDeleteResselPurchaseOrder } from "../../lib/queries";

const statusStyles: Record<string, string> = {
  draft: "bg-foreground/5 text-foreground/50",
  sent: "bg-blue-500/10 text-blue-400",
  received: "bg-emerald-500/10 text-emerald-400",
  cancelled: "bg-red-500/10 text-red-400",
};

export default function ResselPurchaseOrders() {
  const [orders] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ supplier_name: "", supplier_email: "", status: "draft", total_amount: "", currency: "EUR", notes: "" });
  const { data, isLoading } = useResselPurchaseOrders();
  const createOrder = useCreateResselPurchaseOrder();
  const updateOrder = useUpdateResselPurchaseOrder();
  const deleteOrder = useDeleteResselPurchaseOrder();

  const list = data ?? orders;
  if (isLoading && list.length === 0) return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { supplier_name: form.supplier_name, supplier_email: form.supplier_email, status: form.status, total_amount: Number(form.total_amount) || 0, currency: form.currency, notes: form.notes };
    try {
      if (createOrder.isPending) return;
      await createOrder.mutateAsync(payload);
      setOpen(false);
      setForm({ supplier_name: "", supplier_email: "", status: "draft", total_amount: "", currency: "EUR", notes: "" });
    } catch { /* silent */ }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer cette commande fournisseur ?")) return;
    try { await deleteOrder.mutateAsync(id); } catch { /* silent */ }
  };

  const handleReceive = async (id: string) => {
    try { await updateOrder.mutateAsync({ id, data: { status: "received" } }); } catch { /* silent */ }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Commandes Fournisseurs</h2>
          <p className="text-foreground/60 text-sm mt-1">Suivez vos achats auprès de vos fournisseurs</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus /> Nouvelle commande</Button>
      </div>

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Nouvelle commande fournisseur</h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Nom fournisseur</label>
              <input value={form.supplier_name} onChange={(e) => setForm({ ...form, supplier_name: e.target.value })} placeholder="Nom du fournisseur" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Email fournisseur</label>
              <input type="email" value={form.supplier_email} onChange={(e) => setForm({ ...form, supplier_email: e.target.value })} placeholder="fournisseur@exemple.com" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Montant total (€)</label>
              <input type="number" value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Devise</label>
              <input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Statut</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50">
                <option value="draft">Brouillon</option>
                <option value="sent">Envoyée</option>
                <option value="received">Reçue</option>
                <option value="cancelled">Annulée</option>
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="text-xs text-foreground/50 mb-1 block">Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full rounded-lg bg-foreground/5 border border-foreground/10 px-3 py-2 text-sm text-foreground focus:border-emerald-500/50" placeholder="Notes..."></textarea>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createOrder.isPending}>{createOrder.isPending ? "Création..." : "Créer la commande"}</Button>
              <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            </div>
          </form>
        </GlassCard>
      )}

      <GlassCard className="p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-foreground/60 border-b border-foreground/5">
                <th className="pb-3 pr-4">Référence</th>
                <th className="pb-3 pr-4">Fournisseur</th>
                <th className="pb-3 pr-4">Montant</th>
                <th className="pb-3 pr-4">Date</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-foreground/50">Aucune commande fournisseur</td></tr>
              ) : list.map((o) => (
                <tr key={o.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground text-xs font-mono">PO-{o.id.slice(-6)}</td>
                  <td className="py-3 pr-4 text-foreground/60">{o.supplier_name}</td>
                  <td className="py-3 pr-4 text-right text-foreground">{o.total_amount?.toFixed(2)} {o.currency}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs">{new Date(o.ordered_at).toLocaleDateString("fr-FR")}</td>
                  <td className="py-3"><Badge className={statusStyles[o.status] || "bg-foreground/5 text-foreground/60"}>{o.status}</Badge></td>
                  <td className="py-3 text-right flex gap-1">
                    {o.status !== "received" && (<Button size="sm" variant="outline" onClick={() => handleReceive(o.id)} className="text-xs text-emerald-400 border-emerald-500/30">Reçue</Button>)}
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(o.id)} className="text-xs text-red-400"><Trash2 className="w-3 h-3 mr-1" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </m.div>
  );
}
