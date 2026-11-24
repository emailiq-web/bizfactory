/**
 * Configuration de la page bloquante « liste d'attente ».
 *
 * Aucune migration SQL n'est nécessaire : la configuration est stockée dans la
 * colonne JSON existante `site_settings.global_feature_flags`, sous la clé
 * réservée `waitlist`. Un cache localStorage permet d'appliquer l'état dès le
 * premier rendu, avant la réponse Supabase.
 */
import { invokeEdge } from "./edge";
import { supabase } from "./supabase";
import type { GlobalFeatureFlags, WaitlistConfig, WaitlistFlag } from "./types";

export { type WaitlistConfig } from "./types";

export const WAITLIST_FLAG_KEY = "waitlist";
/** Clé v2 : remplace le cache contenant l'ancienne preuve sociale et les anciens textes. */
export const WAITLIST_CACHE_KEY = "bf_waitlist_config_v2";
export const WAITLIST_BETA_SESSION_KEY = "bf_waitlist_beta";

export const DEFAULT_WAITLIST_CONFIG: WaitlistConfig = {
  enabled: false,
  title: "BizFactory ouvre bientôt.",
  description:
    "Laissez votre e-mail pour être prévenu à l'ouverture. Un accès anticipé payant est aussi disponible.",
  targetDate: "2027-01-01T00:00",
  betaLabel: "Accès bêta admin",
};

/** Normalise une configuration partielle (données Supabase ou localStorage). */
export function normalizeWaitlistConfig(value?: Partial<WaitlistConfig> | null): WaitlistConfig {
  if (!value || typeof value !== "object") return { ...DEFAULT_WAITLIST_CONFIG };
  return {
    enabled: typeof value.enabled === "boolean" ? value.enabled : false,
    title: typeof value.title === "string" ? value.title : DEFAULT_WAITLIST_CONFIG.title,
    description:
      typeof value.description === "string" ? value.description : DEFAULT_WAITLIST_CONFIG.description,
    targetDate: typeof value.targetDate === "string" ? value.targetDate : "",
    betaLabel: typeof value.betaLabel === "string" ? value.betaLabel : DEFAULT_WAITLIST_CONFIG.betaLabel,
  };
}

/** Extrait la config des feature flags globaux. */
export function getWaitlistConfig(flags?: GlobalFeatureFlags | null): WaitlistConfig {
  const flag = flags?.[WAITLIST_FLAG_KEY] as WaitlistFlag | undefined;
  return normalizeWaitlistConfig(flag?.config);
}

/** Réécrit uniquement la clé waitlist en conservant les autres feature flags. */
export function withWaitlistConfig(
  flags: GlobalFeatureFlags | null | undefined,
  config: WaitlistConfig,
): GlobalFeatureFlags {
  const current = (flags?.[WAITLIST_FLAG_KEY] as WaitlistFlag | undefined) ?? undefined;
  return {
    ...(flags ?? {}),
    [WAITLIST_FLAG_KEY]: {
      featureKey: WAITLIST_FLAG_KEY,
      status: config.enabled ? "active" : "blocked",
      label: "Liste d'attente",
      description: "Page bloquante liste d'attente (accès bêta administrateur)",
      ...current,
      config,
    } as WaitlistFlag,
  };
}

/** Lecture synchrone du cache pour éviter un flash de l'application. */
export function readCachedWaitlistConfig(): WaitlistConfig {
  try {
    const raw = localStorage.getItem(WAITLIST_CACHE_KEY);
    if (!raw) return { ...DEFAULT_WAITLIST_CONFIG };
    return normalizeWaitlistConfig(JSON.parse(raw) as Partial<WaitlistConfig>);
  } catch {
    return { ...DEFAULT_WAITLIST_CONFIG };
  }
}

/**
 * Lecture distante. Si aucune configuration n'est présente côté serveur, on
 * conserve le cache local (mode mock / base non configurée).
 */
export async function fetchWaitlistConfig(): Promise<WaitlistConfig> {
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("global_feature_flags")
      .single();
    if (error) return readCachedWaitlistConfig();
    const flags = data?.global_feature_flags as GlobalFeatureFlags | null | undefined;
    const flag = flags?.[WAITLIST_FLAG_KEY] as WaitlistFlag | undefined;
    if (!flag?.config) return readCachedWaitlistConfig();
    const config = getWaitlistConfig(flags);
    localStorage.setItem(WAITLIST_CACHE_KEY, JSON.stringify(config));
    return config;
  } catch {
    return readCachedWaitlistConfig();
  }
}

/** Écriture admin : cache local immédiat + persistance Supabase. */
export async function saveWaitlistConfig(
  config: WaitlistConfig,
  currentFlags?: GlobalFeatureFlags | null,
): Promise<{ error?: string }> {
  const normalized = normalizeWaitlistConfig(config);
  localStorage.setItem(WAITLIST_CACHE_KEY, JSON.stringify(normalized));
  try {
    const { error } = await supabase
      .from("site_settings")
      .update({ global_feature_flags: withWaitlistConfig(currentFlags, normalized) as never })
      .eq("id", 1);
    return error ? { error: error.message } : {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Enregistrement impossible" };
  }
}

/**
 * Inscrit une adresse dans la liste d'attente côté serveur.
 *
 * Le navigateur n'est plus la source de vérité : l'e-mail est normalisé et
 * validé par la RPC `join_waitlist`, qui retourne `true` pour un nouvel
 * enregistrement comme pour un doublon. Toute erreur est propagée afin que
 * l'UI n'affiche pas une confirmation mensongère.
 */
export async function joinWaitlist(email: string): Promise<void> {
  const client = supabase as unknown as {
    rpc: (
      name: string,
      args: { p_email: string },
    ) => Promise<{ data: unknown; error: { message: string } | null }>;
  };
  const { data, error } = await client.rpc("join_waitlist", { p_email: email });
  if (error) throw new Error(error.message || "Enregistrement impossible");
  if (data !== true) throw new Error("Enregistrement impossible");
}

/**
 * Demande la confirmation d'inscription à l'Edge Function dédiée.
 *
 * Le navigateur n'envoie QUE l'adresse : destinataire, objet et HTML sont
 * résolus côté serveur. L'Edge Function vérifie elle-même que l'adresse est
 * inscrite, applique une limite de débit et utilise une clé d'idempotence.
 */
export async function sendWaitlistWelcome(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized)) {
    throw new Error("email_invalide");
  }
  await invokeEdge<{ success: boolean }>("waitlist-welcome", { email: normalized });
}

/**
 * Parcours complet : persistance puis e-mail de confirmation.
 *
 * Si l'e-mail échoue, l'inscription est tout de même enregistrée mais on ne
 * n'affiche pas de succès : l'UI doit proposer un nouvel essai, sans jamais
 * prétendre que le message a été envoyé.
 */
export async function subscribeToWaitlist(email: string): Promise<void> {
  await joinWaitlist(email);
  try {
    await sendWaitlistWelcome(email);
  } catch {
    throw new Error("EMAIL_CONFIRMATION_FAILED");
  }
}

/** Le mode bêta n'est accordé qu'à un administrateur réellement connecté. */
export function hasBetaBypass(isAdmin: boolean): boolean {
  if (!isAdmin) {
    try {
      sessionStorage.removeItem(WAITLIST_BETA_SESSION_KEY);
    } catch {
      // stockage indisponible
    }
    return false;
  }
  try {
    return sessionStorage.getItem(WAITLIST_BETA_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}
