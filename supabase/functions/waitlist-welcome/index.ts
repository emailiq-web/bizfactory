/**
 * Edge Function — confirmation d'inscription à la liste d'attente.
 *
 * Visiteur anonyme légitime : aucun JWT requis. Les garde-fous sont donc
 * côté serveur et ne dépendent jamais du navigateur :
 * - corps strict `{ email }`, normalisé et validé côté serveur ;
 * - limite de débit par hash SHA-256 de l'IP (RPC existante, aucun nouveau
 *   schéma SQL : la migration 22 doit rester la dernière appliquée) ;
 * - l'adresse doit exister dans `waitlist_entries`, source de vérité écrite
 *   par la RPC `join_waitlist` ; aucun envoi à une adresse arbitraire ;
 * - destinataire, objet et HTML figés côté serveur : le client ne choisit
 *   aucun contenu d'e-mail ;
 * - clé d'idempotence Resend déterministe (une confirmation par adresse sur
 *   24 h, fenêtre officielle de l'API) ;
 * - journaux sans adresse, sans IP, sans clé d'idempotence.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient, errorResponse, handleOptions, HttpError,
  jsonResponse, requireMethod,
} from "../_shared/security.ts";

const bodySchema = z.object({ email: z.string().trim().max(254) }).strict();

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const SUBJECT = "Bienvenue dans la liste d'attente BizFactory";
const WELCOME_LIMIT_PER_MINUTE = 5;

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

/** Contenu intégralement figé : aucune interpolation venant de la requête. */
function renderWelcomeEmail(): string {
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">Bienvenue dans la liste d'attente.</h2>
    <p style="margin:0 0 16px;">Merci de nous avoir rejoint.</p>
    <p style="margin:0 0 16px;">BizFactory vous permet de créer une boutique prête à vendre en 5 minutes.</p>
    <p style="margin:0 0 16px;">Nous vous préviendrons à l'ouverture.</p>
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
    const { email: rawEmail } = await parseWelcomeBody(req);
    const email = normalizeEmail(rawEmail);

    const service = createServiceClient();

    // Limite de débit sans nouveau schéma : la RPC publique existe depuis la
    // migration 14 et n'accepte qu'une clé SHA-256 de 64 caractères.
    const clientKey = await sha256Hex(clientIp(req));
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

    // Seule une adresse réellement inscrite peut recevoir la confirmation.
    const { data: entry, error: readError } = await service
      .from("waitlist_entries")
      .select("email")
      .eq("email", email)
      .maybeSingle();
    if (readError || !entry) {
      throw new HttpError(422, "not_subscribed", "Adresse non inscrite");
    }

    const apiKey = Deno.env.get("RESEND_API_KEY") || "";
    const from = Deno.env.get("FROM_EMAIL") || "BizFactory <noreply@bizfactory.fr>";
    if (!apiKey) {
      console.log("[waitlist-welcome] mock send (confirmation non envoyée)");
      return jsonResponse({ success: true, mock: true });
    }

    // Clé déterministe : la fenêtre d'idempotence Resend est de 24 h. On ne
    // journalise ni cette clé, ni le destinataire.
    const idempotencyKey = `bf-waitlist-${await sha256Hex(email)}`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: SUBJECT,
        html: renderWelcomeEmail(),
      }),
    });
    if (!response.ok) {
      console.error("[waitlist-welcome] Resend error", response.status);
      throw new HttpError(502, "email_unavailable", "Envoi indisponible");
    }

    return jsonResponse({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
});

/** Corps strict : aucun champ libre (destinataire/objet/HTML) n'est accepté. */
async function parseWelcomeBody(req: Request): Promise<{ email: string }> {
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
