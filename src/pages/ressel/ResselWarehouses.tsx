import { useState } from "react";
import { m } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useResselWarehouses, useCreateResselWarehouse, useDeleteResselWarehouse } from "../../lib/queries";

export default function ResselWarehouses() {
  const [warehouses] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", address: "", city: "", country: "", postal_code: "", manager_email: "", active: true });
  const { data, isLoading } = useResselWarehouses();
  const createWarehouse = useCreateResselWarehouse();
  const deleteWarehouse = useDeleteResselWarehouse();

  const list = data ?? warehouses;
  if (isLoading && list.length === 0) return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name: form.name, address: form.address, city: form.city, country: form.country, postal_code: form.postal_code, manager_email: form.manager_email, active: form.active };
    try {
      if (createWarehouse.isPending) return;
      await createWarehouse.mutateAsync(payload);
      setOpen(false);
      setForm({ name: "", address: "", city: "", country: "", postal_code: "", manager_email: "", active: true });
    } catch { /* silent */ }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer cet entrepôt ?")) return;
    try { await deleteWarehouse.mutateAsync(id); } catch { /* silent */ }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Entrepôts & Inventaire</h2>
          <p className="text-foreground/60 text-sm mt-1">Gérez vos entrepôts et le stock multi-localisation</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus /> Nouvel entrepôt</Button>
      </div>

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Nouvel entrepôt</h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Nom</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Entrepôt principal" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Adresse</label>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="123 Rue de l'Entrepôt" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Ville</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Pays</label>
              <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="France" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Code postal</label>
              <input value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Email responsable</label>
              <input type="email" value={form.manager_email} onChange={(e) => setForm({ ...form, manager_email: e.target.value })} placeholder="stock@exemple.com" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded border-foreground/20 text-emerald-500" /> Actif
              </label>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createWarehouse.isPending}>{createWarehouse.isPending ? "Création..." : "Créer l'entrepôt"}</Button>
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
                <th className="pb-3 pr-4">Entrepôt</th>
                <th className="pb-3 pr-4">Adresse</th>
                <th className="pb-3 pr-4">Ville / Pays</th>
                <th className="pb-3 text-right">Responsable</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-foreground/50">Aucun entrepôt configuré</td></tr>
              ) : list.map((w) => (
                <tr key={w.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground">{w.name}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs">{w.address}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs">{w.city}, {w.country}</td>
                  <td className="py-3 text-right text-foreground/60">{w.manager_email || "—"}</td>
                  <td className="py-3"><Badge className={w.active ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}>{w.active ? "Actif" : "Inactif"}</Badge></td>
                  <td className="py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(w.id)} className="text-xs text-red-400"><Trash2 className="w-3 h-3 mr-1" /></Button>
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
