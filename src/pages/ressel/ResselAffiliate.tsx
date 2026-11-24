import { useState } from "react";
import { m } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useResselAffiliates, useCreateResselAffiliate, useDeleteResselAffiliate } from "../../lib/queries";

const statusStyles: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-400",
  paused: "bg-amber-500/10 text-amber-400",
  banned: "bg-red-500/10 text-red-400",
};

export default function ResselAffiliate() {
  const [affiliates] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ user_id: "", code: "", commission_rate: "", status: "active" });
  const { data, isLoading } = useResselAffiliates();
  const createAffiliate = useCreateResselAffiliate();
  const deleteAffiliate = useDeleteResselAffiliate();

  const list = data ?? affiliates;
  if (isLoading && list.length === 0) return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...(form.user_id.trim() ? { user_id: form.user_id.trim() } : {}),
      code: form.code.toUpperCase(),
      commission_rate: Number(form.commission_rate) || 0,
      status: form.status,
    };
    try {
      if (createAffiliate.isPending) return;
      await createAffiliate.mutateAsync(payload);
      setOpen(false);
      setForm({ user_id: "", code: "", commission_rate: "", status: "active" });
    } catch { /* silent */ }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer cet affilié ?")) return;
    try { await deleteAffiliate.mutateAsync(id); } catch { /* silent */ }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Programme d'Affiliation</h2>
          <p className="text-foreground/60 text-sm mt-1">Gérez vos affiliés et leurs commissions</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus /> Nouvel affilié</Button>
      </div>

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Nouvel affilié</h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">ID Utilisateur</label>
              <input value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })} placeholder="user_abc123" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Code parrainage</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PARRAIN10" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Taux commission (%)</label>
              <input type="number" value={form.commission_rate} onChange={(e) => setForm({ ...form, commission_rate: e.target.value })} placeholder="10" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Statut</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50">
                <option value="active">Actif</option>
                <option value="paused">En pause</option>
                <option value="banned">Banni</option>
              </select>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createAffiliate.isPending}>{createAffiliate.isPending ? "Création..." : "Créer l'affilié"}</Button>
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
                <th className="pb-3 pr-4">Affilié</th>
                <th className="pb-3 pr-4">Code</th>
                <th className="pb-3 pr-4">Taux</th>
                <th className="pb-3 pr-4">Parrainages</th>
                <th className="pb-3 pr-4">Commission totale</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-foreground/50">Aucun affilié enregistré</td></tr>
              ) : list.map((a) => (
                <tr key={a.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground">{a.user_id}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs font-mono">{a.code}</td>
                  <td className="py-3 pr-4 text-right text-foreground">{a.commission_rate}%</td>
                  <td className="py-3 pr-4 text-right text-foreground/60">{a.total_referrals}</td>
                  <td className="py-3 pr-4 text-right text-foreground">${a.total_commission?.toFixed(2) || "0.00"}</td>
                  <td className="py-3"><Badge className={statusStyles[a.status] || "bg-foreground/5 text-foreground/60"}>{a.status}</Badge></td>
                  <td className="py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(a.id)} className="text-xs text-red-400"><Trash2 className="w-3 h-3 mr-1" /></Button>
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
