/**
 * Statut TOTP administrateur — version durcie.
 *
 * Les actions sensibles (génération de secret, activation, désactivation,
 * vérification de code) sont exclusivement gérées par `admin-2fa-secure`,
 * qui vérifie le JWT, le rôle admin et persiste les secrets côté base.
 *
 * Cette fonction ne conserve plus aucun secret en mémoire et ne renvoie
 * jamais de secret : elle sert uniquement à interroger l'état TOTP du
 * profil administrateur authentifié.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import {
  createServiceClient,
  errorResponse,
  handleOptions,
  HttpError,
  jsonResponse,
  requireMethod,
  requireUser,
} from "../_shared/security.ts";

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);

    // Identité : uniquement le JWT vérifié, jamais un email ou userId client.
    const { userId } = await requireUser(req);
    const service = createServiceClient();

    const { data: caller, error: callerError } = await service
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    if (callerError || caller?.role !== "admin") {
      throw new HttpError(403, "forbidden", "Accès réservé aux administrateurs");
    }

    const { data: profile, error } = await service
      .from("profiles")
      .select("totp_enabled, totp_secret")
      .eq("id", userId)
      .maybeSingle();
    if (error) {
      throw new HttpError(500, "server_config", "Lecture du profil impossible");
    }

    return jsonResponse({
      enabled: Boolean(profile?.totp_enabled && profile?.totp_secret),
    });
  } catch (error) {
    return errorResponse(error);
  }
});
