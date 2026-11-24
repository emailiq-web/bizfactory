/**
 * Vérification administrateur durcie.
 *
 * - identité uniquement depuis le JWT vérifié (aucun email / userId fourni
 *   par le navigateur) ;
 * - rôle admin relu en base à chaque appel ;
 * - secrets TOTP et codes email stockés dans `admin_2fa_state`, une table
 *   inaccessible à anon/authenticated (aucun secret dans profiles) ;
 * - codes email générés avec crypto.getRandomValues et stockés hachés ;
 * - aucun code n'est jamais renvoyé au client ;
 * - quota par utilisateur + verrou après 5 échecs ;
 * - `verify-totp` est la seule action qui délivre une preuve récente
 *   (`admin_verified_at`) utilisable par le backend pour les actions admin.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import otplib from "npm:otplib@12.0.1";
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
const LOCK_MINUTES = 15;
const PROOF_VALIDITY_MS = 15 * 60 * 1000;
const STATE_TABLE = "admin_2fa_state";
const STATE_FIELDS =
  "totp_secret, totp_enabled, totp_pending_secret, totp_failed_attempts, totp_locked_until, verify_code_hash, verify_code_expires, verify_attempts, email_verified_at, admin_verified_at";

const sixDigits = z.string().regex(/^\d{6}$/);
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send") }),
  z.object({ action: z.literal("verify-email"), code: sixDigits }),
  z.object({ action: z.literal("setup") }),
  z.object({ action: z.literal("enable"), token: sixDigits }),
  z.object({ action: z.literal("disable"), token: sixDigits }),
  z.object({ action: z.literal("verify-totp"), token: sixDigits }),
  z.object({ action: z.literal("status") }),
]);

type TwoFactorState = {
  totp_secret: string | null;
  totp_enabled: boolean | null;
  totp_pending_secret: string | null;
  totp_failed_attempts: number | null;
  totp_locked_until: string | null;
  verify_code_hash: string | null;
  verify_code_expires: string | null;
  verify_attempts: number | null;
  email_verified_at: string | null;
  admin_verified_at: string | null;
};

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

async function readState(service: ReturnType<typeof createServiceClient>, userId: string): Promise<TwoFactorState> {
  let { data, error } = await service
    .from(STATE_TABLE)
    .select(STATE_FIELDS)
    .eq("user_id", userId)
    .maybeSingle();
  if (!error && !data) {
    const { error: initError } = await service.from(STATE_TABLE).insert({ user_id: userId });
    if (initError) throw new HttpError(500, "server_config", "État 2FA indisponible");
    ({ data, error } = await service.from(STATE_TABLE).select(STATE_FIELDS).eq("user_id", userId).maybeSingle());
  }
  if (error || !data) throw new HttpError(500, "server_config", "État 2FA indisponible");
  return data as TwoFactorState;
}

async function checkNotLocked(state: TwoFactorState): Promise<void> {
  if (!state.totp_locked_until) return;
  if (new Date(state.totp_locked_until).getTime() > Date.now()) {
    throw new HttpError(429, "rate_limited", "Trop de tentatives, réessayez plus tard");
  }
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);

    // JWT vérifié par Supabase : l'identité ne vient jamais du corps JSON.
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
    const state = await readState(service, userId);
    const now = () => new Date().toISOString();

    switch (body.action) {
      case "status": {
        const proofAge = state.admin_verified_at
          ? Date.now() - new Date(state.admin_verified_at).getTime()
          : Number.POSITIVE_INFINITY;
        return jsonResponse({
          enabled: Boolean(state.totp_enabled && state.totp_secret),
          emailVerified: Boolean(state.email_verified_at),
          verified: proofAge <= PROOF_VALIDITY_MS,
        });
      }

      case "send": {
        const code = newCode();
        const hash = await sha256(`${code}:${userId}`);
        const { error } = await service
          .from(STATE_TABLE)
          .update({
            verify_code_hash: hash,
            verify_code_expires: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
            last_verify_sent_at: now(),
            verify_attempts: 0,
            updated_at: now(),
          })
          .eq("user_id", userId);
        if (error) throw new HttpError(500, "server_config", "Enregistrement impossible");

        const apiKey = Deno.env.get("RESEND_API_KEY") || "";
        if (!apiKey) {
          // Échec fermé : sans service d'envoi, aucun code ne peut être vérifié.
          throw new HttpError(503, "email_unavailable", "Service d'envoi indisponible");
        }
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            from: Deno.env.get("FROM_EMAIL") || "noreply@example.com",
            to: [caller.email || ""],
            subject: "Code de vérification administrateur",
            html: `<p>Votre code de vérification BizFactory : <strong>${code}</strong></p><p>Il expire dans 10 minutes.</p>`,
          }),
        });
        if (!res.ok) throw new HttpError(502, "email_error", "Envoi impossible");
        return jsonResponse({ success: true });
      }

      case "verify-email": {
        if (!state.verify_code_hash || !state.verify_code_expires) {
          throw new HttpError(400, "invalid_code", "Aucun code en attente");
        }
        if (new Date(state.verify_code_expires).getTime() < Date.now()) {
          throw new HttpError(400, "invalid_code", "Code expiré");
        }
        if ((state.verify_attempts ?? 0) >= MAX_FAILED_ATTEMPTS) {
          throw new HttpError(429, "rate_limited", "Trop de tentatives");
        }
        const candidate = await sha256(`${body.code}:${userId}`);
        if (!safeEqual(candidate, state.verify_code_hash)) {
          await service.from(STATE_TABLE).update({
            verify_attempts: (state.verify_attempts ?? 0) + 1,
            updated_at: now(),
          }).eq("user_id", userId);
          throw new HttpError(400, "invalid_code", "Code invalide");
        }
        await service.from(STATE_TABLE).update({
          verify_code_hash: null,
          verify_code_expires: null,
          verify_attempts: 0,
          email_verified_at: now(),
          updated_at: now(),
        }).eq("user_id", userId);
        // Le code email seul ne délivre PAS la preuve utilisée par le backend.
        return jsonResponse({ success: true });
      }

      case "setup": {
        await checkNotLocked(state);
        const secret = otplib.authenticator.generateSecret();
        const { error } = await service
          .from(STATE_TABLE)
          .update({ totp_pending_secret: secret, updated_at: now() })
          .eq("user_id", userId);
        if (error) throw new HttpError(500, "server_config", "Enregistrement impossible");
        return jsonResponse({
          secret,
          otpauth: otplib.authenticator.keyuri("admin", "BizFactory", secret),
        });
      }

      case "enable": {
        await checkNotLocked(state);
        if (!state.totp_pending_secret) {
          throw new HttpError(400, "invalid_state", "Aucune configuration en attente");
        }
        if (!otplib.authenticator.check(body.token, state.totp_pending_secret)) {
          const attempts = (state.totp_failed_attempts ?? 0) + 1;
          await service.from(STATE_TABLE).update({
            totp_failed_attempts: attempts,
            ...(attempts >= MAX_FAILED_ATTEMPTS
              ? { totp_locked_until: new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString() }
              : {}),
            updated_at: now(),
          }).eq("user_id", userId);
          throw new HttpError(400, "invalid_code", "Code invalide");
        }
        const { error } = await service.from(STATE_TABLE).update({
          totp_secret: state.totp_pending_secret,
          totp_enabled: true,
          totp_pending_secret: null,
          totp_failed_attempts: 0,
          totp_locked_until: null,
          updated_at: now(),
        }).eq("user_id", userId);
        if (error) throw new HttpError(500, "server_config", "Activation impossible");
        return jsonResponse({ success: true });
      }

      case "disable": {
        await checkNotLocked(state);
        if (!state.totp_secret) throw new HttpError(400, "invalid_state", "2FA non activée");
        if (!otplib.authenticator.check(body.token, state.totp_secret)) {
          throw new HttpError(400, "invalid_code", "Code invalide");
        }
        const { error } = await service.from(STATE_TABLE).update({
          totp_secret: null,
          totp_enabled: false,
          totp_pending_secret: null,
          admin_verified_at: null,
          updated_at: now(),
        }).eq("user_id", userId);
        if (error) throw new HttpError(500, "server_config", "Désactivation impossible");
        return jsonResponse({ success: true });
      }

      case "verify-totp": {
        await checkNotLocked(state);
        // Échec fermé : sans secret configuré, aucune preuve n'est délivrée.
        if (!state.totp_enabled || !state.totp_secret) {
          throw new HttpError(403, "two_factor_required", "Authentification à deux facteurs non configurée");
        }
        if (!otplib.authenticator.check(body.token, state.totp_secret)) {
          const attempts = (state.totp_failed_attempts ?? 0) + 1;
          await service.from(STATE_TABLE).update({
            totp_failed_attempts: attempts,
            ...(attempts >= MAX_FAILED_ATTEMPTS
              ? { totp_locked_until: new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString() }
              : {}),
            updated_at: now(),
          }).eq("user_id", userId);
          throw new HttpError(400, "invalid_code", "Code invalide");
        }
        await service.from(STATE_TABLE).update({
          totp_failed_attempts: 0,
          totp_locked_until: null,
          admin_verified_at: now(),
          updated_at: now(),
        }).eq("user_id", userId);
        return jsonResponse({ success: true, verified: true });
      }
    }
  } catch (error) {
    return errorResponse(error);
  }
});
