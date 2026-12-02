import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createServiceClient, errorResponse, handleOptions, HttpError, jsonResponse } from "../_shared/security.ts";

const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Même isolation que `waitlist-welcome` : le compteur de débit est propre à
// cette fonction, sinon une inscription waitlist consomme le quota newsletter
// et inversement.
const RATE_LIMIT_NAMESPACE = "newsletter-optin";
const OPTIN_LIMIT_PER_MINUTE = 5;

async function digest(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function html(message: string, form?: { action: string; token: string; label: string }) {
  const button = form
    ? `<form method="post"><input type="hidden" name="action" value="${form.action}"><input type="hidden" name="token" value="${form.token}"><button type="submit">${form.label}</button></form>`
    : "";
  return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Newsletter BizFactory</title><body style="font:16px sans-serif;max-width:36rem;margin:4rem auto;padding:1rem"><h1>BizFactory</h1><p>${message}</p>${button}</body></html>`, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" },
  });
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  try {
    if (req.method === "GET") {
      const url = new URL(req.url);
      const action = url.searchParams.get("action") || "";
      const token = url.searchParams.get("token") || "";
      if (!UUID.test(token) || !["confirm", "unsubscribe"].includes(action)) return html("Lien invalide.");
      return html(action === "confirm" ? "Confirmez votre inscription à la newsletter." : "Confirmez votre désabonnement.", {
        action, token, label: action === "confirm" ? "Confirmer l’inscription" : "Se désabonner",
      });
    }
    if (req.method !== "POST") throw new HttpError(405, "method_not_allowed", "Méthode non autorisée");
    const type = req.headers.get("content-type") || "";
    if (type.includes("application/x-www-form-urlencoded")) {
      const form = await req.formData();
      const action = String(form.get("action") || "");
      const token = String(form.get("token") || "");
      if (!UUID.test(token)) return html("Lien invalide.");
      const service = createServiceClient();
      if (action === "confirm") {
        const { data, error } = await service.from("newsletter_subscribers")
          .update({ status: "confirmed", confirmed_at: new Date().toISOString(), confirmation_hash: null, confirmation_expires_at: null })
          .eq("confirmation_hash", await digest(token)).eq("status", "pending")
          .gt("confirmation_expires_at", new Date().toISOString()).select("email").maybeSingle();
        if (error) throw new HttpError(503, "database_error", "Confirmation indisponible");
        return html(data ? "Votre adresse est confirmée. Vous recevrez la newsletter BizFactory." : "Lien expiré ou déjà utilisé.");
      }
      if (action === "unsubscribe") {
        const { data, error } = await service.from("newsletter_subscribers")
          .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString(), confirmation_hash: null })
          .eq("unsubscribe_token", token).select("email").maybeSingle();
        if (error) throw new HttpError(503, "database_error", "Désabonnement indisponible");
        return html(data ? "Vous êtes désabonné de la newsletter." : "Lien invalide ou déjà utilisé.");
      }
      return html("Action inconnue.");
    }
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!EMAIL.test(email) || email.length > 254 || body?.action !== "subscribe") {
      throw new HttpError(400, "invalid_request", "Adresse invalide");
    }
    const service = createServiceClient();
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || "anonymous";
    const { data: rate, error: rateError } = await service.rpc("consume_public_rate_limit", {
      p_client_key: await digest(`${RATE_LIMIT_NAMESPACE}:${ip}`),
      p_limit: OPTIN_LIMIT_PER_MINUTE,
    });
    if (rateError) throw new HttpError(503, "rate_unavailable", "Inscription indisponible");
    const result = Array.isArray(rate) ? rate[0] : rate;
    if (!result?.allowed) throw new HttpError(429, "rate_limited", "Réessayez dans une minute");
    const { data: waitlist, error: waitlistError } = await service.from("waitlist_entries")
      .select("id").eq("email", email).maybeSingle();
    if (waitlistError) throw new HttpError(503, "database_error", "Inscription indisponible");
    if (!waitlist) throw new HttpError(422, "not_on_waitlist", "Inscrivez-vous d’abord à la liste d’attente");
    const { data: existing, error: existingError } = await service.from("newsletter_subscribers")
      .select("status, requested_at").eq("email", email).maybeSingle();
    if (existingError) throw new HttpError(503, "database_error", "Inscription indisponible");
    if (existing?.status === "confirmed") return jsonResponse({ confirmationAccepted: true });
    if (existing?.status === "pending" && Date.now() - new Date(existing.requested_at).getTime() < 10 * 60_000) {
      return jsonResponse({ confirmationAccepted: true });
    }
    const token = crypto.randomUUID();
    const { error: saveError } = await service.from("newsletter_subscribers").upsert({
      email, status: "pending", confirmation_hash: await digest(token),
      confirmation_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      requested_at: new Date().toISOString(), confirmed_at: null, unsubscribed_at: null,
    }, { onConflict: "email" });
    if (saveError) throw new HttpError(503, "database_error", "Inscription indisponible");
    const key = Deno.env.get("RESEND_API_KEY")?.trim();
    const from = Deno.env.get("FROM_EMAIL")?.trim();
    if (!key || !from) throw new HttpError(503, "email_unavailable", "Envoi indisponible");
    const link = new URL(req.url);
    link.search = "";
    link.searchParams.set("action", "confirm");
    link.searchParams.set("token", token);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email], subject: "Confirmez votre inscription à la newsletter BizFactory",
        text: `Confirmez votre inscription à la newsletter BizFactory : ${link.toString()}\n\nSi vous n'avez rien demandé, ignorez cet e-mail.` }),
    }).catch(() => null);
    const acknowledgement = response?.ok ? await response.json().catch(() => null) : null;
    if (!response?.ok || typeof acknowledgement?.id !== "string" || !acknowledgement.id.trim()) {
      // The visitor may retry immediately when the mail provider was down.
      await service.from("newsletter_subscribers")
        .update({ requested_at: new Date(0).toISOString() })
        .eq("email", email).eq("confirmation_hash", await digest(token));
      throw new HttpError(502, "email_unavailable", "Envoi indisponible");
    }
    return jsonResponse({ confirmationAccepted: true });
  } catch (error) {
    return errorResponse(error);
  }
});
