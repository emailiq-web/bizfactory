/**
 * Activation de licence — version durcie.
 *
 * Anciennement publique : n'importe qui pouvait envoyer une clé + une adresse
 * arbitraire et activer la licence pour le compte de son choix. Désormais :
 * JWT vérifié, identité et e-mail lus en base, clé consommée atomiquement,
 * erreurs génériques et quota.
 *
 * Note : le parcours canonique côté application passe par
 * `useActivateLicenseKey()` (src/lib/queries.ts). Ce endpoint est conservé
 * pour compatibilité des intégrations existantes.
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

const bodySchema = z.object({ key: z.string().trim().min(8).max(64) });

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    // Identité : uniquement le JWT vérifié, jamais une adresse fournie par le client.
    const { userId, supabase } = await requireUser(req);
    const { key } = await parseBody(req, bodySchema);
    const service = createServiceClient();
    await enforceRateLimit(service, userId, "license");

    const { data: caller, error: callerError } = await supabase
      .from("profiles")
      .select("email")
      .eq("id", userId)
      .single();
    if (callerError || !caller?.email) {
      throw new HttpError(500, "server_config", "Profil indisponible");
    }

    const { data: license, error: lookupError } = await service
      .from("license_keys")
      .select("id, key, plan, status")
      .eq("key", key)
      .maybeSingle();
    if (lookupError || !license) {
      throw new HttpError(400, "invalid_license", "Clé de licence inconnue");
    }
    if (license.status !== "available" && license.status !== "pending") {
      throw new HttpError(409, "license_used", "Clé de licence déjà utilisée");
    }

    // Consommation atomique : conditionner l'update au statut lu garantit
    // qu'une seule requête gagne en cas d'appels concurrents.
    const { data: claimed, error: claimError } = await service
      .from("license_keys")
      .update({
        status: "active",
        activated_by: caller.email,
        activated_at: new Date().toISOString(),
      })
      .eq("id", license.id)
      .in("status", ["available", "pending"])
      .select("id, key, plan")
      .maybeSingle();
    if (claimError || !claimed) {
      throw new HttpError(409, "license_used", "Clé de licence déjà utilisée");
    }

    const { error: profileError } = await service
      .from("profiles")
      .update({ license_active: true, license_key: claimed.key })
      .eq("id", userId);
    if (profileError) throw new HttpError(500, "server_config", "Mise à jour du profil impossible");

    const plan = String(claimed.plan || "starter").toLowerCase();
    const { error: subscriptionError } = await service
      .from("subscriptions")
      .update({
        status: "active",
        plan,
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(),
        stores_limit: plan === "enterprise" ? 999 : plan === "pro" ? 3 : 1,
        ai_credits_limit: plan === "enterprise" ? 999 : plan === "pro" ? 50 : 10,
      })
      .eq("user_id", userId);
    if (subscriptionError) {
      console.error("[activate-license] subscription update failed");
    }

    return jsonResponse({ success: true, license: { key: claimed.key, plan } });
  } catch (error) {
    return errorResponse(error);
  }
});
