import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createServiceClient, errorResponse, handleOptions, HttpError } from "../_shared/security.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function digest(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function page(message: string, token?: string) {
  const form = token
    ? `<form method="post"><input type="hidden" name="token" value="${token}"><button type="submit">Confirmer mon adresse</button></form>`
    : "";
  return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Liste d'attente BizFactory</title><body><h1>BizFactory</h1><p>${message}</p>${form}</body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; form-action 'self'",
    },
  });
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  try {
    if (req.method === "GET") {
      const token = new URL(req.url).searchParams.get("token") || "";
      return UUID.test(token)
        ? page("Cliquez pour confirmer votre adresse et recevoir l'annonce de l'ouverture.", token)
        : page("Lien invalide.");
    }
    if (req.method !== "POST") throw new HttpError(405, "method_not_allowed", "Méthode non autorisée");
    if (!(req.headers.get("content-type") || "").includes("application/x-www-form-urlencoded")) {
      throw new HttpError(400, "invalid_request", "Demande invalide");
    }
    const form = await req.formData();
    const token = String(form.get("token") || "");
    if (!UUID.test(token)) return page("Lien invalide.");
    const { data, error } = await createServiceClient().from("waitlist_entries")
      .update({ confirmed_at: new Date().toISOString(), confirmation_hash: null, confirmation_expires_at: null })
      .eq("confirmation_hash", await digest(token)).is("confirmed_at", null)
      .gt("confirmation_expires_at", new Date().toISOString())
      .select("id").maybeSingle();
    if (error) throw new HttpError(503, "confirmation_unavailable", "Confirmation indisponible");
    return page(data
      ? "Votre adresse est confirmée. Nous vous préviendrons à l'ouverture."
      : "Lien expiré ou déjà utilisé. Réinscrivez votre adresse pour demander un nouveau lien.");
  } catch (error) {
    return errorResponse(error);
  }
});
