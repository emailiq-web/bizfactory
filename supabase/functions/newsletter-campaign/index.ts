import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createServiceClient, errorResponse, handleOptions, HttpError, isAdminProfile, jsonResponse, requireMethod, requireUser } from "../_shared/security.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATCH_SIZE = 10;

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  try {
    requireMethod(req);
    const user = await requireUser(req);
    if (!(await isAdminProfile(user.supabase, user.userId))) throw new HttpError(403, "forbidden", "Accès administrateur requis");
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new HttpError(400, "invalid_request", "Demande invalide");
    const service = createServiceClient();
    if (body.action === "list") {
      const { data, error } = await service.from("newsletter_campaigns")
        .select("id, subject, created_at").eq("created_by", user.userId)
        .order("created_at", { ascending: false }).limit(20);
      if (error) throw new HttpError(503, "database_error", "Campagnes indisponibles");
      const { count, error: countError } = await service.from("newsletter_subscribers")
        .select("email", { count: "exact", head: true }).eq("status", "confirmed");
      if (countError || count === null) throw new HttpError(503, "database_error", "Abonnés indisponibles");
      return jsonResponse({ campaigns: data || [], confirmedCount: count });
    }
    if (body.action === "create") {
      const subject = typeof body.subject === "string" ? body.subject.trim() : "";
      const content = typeof body.body === "string" ? body.body.trim() : "";
      if (!subject || subject.length > 150 || /[\r\n]/.test(subject) || !content || content.length > 10000) {
        throw new HttpError(400, "invalid_content", "Objet ou message invalide");
      }
      // Creation of a bulk campaign consumes a real recent TOTP proof.
      const { error: proofError } = await user.supabase.rpc("consume_admin_proof");
      if (proofError) throw new HttpError(403, "totp_required", "Vérification TOTP administrateur requise");
      const { data: campaignId, error } = await service.rpc("create_newsletter_campaign", {
        p_subject: subject, p_body: content, p_created_by: user.userId,
      });
      if (error || typeof campaignId !== "string") throw new HttpError(503, "database_error", "Campagne indisponible");
      return jsonResponse({ campaignId });
    }
    if (body.action !== "send" || typeof body.campaignId !== "string" || !UUID.test(body.campaignId)) {
      throw new HttpError(400, "invalid_request", "Campagne invalide");
    }
    const cursor = typeof body.cursor === "string" && body.cursor.length <= 254 ? body.cursor : "";
    const { data: campaign, error: campaignError } = await service.from("newsletter_campaigns")
      .select("id, subject, body, created_by").eq("id", body.campaignId).maybeSingle();
    if (campaignError || !campaign || campaign.created_by !== user.userId) {
      throw new HttpError(404, "not_found", "Campagne introuvable");
    }
    let query = service.from("newsletter_deliveries")
      .select("email").eq("campaign_id", campaign.id)
      .in("status", ["queued", "failed", "sending"])
      .order("email").limit(BATCH_SIZE);
    if (cursor) query = query.gt("email", cursor);
    const { data: deliveries, error: deliveriesError } = await query;
    if (deliveriesError) throw new HttpError(503, "database_error", "Destinataires indisponibles");
    const key = Deno.env.get("RESEND_API_KEY")?.trim();
    const from = Deno.env.get("FROM_EMAIL")?.trim();
    if (!key || !from) throw new HttpError(503, "email_unavailable", "Envoi indisponible");
    let sent = 0;
    let failed = 0;
    for (const delivery of deliveries || []) {
      const { data: current, error: currentError } = await service.from("newsletter_subscribers")
        .select("status, unsubscribe_token").eq("email", delivery.email).maybeSingle();
      if (currentError) throw new HttpError(503, "database_error", "Destinataires indisponibles");
      if (current?.status !== "confirmed") {
        const { error: skipError } = await service.from("newsletter_deliveries")
          .update({ status: "skipped" }).eq("campaign_id", campaign.id).eq("email", delivery.email)
          .in("status", ["queued", "failed", "sending"]);
        if (skipError) throw new HttpError(503, "database_error", "Suivi des envois indisponible");
        continue;
      }
      const { data: claimed, error: claimError } = await service.rpc("claim_newsletter_delivery", {
        p_campaign_id: campaign.id, p_email: delivery.email,
      });
      if (claimError) throw new HttpError(503, "database_error", "Suivi des envois indisponible");
      if (!claimed) continue;
      const unsubscribe = new URL(req.url.replace(/newsletter-campaign(?:\?.*)?$/, "newsletter-optin"));
      unsubscribe.searchParams.set("action", "unsubscribe");
      unsubscribe.searchParams.set("token", current.unsubscribe_token);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: `Bearer ${key}`, "Content-Type": "application/json",
          "Idempotency-Key": `bf-newsletter-${campaign.id}-${await sha256(delivery.email)}`,
        },
        body: JSON.stringify({ from, to: [delivery.email], subject: campaign.subject,
          text: `${campaign.body}\n\nSe désabonner : ${unsubscribe.toString()}` }),
      }).catch(() => null);
      const accepted = response?.ok && typeof (await response.json().catch(() => null))?.id === "string";
      const { error: updateError } = await service.from("newsletter_deliveries")
        .update({ status: accepted ? "sent" : "failed" })
        .eq("campaign_id", campaign.id).eq("email", delivery.email);
      if (updateError) throw new HttpError(503, "database_error", "Suivi des envois indisponible");
      if (accepted) sent++; else failed++;
    }
    const nextCursor = (deliveries?.length || 0) === BATCH_SIZE
      ? deliveries?.at(-1)?.email ?? null : null;
    const { count: needsReview, error: reviewError } = await service.from("newsletter_deliveries")
      .select("email", { count: "exact", head: true })
      .eq("campaign_id", campaign.id).eq("status", "needs_review");
    if (reviewError || needsReview === null) {
      throw new HttpError(503, "database_error", "Suivi des envois indisponible");
    }
    return jsonResponse({ sent, failed, needsReview, nextCursor });
  } catch (error) {
    return errorResponse(error);
  }
});

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
