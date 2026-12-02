/**
 * Vérification email administrateur — version durcie.
 *
 * Anciennement : adresse arbitraire acceptée, code renvoyé au client et
 * accepté en mode mock. Désormais : identité et rôle lus depuis le JWT
 * vérifié, code aléatoire cryptographique stocké haché, jamais renvoyé,
 * aucune validation « mock », quota et verrou après 5 échecs.
 *
 * Le parcours canonique est `admin-2fa-secure` ; cette fonction conserve la
 * compatibilité des actions `send` / `verify` sans exposer de secret.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient,
  enforceRateLimit,
  errorResponse,
  handleOptions,
  HttpError,
  jsonResponse,
  parseBody,
  requireMethod,
  requireUser,
} from "../_shared/security.ts";

const MAX_FAILED_ATTEMPTS = 5;
const sixDigits = z.string().regex(/^\d{6}$/);
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send") }),
  z.object({ action: z.literal("verify"), code: sixDigits }),
]);

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function newCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
  return String(n).padStart(6, "0");
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);

    // Identité : uniquement le JWT vérifié, jamais une adresse fournie par le client.
    const { userId, supabase } = await requireUser(req);
    const { data: caller, error: callerError } = await supabase
      .from("profiles")
      .select("role, email")
      .eq("id", userId)
      .single();
    if (callerError || caller?.role !== "admin") {
      throw new HttpError(403, "forbidden", "Accès réservé aux administrateurs");
    }

    const body = await parseBody(req, bodySchema);
    const service = createServiceClient();
    await enforceRateLimit(service, userId, "totp");
    const { data: profile, error: profileError } = await service
      .from("profiles")
      .select("verify_code_hash, verify_code_expires, verify_attempts")
      .eq("id", userId)
      .single();
    if (profileError) throw new HttpError(500, "server_config", "Profil indisponible");

    if (body.action === "send") {
      const apiKey = Deno.env.get("RESEND_API_KEY")?.trim();
      const from = Deno.env.get("FROM_EMAIL")?.trim();
      if (!apiKey || !from || !caller.email) {
        throw new HttpError(503, "email_unavailable", "Envoi indisponible");
      }
      const code = newCode();
      const hash = await sha256(`${code}:${userId}`);
      const { error } = await service
        .from("profiles")
        .update({
          verify_code_hash: hash,
          verify_code_expires: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          last_verify_sent_at: new Date().toISOString(),
          verify_attempts: 0,
        })
        .eq("id", userId);
      if (error) throw new HttpError(500, "server_config", "Enregistrement impossible");

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          from,
          to: [caller.email],
          subject: "Code de vérification administrateur",
          html: `<p>Votre code de vérification BizFactory : <strong>${code}</strong></p><p>Il expire dans 10 minutes.</p>`,
        }),
      }).catch(() => null);
      if (!res?.ok) throw new HttpError(502, "email_error", "Envoi impossible");
      const acknowledgement = await res.json().catch(() => null);
      if (typeof acknowledgement?.id !== "string" || !acknowledgement.id.trim()) {
        throw new HttpError(502, "email_error", "Envoi impossible");
      }
      return jsonResponse({ success: true });
    }

    // action === "verify"
    if (!profile.verify_code_hash || !profile.verify_code_expires) {
      throw new HttpError(400, "invalid_code", "Aucun code en attente");
    }
    if (new Date(profile.verify_code_expires).getTime() < Date.now()) {
      throw new HttpError(400, "invalid_code", "Code expiré");
    }
    if ((profile.verify_attempts ?? 0) >= MAX_FAILED_ATTEMPTS) {
      throw new HttpError(429, "rate_limited", "Trop de tentatives");
    }
    const candidate = await sha256(`${body.code}:${userId}`);
    if (!safeEqual(candidate, profile.verify_code_hash)) {
      await service.from("profiles")
        .update({ verify_attempts: (profile.verify_attempts ?? 0) + 1 })
        .eq("id", userId);
      throw new HttpError(400, "invalid_code", "Code invalide");
    }
    await service.from("profiles").update({
      verify_code_hash: null,
      verify_code_expires: null,
      verify_attempts: 0,
      email_verified_at: new Date().toISOString(),
    }).eq("id", userId);
    return jsonResponse({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
});
