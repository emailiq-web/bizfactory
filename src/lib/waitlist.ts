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

/** Le serveur enregistre l'adresse puis demande l'envoi à Resend. */

/**
 * Échec de la seule partie « newsletter » : l'inscription à la liste d'attente
 * reste valide, mais le visiteur doit savoir pourquoi le second e-mail n'est
 * pas parti (quota, service momentanément indisponible, etc.).
 */
export type NewsletterOptInError = { code: string; message: string };

const NEWSLETTER_ERROR_MESSAGES: Record<string, string> = {
  rate_limited: "Trop de tentatives pour la newsletter. Réessayez dans une minute.",
  not_on_waitlist:
    "Votre inscription à la liste d'attente doit être confirmée avant l'envoi de la newsletter. Réessayez dans quelques instants.",
  invalid_request: "Vérifiez votre adresse e-mail.",
  email_unavailable:
    "L'e-mail de confirmation de la newsletter n'a pas pu être envoyé. Vous pouvez réessayer.",
  rate_unavailable:
    "Le service newsletter est momentanément indisponible. Réessayez dans un instant.",
  database_error:
    "Le service newsletter est momentanément indisponible. Réessayez dans un instant.",
};

/** Message actionnable : le détail brut du serveur n'est jamais affiché. */
export function newsletterErrorMessage(code?: string): string {
  return (
    (code ? NEWSLETTER_ERROR_MESSAGES[code] : undefined) ??
    "L'e-mail de confirmation de la newsletter n'a pas pu être envoyé. Vous pouvez réessayer."
  );
}

/** `EdgeError` porte un `code`; on le lit sans dépendre de son prototype. */
function edgeErrorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && code ? code : undefined;
}

export async function subscribeToWaitlist(
  email: string,
  newsletterOptIn = false,
): Promise<{
  confirmationAccepted: boolean;
  newsletterConfirmationAccepted?: boolean;
  newsletterError?: NewsletterOptInError;
}> {
  const result = await invokeEdge<{ registered: boolean; confirmationAccepted: boolean }>(
    "waitlist-welcome",
    { email: email.trim(), action: "subscribe" },
  );
  if (result?.registered !== true || typeof result.confirmationAccepted !== "boolean") {
    throw new Error("Enregistrement impossible");
  }
  const registration = { confirmationAccepted: result.confirmationAccepted };
  if (!newsletterOptIn) return registration;
  try {
    const newsletter = await invokeEdge<{ confirmationAccepted: boolean }>(
      "newsletter-optin", { email: email.trim(), action: "subscribe" },
    );
    return { ...registration, newsletterConfirmationAccepted: newsletter.confirmationAccepted === true };
  } catch (error) {
    // On ne perd jamais l'inscription, mais on remonte un motif exploitable :
    // « rien ne se passe » au clic sur « Réessayer » était le symptôme.
    const code = edgeErrorCode(error) ?? "edge_error";
    return {
      ...registration,
      newsletterConfirmationAccepted: false,
      newsletterError: { code, message: newsletterErrorMessage(code) },
    };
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
