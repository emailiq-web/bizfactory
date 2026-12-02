/**
 * Edge Function — confirmation d'inscription à la liste d'attente.
 *
 * Visiteur anonyme légitime : aucun JWT requis. Les garde-fous sont donc
 * côté serveur et ne dépendent jamais du navigateur :
 * - inscription et envoi dans le même appel avec `{ email, action: "subscribe" }` ;
 * - l'ancien corps `{ email }` reste compatible, avec la même inscription idempotente ;
 * - limite de débit par hash SHA-256 de l'IP via la RPC existante ;
 * - l'adresse doit exister dans `waitlist_entries`, source de vérité écrite
 *   par la RPC `join_waitlist` ; aucun envoi à une adresse arbitraire ;
 * - destinataire, objet et HTML figés côté serveur : le client ne choisit
 *   aucun contenu d'e-mail ;
 * - lien de confirmation à usage unique, stocké uniquement sous forme de hash ;
 * - clé d'idempotence Resend liée au lien pour ne pas réutiliser un ancien lien ;
 * - journaux sans adresse, sans IP, sans clé d'idempotence.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient, errorResponse, handleOptions, HttpError,
  jsonResponse, requireMethod,
} from "../_shared/security.ts";

const bodySchema = z.object({
  email: z.string().trim().max(254),
  action: z.literal("subscribe").optional(),
}).strict();

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const SUBJECT = "Confirmez votre adresse pour la liste d'attente BizFactory";
const WELCOME_LIMIT_PER_MINUTE = 5;
// Préfixe obligatoire : `consume_public_rate_limit` ne tient qu'un compteur par
// clé. Sans dimension par fonction, la vitrine publique (60/min) et la
// newsletter (5/min) consommaient le même quota et bloquaient une inscription
// parfaitement légitime.
const RATE_LIMIT_NAMESPACE = "waitlist-welcome";

function normalizeEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new HttpError(400, "invalid_email", "Adresse e-mail invalide");
  }
  return email;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * L'IP brute n'est jamais persistée ni journalisée : seule une empreinte
 * SHA-256 de 64 caractères est transmise à la RPC de limite de débit.
 */
function clientIp(req: Request): string {
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "anonymous";
}

