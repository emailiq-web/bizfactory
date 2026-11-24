import type { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "../config/database.js";
import { ForbiddenError } from "../utils/errors.js";

/** Fenêtre de validité d'une preuve 2FA (doit rester alignée avec l'Edge Function). */
const PROOF_VALIDITY_MS = 15 * 60 * 1000;

/**
 * Exige une vérification 2FA récente pour toute opération administrateur.
 *
 * La preuve n'est PAS un booléen envoyé par le navigateur : elle est lue dans
 * `admin_2fa_state.admin_verified_at`, table accessible uniquement au
 * service_role et écrite par l'Edge Function `admin-2fa-secure` après
 * vérification effective du code TOTP. Échec fermé sur erreur de lecture.
 */
export async function requireRecent2fa(req: Request, _res: Response, next: NextFunction) {
  try {
    const { data, error } = await supabaseAdmin
      .from("admin_2fa_state")
      .select("totp_enabled, admin_verified_at")
      .eq("user_id", req.userId!)
      .maybeSingle();
    if (error) return next(new ForbiddenError("État 2FA indisponible"));

    const verifiedAt = data?.admin_verified_at ? new Date(data.admin_verified_at).getTime() : 0;
    const fresh = Boolean(data?.totp_enabled) && Number.isFinite(verifiedAt) && Date.now() - verifiedAt <= PROOF_VALIDITY_MS;
    if (!fresh) {
      return next(new ForbiddenError("Vérification à deux facteurs requise"));
    }
    next();
  } catch {
    next(new ForbiddenError("Vérification à deux facteurs requise"));
  }
}
