import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { supabase } from "../../../../lib/supabase";
import { exportCSV } from "../../../../lib/export";
import { useAdmin } from "../AdminContext";
import { invokeEdge } from "../../../../lib/edge";

type WaitlistEntry = { id: string; email: string; created_at: string };

export default function NewsletterTab() {
  const { user, adminVerified } = useAdmin();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sendStatus, setSendStatus] = useState("");
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const count = useQuery({
    queryKey: ["admin", user?.id, "waitlist-count"],
    enabled: user?.role === "admin",
    queryFn: async () => {
      const { count, error } = await supabase.from("waitlist_entries").select("id", { count: "exact", head: true })
        .not("confirmed_at", "is", null);
      if (error) throw error;
      if (count === null) throw new Error("Inscrits indisponibles");
      return count;
    },
  });

  const download = async () => {
    setExporting(true);
    setExportError(false);
    try {
      const rows: WaitlistEntry[] = [];
      let cursor: string | undefined;
      while (true) {
        let query = supabase.from("waitlist_entries")
          .select("id, email, created_at").not("confirmed_at", "is", null).order("id").limit(500);
        if (cursor) query = query.gt("id", cursor);
        const { data, error } = await query;
        if (error) throw error;
        const batch = (data ?? []) as WaitlistEntry[];
        if (!batch.length) break;
        rows.push(...batch);
        cursor = batch.at(-1)?.id;
      }
      exportCSV("liste-attente-bizfactory", rows, ["email", "created_at"]);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  const campaigns = useQuery({
    queryKey: ["admin", user?.id, "newsletter-campaigns"],
    enabled: user?.role === "admin",
    queryFn: async () => await invokeEdge<{ campaigns: { id: string; subject: string; created_at: string }[]; confirmedCount: number }>(
      "newsletter-campaign", { action: "list" },
    ),
  });

  const sendCampaign = async (existingId?: string) => {
    if (sending) return;
    if (!existingId && (!subject.trim() || !message.trim())) {
      setSendError("Ajoutez un objet et un message.");
      return;
    }
    if (!window.confirm("Envoyer cette campagne aux abonnés qui ont confirmé leur inscription ?")) return;
    setSending(true);
    setSendError("");
    setSendStatus("Préparation de la campagne…");
    try {
      const id = existingId || (await invokeEdge<{ campaignId: string }>("newsletter-campaign", {
        action: "create", subject: subject.trim(), body: message.trim(),
      })).campaignId;
      setCampaignId(id);
      let cursor: string | null = null;
      let sent = 0;
      let failed = 0;
      let needsReview = 0;
      do {
        const batch: { sent: number; failed: number; needsReview: number; nextCursor: string | null } = await invokeEdge(
          "newsletter-campaign", { action: "send", campaignId: id, cursor },
        );
        sent += batch.sent;
        failed += batch.failed;
        needsReview = batch.needsReview;
        cursor = batch.nextCursor;
        setSendStatus(`${sent} e-mail(s) accepté(s), ${failed} échec(s).`);
      } while (cursor);
      setSendStatus(`Campagne terminée : ${sent} e-mail(s) accepté(s), ${failed} échec(s), ${needsReview} envoi(s) à vérifier manuellement.`);
      void campaigns.refetch();
    } catch (error) {
      setSendError(error instanceof Error ? error.message : "Envoi interrompu. Reprenez la campagne.");
    } finally {
      setSending(false);
    }
  };

  return (
    <GlassCard className="p-6 space-y-4">
      <h2 className="font-grotesk font-semibold">Adresses confirmées sur la liste d’attente</h2>
      {count.isError ? (
        <p role="alert">Impossible de charger le nombre d’inscrits. <button type="button" className="underline" onClick={() => void count.refetch()}>Réessayer</button></p>
      ) : count.isPending ? <p role="status">Chargement des inscrits…</p>
        : <p><strong>{count.data}</strong> inscription(s)</p>}
      <Button type="button" disabled={exporting || !count.data || count.isError} onClick={() => void download()}>
        {exporting ? "Préparation du CSV…" : "Exporter les inscriptions en CSV"}
      </Button>
      {exportError && <p role="alert">Impossible d’exporter les inscrits. Réessayez.</p>}
      <div className="border-t border-border pt-4 space-y-3">
        <h3 className="font-medium">Newsletter</h3>
        <p className="text-sm text-foreground/70">Seules les personnes ayant coché la case newsletter puis confirmé leur adresse recevront ces e-mails. Les inscriptions actuelles à la liste d’attente ne sont pas ajoutées automatiquement.</p>
        {campaigns.isError ? <p role="alert" className="text-sm text-red-300">Impossible de charger les abonnés confirmés. <button type="button" className="underline" onClick={() => void campaigns.refetch()}>Réessayer</button></p>
          : <p className="text-sm">Abonnés confirmés : {campaigns.isPending ? "chargement…" : campaigns.data?.confirmedCount ?? 0}</p>}
        {!adminVerified && <p className="text-sm text-amber-300">Vérifiez votre code TOTP dans les paramètres administrateur avant de créer une campagne.</p>}
        <label className="block text-sm">Objet
          <input value={subject} maxLength={150} onChange={(event) => setSubject(event.target.value)} className="mt-1 block w-full rounded border border-border bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">Message
          <textarea value={message} maxLength={10000} rows={7} onChange={(event) => setMessage(event.target.value)} className="mt-1 block w-full rounded border border-border bg-background px-3 py-2" />
        </label>
        <Button type="button" disabled={sending || !adminVerified || !subject.trim() || !message.trim() || !campaigns.data?.confirmedCount} onClick={() => void sendCampaign()}>
          {sending ? "Envoi en cours…" : "Créer et envoyer la campagne"}
        </Button>
        {sendStatus && <p role="status" className="text-sm">{sendStatus}</p>}
        {sendError && <p role="alert" className="text-sm text-red-300">{sendError}</p>}
        {campaignId && !sending && <Button type="button" variant="outline" onClick={() => void sendCampaign(campaignId)}>Reprendre ou réessayer cette campagne</Button>}
        {campaigns.data?.campaigns.length ? <div className="space-y-2">
          <h4 className="text-sm font-medium">Campagnes récentes</h4>
          {campaigns.data.campaigns.map((campaign) => <div key={campaign.id} className="flex items-center justify-between gap-3 text-sm">
            <span>{campaign.subject}</span>
            <Button type="button" variant="outline" disabled={sending} onClick={() => void sendCampaign(campaign.id)}>Reprendre</Button>
          </div>)}
        </div> : null}
      </div>
    </GlassCard>
  );
}
