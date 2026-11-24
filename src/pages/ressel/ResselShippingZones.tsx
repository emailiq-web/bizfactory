import { useState } from "react";
import { m } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useResselShippingZones, useCreateResselShippingZone, useDeleteResselShippingZone } from "../../lib/queries";

export default function ResselShippingZones() {
  const [zones] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", countries: "", base_price: "", price_per_kg: "", free_shipping_threshold: "", active: true });
  const { data, isLoading } = useResselShippingZones();
  const createZone = useCreateResselShippingZone();
  const deleteZone = useDeleteResselShippingZone();

  const list = data ?? zones;
  if (isLoading && list.length === 0) return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      countries: form.countries.split(",").map((c: string) => c.trim()).filter(Boolean),
      base_price: Number(form.base_price) || 0,
      price_per_kg: Number(form.price_per_kg) || 0,
      free_shipping_threshold: form.free_shipping_threshold ? Number(form.free_shipping_threshold) : null,
      active: form.active,
    };
    try {
      if (createZone.isPending) return;
      await createZone.mutateAsync(payload);
      setOpen(false);
      setForm({ name: "", countries: "", base_price: "", price_per_kg: "", free_shipping_threshold: "", active: true });
    } catch { /* silent */ }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer cette zone d'expédition ?")) return;
    try { await deleteZone.mutateAsync(id); } catch { /* silent */ }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Zones d'expédition</h2>
          <p className="text-foreground/60 text-sm mt-1">Gérez les tarifs de livraison par pays et région</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus /> Nouvelle zone</Button>
      </div>

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Créer une zone</h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Nom de la zone</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="ex: Europe de l'Ouest" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Pays (séparés par des virgules)</label>
              <input value={form.countries} onChange={(e) => setForm({ ...form, countries: e.target.value })} placeholder="FR, BE, CH, LU" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Prix de base (€)</label>
              <input type="number" value={form.base_price} onChange={(e) => setForm({ ...form, base_price: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">€ / kg</label>
              <input type="number" value={form.price_per_kg} onChange={(e) => setForm({ ...form, price_per_kg: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Seuil frais offerts (€)</label>
              <input type="number" value={form.free_shipping_threshold} onChange={(e) => setForm({ ...form, free_shipping_threshold: e.target.value })} placeholder="optionnel" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded border-foreground/20 text-emerald-500" /> Actif
              </label>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createZone.isPending}>{createZone.isPending ? "Création..." : "Créer la zone"}</Button>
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
                <th className="pb-3 pr-4">Zone</th>
                <th className="pb-3 pr-4">Pays</th>
                <th className="pb-3 text-right">Prix base</th>
                <th className="pb-3 text-right">€ / kg</th>
                <th className="pb-3 text-right">Frais offerts à</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-foreground/50">Aucune zone d'expédition configurée</td></tr>
              ) : list.map((z) => (
                <tr key={z.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground">{z.name}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs max-w-[200px] truncate">{z.countries?.join(", ") || "—"}</td>
                  <td className="py-3 text-right text-foreground">{z.base_price?.toFixed(2)} €</td>
                  <td className="py-3 text-right text-foreground">{z.price_per_kg?.toFixed(2)} €</td>
                  <td className="py-3 text-right text-foreground/60">{z.free_shipping_threshold?.toFixed(2) || "—"} €</td>
                  <td className="py-3"><Badge className={z.active ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}>{z.active ? "Actif" : "Inactif"}</Badge></td>
                  <td className="py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(z.id)} className="text-xs text-red-400"><Trash2 className="w-3 h-3 mr-1" /></Button>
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
