import { useState } from "react";
import { m } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useResselCoupons, useCreateResselCoupon, useUpdateResselCoupon, useDeleteResselCoupon } from "../../lib/queries";

const typeLabel: Record<string, string> = { percentage: "Pourcentage", fixed: "Fixe" };

export default function ResselCoupons() {
  const [coupons] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: "", type: "percentage", value: "", min_amount: "", max_uses: "", expires_at: "", active: true, applies_to: "all", target_ids: "" });
  const { data, isLoading } = useResselCoupons();
  const createCoupon = useCreateResselCoupon();
  const updateCoupon = useUpdateResselCoupon();
  const deleteCoupon = useDeleteResselCoupon();

  const list = data ?? coupons;
  if (isLoading && list.length === 0) return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      code: form.code.toUpperCase(),
      type: form.type,
      value: Number(form.value) || 0,
      min_amount: form.min_amount ? Number(form.min_amount) : null,
      max_uses: Number(form.max_uses) || 0,
      expires_at: form.expires_at || null,
      active: form.active,
      applies_to: form.applies_to,
      target_ids: form.target_ids.split(",").map((s: string) => s.trim()).filter(Boolean),
    };
    try {
      if (createCoupon.isPending) return;
      await createCoupon.mutateAsync(payload);
      setOpen(false);
      setForm({ code: "", type: "percentage", value: "", min_amount: "", max_uses: "", expires_at: "", active: true, applies_to: "all", target_ids: "" });
    } catch { /* silent */ }
  };

  const handleToggle = async (id: string, active: boolean) => {
    try { await updateCoupon.mutateAsync({ id, data: { active: !active } }); } catch { /* silent */ }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer ce coupon ?")) return;
    try { await deleteCoupon.mutateAsync(id); } catch { /* silent */ }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Codes Promo</h2>
          <p className="text-foreground/60 text-sm mt-1">Créez et gérez vos codes de réduction</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus /> Nouveau coupon</Button>
      </div>

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Nouveau coupon</h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Code</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="BIENVENUE10" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50">
                <option value="percentage">Pourcentage (%)</option>
                <option value="fixed">Fixe (€)</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Valeur</label>
              <input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Max utilisations</label>
              <input type="number" value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} placeholder="0 = illimité" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Expire le</label>
              <input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">S'applique à</label>
              <select value={form.applies_to} onChange={(e) => setForm({ ...form, applies_to: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50">
                <option value="all">Tous les produits</option>
                <option value="category">Catégorie</option>
                <option value="product">Produit</option>
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="text-xs text-foreground/50 mb-1 block">Cibles (IDs séparés par des virgules)</label>
              <input value={form.target_ids} onChange={(e) => setForm({ ...form, target_ids: e.target.value })} placeholder="prod_1, prod_2" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded border-foreground/20 text-emerald-500" /> Actif
              </label>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createCoupon.isPending}>{createCoupon.isPending ? "Création..." : "Créer le coupon"}</Button>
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
                <th className="pb-3 pr-4">Code</th>
                <th className="pb-3 pr-4">Type</th>
                <th className="pb-3 pr-4">Valeur</th>
                <th className="pb-3 pr-4">Utilisations</th>
                <th className="pb-3 pr-4">Expire</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-foreground/50">Aucun coupon configuré</td></tr>
              ) : list.map((c) => (
                <tr key={c.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground text-xs font-mono">{c.code}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs">{typeLabel[c.type]}</td>
                  <td className="py-3 pr-4 text-right text-foreground">{c.type === "percentage" ? c.value + "%" : c.value + " €"}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs">{c.used_count}/{c.max_uses}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs">{c.expires_at ? new Date(c.expires_at).toLocaleDateString("fr-FR") : "—"}</td>
                  <td className="py-3"><Badge className={c.active ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"} onClick={() => handleToggle(c.id, c.active)}>{c.active ? "Actif" : "Inactif"}</Badge></td>
                  <td className="py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(c.id)} className="text-xs text-red-400"><Trash2 className="w-3 h-3 mr-1" /></Button>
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
