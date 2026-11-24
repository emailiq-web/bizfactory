import { useState } from "react";
import { m } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useResselRepricingRules, useCreateResselRepricingRule, useUpdateResselRepricingRule } from "../../lib/queries";

export default function ResselRepricing() {
  const [rules] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ product_id: "", product_name: "", min_price: "", max_price: "", target_margin: "", current_price: "", active: true });
  const { data, isLoading } = useResselRepricingRules();
  const createRule = useCreateResselRepricingRule();
  const updateRule = useUpdateResselRepricingRule();

  const list = data ?? rules;
  if (isLoading && list.length === 0) return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { product_id: form.product_id, product_name: form.product_name, min_price: Number(form.min_price) || 0, max_price: Number(form.max_price) || 0, target_margin: Number(form.target_margin) || 0, current_price: Number(form.current_price) || 0, suggested_price: Number(form.current_price) || 0, active: form.active };
    try {
      if (createRule.isPending) return;
      await createRule.mutateAsync(payload);
      setOpen(false);
      setForm({ product_id: "", product_name: "", min_price: "", max_price: "", target_margin: "", current_price: "", active: true });
    } catch { /* silent */ }
  };

  const handleToggle = async (id: string, active: boolean) => {
    try { await updateRule.mutateAsync({ id, data: { active: !active } }); } catch { /* silent */ }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Repricing Automatique</h2>
          <p className="text-foreground/60 text-sm mt-1">Ajustez vos prix automatiquement selon la concurrence et vos marges cibles</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus /> Nouvelle règle</Button>
      </div>

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Nouvelle règle de repricing</h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">ID Produit</label>
              <input value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Nom produit</label>
              <input value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Prix min (€)</label>
              <input type="number" value={form.min_price} onChange={(e) => setForm({ ...form, min_price: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Prix max (€)</label>
              <input type="number" value={form.max_price} onChange={(e) => setForm({ ...form, max_price: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Marge cible (%)</label>
              <input type="number" value={form.target_margin} onChange={(e) => setForm({ ...form, target_margin: e.target.value })} placeholder="30" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Prix actuel (€)</label>
              <input type="number" value={form.current_price} onChange={(e) => setForm({ ...form, current_price: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded border-foreground/20 text-emerald-500" /> Actif
              </label>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createRule.isPending}>{createRule.isPending ? "Création..." : "Créer la règle"}</Button>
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
                <th className="pb-3 pr-4">Produit</th>
                <th className="pb-3 pr-4">Prix min</th>
                <th className="pb-3 pr-4">Prix max</th>
                <th className="pb-3 pr-4">Marge cible</th>
                <th className="pb-3 pr-4">Prix actuel</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-foreground/50">Aucune règle de repricing</td></tr>
              ) : list.map((r) => (
                <tr key={r.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground text-xs">{r.product_name}</td>
                  <td className="py-3 pr-4 text-right text-foreground">{r.min_price?.toFixed(2)} €</td>
                  <td className="py-3 pr-4 text-right text-foreground">{r.max_price?.toFixed(2)} €</td>
                  <td className="py-3 pr-4 text-right text-foreground">{r.target_margin}%</td>
                  <td className="py-3 pr-4 text-right text-foreground">{r.current_price?.toFixed(2)} €</td>
                  <td className="py-3"><Badge className={r.active ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"} onClick={() => handleToggle(r.id, r.active)}>{r.active ? "Actif" : "Inactif"}</Badge></td>
                  <td className="py-3 text-right">
                    <Button size="sm" variant="ghost" className="text-xs text-red-400"><Trash2 className="w-3 h-3 mr-1" /></Button>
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