/** Seul un lien construit depuis SUPABASE_URL et un jeton serveur est inséré. */
function renderWelcomeEmail(confirmationLink: string): string {
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">Confirmez votre adresse e-mail.</h2>
    <p style="margin:0 0 16px;">Merci de nous avoir rejoint. Cliquez sur ce lien pour valider votre inscription à la liste d'attente : <a href="${confirmationLink}" style="color:#a5b4fc;">Confirmer mon adresse</a>.</p>
    <p style="margin:0 0 16px;">BizFactory vous permet de créer une boutique prête à vendre en 5 minutes.</p>
    <p style="margin:0 0 16px;">Après confirmation, nous vous préviendrons à l'ouverture. Ce lien expire dans 24 heures.</p>
    <p style="margin:0 0 16px;">Vous souhaitez commencer maintenant ? L'accès anticipé est de 35 € une fois, puis vous bénéficiez de -60 % sur les abonnements mensuels suivants : <a href="https://bizfactory.fr/acces-anticipe" style="color:#a5b4fc;">https://bizfactory.fr/acces-anticipe</a></p>
    <p style="margin:0 0 16px;">Une question ? Écrivez-nous à <a href="mailto:contact@bizfactory.fr" style="color:#a5b4fc;">contact@bizfactory.fr</a>.</p>
    <p style="font-size:12px;color:#888888;">BizFactory — Une boutique prête à vendre en 5 minutes</p>
  </div>
</body></html>`;
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { email: rawEmail, action } = await parseWelcomeBody(req);
    const email = normalizeEmail(rawEmail);

    const service = createServiceClient();

    // La RPC publique de limite de débit n'accepte qu'une clé SHA-256.
    const clientKey = await sha256Hex(`${RATE_LIMIT_NAMESPACE}:${clientIp(req)}`);
    const { data: limitData, error: limitError } = await service.rpc(
      "consume_public_rate_limit",
      { p_client_key: clientKey, p_limit: WELCOME_LIMIT_PER_MINUTE },
    );
    if (limitError) {
      throw new HttpError(500, "server_config", "Limite de débit indisponible");
    }
    const limit = Array.isArray(limitData) ? limitData[0] : limitData;
    if (!limit?.allowed) {
      throw new HttpError(429, "rate_limited", "Trop de requêtes, réessayez dans une minute");
    }

    // La RPC renvoie le même résultat pour une nouvelle adresse et un doublon.
    // L'ancien corps sans action suit le même chemin, sans révéler l'existence
    // préalable d'une adresse.
    await registerEmail(email);
    const { data: entry, error: readError } = await service
      .from("waitlist_entries")
      .select("email, confirmed_at, confirmation_requested_at")
      .eq("email", email)
      .maybeSingle();
    if (readError) throw new HttpError(503, "registration_unavailable", "Vérification indisponible");
    if (!entry) throw new HttpError(503, "registration_unavailable", "Vérification indisponible");
    if (entry.confirmed_at) {
      return action === "subscribe"
        ? jsonResponse({ registered: true, confirmationAccepted: true })
        : jsonResponse({ success: true });
    }
    if (entry.confirmation_requested_at && Date.now() - new Date(entry.confirmation_requested_at).getTime() < 10 * 60_000) {
      return action === "subscribe"
        ? jsonResponse({ registered: true, confirmationAccepted: true })
        : jsonResponse({ success: true });
    }

    const base = Deno.env.get("SUPABASE_URL")?.trim();
    if (!base) throw new HttpError(503, "server_config", "Lien de confirmation indisponible");
    const token = crypto.randomUUID();
    const tokenHash = await sha256Hex(token);
    const link = new URL("/functions/v1/waitlist-confirm", base);
    link.searchParams.set("token", token);
    const retryBefore = new Date(Date.now() - 10 * 60_000).toISOString();
    const { data: pending, error: saveError } = await service.from("waitlist_entries")
      .update({ confirmation_hash: tokenHash,
        confirmation_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        confirmation_requested_at: new Date().toISOString() })
      .eq("email", email).is("confirmed_at", null)
      .or(`confirmation_requested_at.is.null,confirmation_requested_at.lt.${retryBefore}`)
      .select("id").maybeSingle();
    if (saveError) throw new HttpError(503, "registration_unavailable", "Vérification indisponible");
    if (!pending) return jsonResponse({ registered: true, confirmationAccepted: true });

    try {
      await sendWelcomeEmail(email, link.toString(), tokenHash);
    } catch (error) {
      await service.from("waitlist_entries")
        .update({ confirmation_requested_at: new Date(0).toISOString() })
        .eq("email", email).eq("confirmation_hash", tokenHash);
      if (action !== "subscribe") throw error;
      return jsonResponse({ registered: true, confirmationAccepted: false });
    }

    return action === "subscribe"
      ? jsonResponse({ registered: true, confirmationAccepted: true })
      : jsonResponse({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
});

async function registerEmail(email: string): Promise<void> {
  const url = Deno.env.get("SUPABASE_URL")?.trim();
  const key = Deno.env.get("SUPABASE_ANON_KEY")?.trim();
  if (!url || !key) {
    throw new HttpError(503, "server_config", "Inscription indisponible");
  }
  const client = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await client.rpc("join_waitlist", { p_email: email });
  if (error || data !== true) {
    console.error("[waitlist-welcome] registration could not be confirmed");
    throw new HttpError(503, "registration_unavailable", "Inscription indisponible");
  }
}

async function sendWelcomeEmail(email: string, confirmationLink: string, tokenHash: string): Promise<void> {
  const apiKey = Deno.env.get("RESEND_API_KEY")?.trim();
  const from = Deno.env.get("FROM_EMAIL")?.trim();
  if (!apiKey || !from) {
    console.error("[waitlist-welcome] sender configuration missing");
    throw new HttpError(503, "email_unavailable", "Envoi indisponible");
  }

  // Une nouvelle tentative avec un nouveau lien doit produire un nouvel e-mail.
  const idempotencyKey = `bf-waitlist-${tokenHash}`;
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: SUBJECT,
        html: renderWelcomeEmail(confirmationLink),
      }),
    });
  } catch {
    console.error("[waitlist-welcome] Resend connection failed");
    throw new HttpError(502, "email_unavailable", "Envoi indisponible");
  }
  if (!response.ok) {
    console.error("[waitlist-welcome] Resend error", response.status);
    throw new HttpError(502, "email_unavailable", "Envoi indisponible");
  }
  const delivery = await response.json().catch(() => null);
  if (typeof delivery?.id !== "string" || !delivery.id.trim()) {
    console.error("[waitlist-welcome] invalid Resend acknowledgement");
    throw new HttpError(502, "email_unavailable", "Envoi indisponible");
  }
}

/** Corps strict : aucun champ libre (destinataire/objet/HTML) n'est accepté. */
async function parseWelcomeBody(req: Request): Promise<z.infer<typeof bodySchema>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "invalid_json", "Corps JSON invalide");
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpError(400, "validation_error", "Données invalides");
  }
  return parsed.data;
}
