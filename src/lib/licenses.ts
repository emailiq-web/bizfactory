import { supabase } from "./supabase";

/**
 * Activation d'une licence via le RPC serveur atomique.
 * Le front n'écrit jamais dans `license_keys` ni dans `profiles` : il ne
 * transmet que la clé saisie, et le serveur décide de l'activation.
 */

export interface LicenseActivationResult {
  ok: boolean;
  key: string;
  plan: string;
  plan_label: string;
  is_lifetime: boolean;
}

export interface PackActivationResult {
  ok: boolean;
  key: string;
  plan: string;
  plan_label: string;
}

const ERROR_MESSAGES: Record<string, string> = {
  auth_required: "Vous devez être connecté pour activer une licence",
  invalid_license_key: "Clé de licence invalide",
  license_already_used: "Cette clé a déjà été utilisée",
  profile_missing: "Profil introuvable — reconnectez-vous",
  invalid_pack_key: "Cette clé ne correspond pas à un pack",
};

export class LicenseError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "LicenseError";
    this.code = code;
  }
}

export async function activateLicenseKey(rawKey: string): Promise<LicenseActivationResult> {
  const key = rawKey.trim().toUpperCase();

  const { data, error } = await supabase.rpc("activate_license_key", { p_key: key });

  if (error) {
    const code = error.message || "activation_failed";
    throw new LicenseError(code, ERROR_MESSAGES[code] ?? "Activation impossible");
  }

  return data as LicenseActivationResult;
}

/**
 * Activation d'un pack via un RPC dédié : contrairement à la licence
 * principale, un pack ne remplace pas `profiles.license_key`. Le navigateur
 * ne transmet que la clé ; l'identité et l'état de la clé sont vérifiés côté
 * serveur (idempotence, RLS, aucune écriture client).
 */
export async function activatePackKey(rawKey: string): Promise<PackActivationResult> {
  const key = rawKey.trim().toUpperCase();

  const { data, error } = await supabase.rpc("activate_pack_key", { p_key: key });

  if (error) {
    const code = error.message || "activation_failed";
    throw new LicenseError(code, ERROR_MESSAGES[code] ?? "Activation impossible");
  }

  return data as PackActivationResult;
}
