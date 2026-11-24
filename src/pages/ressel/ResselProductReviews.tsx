import { useState } from "react";
import { m } from "framer-motion";
import { Star } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useResselProductReviews, useCreateResselProductReview, useUpdateResselProductReview } from "../../lib/queries";

const statusStyles: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-400",
  approved: "bg-emerald-500/10 text-emerald-400",
  rejected: "bg-red-500/10 text-red-400",
};

export default function ResselProductReviews() {
  const [reviews] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ product_id: "", product_name: "", customer_name: "", customer_email: "", rating: 5, title: "", comment: "", status: "pending", verified_purchase: false });
  const { data, isLoading } = useResselProductReviews();
  const createReview = useCreateResselProductReview();
  const updateReview = useUpdateResselProductReview();

  const list = data ?? reviews;
  if (isLoading && list.length === 0) return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { product_id: form.product_id, product_name: form.product_name, customer_name: form.customer_name, customer_email: form.customer_email, rating: Number(form.rating) || 5, title: form.title, comment: form.comment, status: form.status, verified_purchase: form.verified_purchase };
    try {
      if (createReview.isPending) return;
      await createReview.mutateAsync(payload);
      setOpen(false);
      setForm({ product_id: "", product_name: "", customer_name: "", customer_email: "", rating: 5, title: "", comment: "", status: "pending", verified_purchase: false });
    } catch { /* silent */ }
  };

  const handleApprove = async (id: string) => {
    try { await updateReview.mutateAsync({ id, data: { status: "approved" } }); } catch { /* silent */ }
  };

  const handleReject = async (id: string) => {
    try { await updateReview.mutateAsync({ id, data: { status: "rejected" } }); } catch { /* silent */ }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Avis Produits</h2>
          <p className="text-foreground/60 text-sm mt-1">Modérez et répondez aux avis de vos clients</p>
        </div>
        <Button onClick={() => setOpen(true)}><Star /> Ajouter un avis</Button>
      </div>

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Nouvel avis</h3>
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
              <label className="text-xs text-foreground/50 mb-1 block">Client</label>
              <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Email</label>
              <input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Note</label>
              <select value={String(form.rating)} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50">
                {[1,2,3,4,5].map((n) => <option key={n} value={n}>{n} étoile{n > 1 ? "s" : ""}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Statut</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50">
                <option value="pending">En attente</option>
                <option value="approved">Approuvé</option>
                <option value="rejected">Rejeté</option>
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="text-xs text-foreground/50 mb-1 block">Commentaire</label>
              <textarea value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} rows={2} className="w-full rounded-lg bg-foreground/5 border border-foreground/10 px-3 py-2 text-sm text-foreground focus:border-emerald-500/50" placeholder="Commentaire du client..."></textarea>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                <input type="checkbox" checked={form.verified_purchase} onChange={(e) => setForm({ ...form, verified_purchase: e.target.checked })} className="rounded border-foreground/20 text-emerald-500" /> Achat vérifié
              </label>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createReview.isPending}>{createReview.isPending ? "Création..." : "Publier l'avis"}</Button>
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
                <th className="pb-3 pr-4">Client</th>
                <th className="pb-3 pr-4">Note</th>
                <th className="pb-3 pr-4">Avis</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-foreground/50">Aucun avis produit</td></tr>
              ) : list.map((r) => (
                <tr key={r.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground text-xs">{r.product_name}</td>
                  <td className="py-3 pr-4 text-foreground/60">{r.customer_name}</td>
                  <td className="py-3 pr-4 text-right text-foreground">{Array.from({ length: Number(r.rating) }).map(() => "★").join("")}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs truncate max-w-[200px]">{r.comment}</td>
                  <td className="py-3"><Badge className={statusStyles[r.status] || "bg-foreground/5 text-foreground/60"}>{r.status}</Badge></td>
                  <td className="py-3 text-right flex gap-1">
                    {r.status === "pending" && (<Button size="sm" variant="outline" onClick={() => handleApprove(r.id)} className="text-xs text-emerald-400 border-emerald-500/30">Approuver</Button>)}
                    {r.status !== "rejected" && (<Button size="sm" variant="outline" onClick={() => handleReject(r.id)} className="text-xs text-red-400 border-red-500/30">Rejeter</Button>)}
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
