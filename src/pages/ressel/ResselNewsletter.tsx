import { useState } from "react";
import { m } from "framer-motion";
import { AlertTriangle, Plus } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useToast } from "../../components/Toast";
import {
  useResselNewsletterCampaigns,
  useCreateResselNewsletterCampaign,
} from "../../lib/queries";

const statusStyles: Record<string, string> = {
  draft: "bg-foreground/5 text-foreground/50",
  sending: "bg-blue-500/10 text-blue-400",
  sent: "bg-emerald-500/10 text-emerald-400",
  cancelled: "bg-red-500/10 text-red-400",
};

export default function ResselNewsletter() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", subject: "", body: "" });
  const { data, isLoading, isError, error } = useResselNewsletterCampaigns();
  const createCampaign = useCreateResselNewsletterCampaign();

  const list = data ?? [];
  if (isLoading && list.length === 0) {
    return <div className="p-8 text-center"><div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" /></div>;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.subject || !form.body) {
      toast("error", "Champs requis", "Renseignez le nom, le sujet et le contenu.");
      return;
    }
    const payload = {
      name: form.name,
      subject: form.subject,
      body: form.body,
      status: "draft",
      recipient_count: 0,
      sent_count: 0,
      open_count: 0,
      click_count: 0,
    };
    try {
      await createCampaign.mutateAsync(payload);
      toast("success", "Campagne enregistrée", "Brouillon créé ; aucun email n'a été envoyé.");
      setOpen(false);
      setForm({ name: "", subject: "", body: "" });
    } catch (err: any) {
      toast("error", "Enregistrement impossible", err?.message);
    }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Emailing & Newsletter</h2>
          <p className="text-foreground/60 text-sm mt-1">Créez et enregistrez vos campagnes email</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus /> Nouvelle campagne</Button>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          L'envoi effectif n'est pas branché à un service d'email. Les campagnes créées ici restent
          des brouillons ; aucun message n'est diffusé depuis cette page.
        </p>
      </div>

      {isError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          Impossible de charger les campagnes : {error instanceof Error ? error.message : "erreur inconnue"}
        </div>
      )}

      {open && (
        <GlassCard className="p-6 mb-4">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Nouvelle campagne</h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Nom de la campagne</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Soldes d'été 2026" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-foreground/50 mb-1 block">Sujet</label>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="-30% sur tout le catalogue" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50" />
            </div>
            <div className="md:col-span-4">
              <label className="text-xs text-foreground/50 mb-1 block">Contenu</label>
              <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={3} className="w-full rounded-lg bg-foreground/5 border border-foreground/10 px-3 py-2 text-sm text-foreground focus:border-emerald-500/50" placeholder="Écrivez votre message..."></textarea>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <Button type="submit" disabled={createCampaign.isPending}>{createCampaign.isPending ? "Création..." : "Enregistrer le brouillon"}</Button>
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
                <th className="pb-3 pr-4">Campagne</th>
                <th className="pb-3 pr-4">Sujet</th>
                <th className="pb-3 pr-4">Destinataires</th>
                <th className="pb-3 pr-4">Envoyés</th>
                <th className="pb-3 pr-4">Ouverts</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-foreground/50">Aucune campagne email</td></tr>
              ) : list.map((c) => (
                <tr key={c.id} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground">{c.name}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs truncate max-w-[200px]">{c.subject}</td>
                  <td className="py-3 pr-4 text-right text-foreground/60">{c.recipient_count}</td>
                  <td className="py-3 pr-4 text-right text-foreground/60">{c.sent_count}</td>
                  <td className="py-3 pr-4 text-right text-foreground/60">{c.open_count}</td>
                  <td className="py-3"><Badge className={statusStyles[c.status] || "bg-foreground/5 text-foreground/60"}>{c.status}</Badge></td>
                  <td className="py-3 text-right">
                    <span className="text-xs text-foreground/50">Envoi indisponible</span>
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
