/**
 * Configuration partagée de l'authentification.
 *
 * Aucune origine ni clé n'est codée en dur : tout vient de l'environnement.
 * La clé Turnstile est publique (site key) et peut donc vivre côté front ;
 * la clé secrète reste dans le dashboard Supabase (Captcha protection).
 */

/** Origine canonique du site (sans slash final), pilotée par VITE_SITE_URL. */
export function getSiteUrl(): string {
  const configured = import.meta.env.VITE_SITE_URL;
  if (typeof configured === "string" && configured.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  return typeof window !== "undefined" ? window.location.origin : "";
}

/** Clé publique Cloudflare Turnstile. Vide = captcha désactivé. */
export const TURNSTILE_SITE_KEY: string =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || "";

/** Le captcha n'est réel que si une site key est configurée ET vérifiée côté Supabase. */
export function isCaptchaEnabled(): boolean {
  return TURNSTILE_SITE_KEY.length > 0;
}

/** Destination OAuth : renvoie sur la page de callback locale. */
export function getOAuthRedirectTo(): string {
  const site = getSiteUrl();
  return site ? `${site}/auth/callback` : "";
}

/** Destination du lien de réinitialisation du mot de passe. */
export function getPasswordResetRedirectTo(): string {
  const site = getSiteUrl();
  return site ? `${site}/reset-password` : "";
}

/**
 * Valide une destination locale après authentification.
 * N'accepte que les chemins commençant par un seul « / » et refuse « // » et
 * « /\ » (équivalent pour certains navigateurs) pour éviter les open redirects.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}

const POST_AUTH_REDIRECT_KEY = "bf_auth_next";

/**
 * Conserve la destination voulue avant un redirect OAuth : le SDK quitte la page,
 * le `?next=` d'origine n'est donc plus disponible au retour dans /auth/callback.
 * Une valeur invalide est supprimée plutôt que conservée.
 */
export function setPostAuthRedirect(next: string | null | undefined): void {
  const safe = safeNextPath(next);
  try {
    if (safe) sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, safe);
    else sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
  } catch {
    // sessionStorage peut être indisponible (mode privé) : on perd juste la destination.
  }
}

/** Lit et consomme une seule fois la destination post-OAuth. */
export function consumePostAuthRedirect(): string | null {
  try {
    const raw = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY);
    sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    return safeNextPath(raw);
  } catch {
    return null;
  }
}

const POST_RESET_REDIRECT_KEY = "bf_reset_next";

/**
 * Conserve la destination voulue pendant une réinitialisation de mot de passe :
 * le lien envoyé par Supabase ouvre /reset-password sans le `?next=` d'origine.
 */
export function setPostResetRedirect(next: string | null | undefined): void {
  const safe = safeNextPath(next);
  try {
    if (safe) sessionStorage.setItem(POST_RESET_REDIRECT_KEY, safe);
    else sessionStorage.removeItem(POST_RESET_REDIRECT_KEY);
  } catch {
    // sessionStorage peut être indisponible : on perd juste la destination.
  }
}

/** Lit et consomme une seule fois la destination post-réinitialisation. */
export function consumePostResetRedirect(): string | null {
  try {
    const raw = sessionStorage.getItem(POST_RESET_REDIRECT_KEY);
    sessionStorage.removeItem(POST_RESET_REDIRECT_KEY);
    return safeNextPath(raw);
  } catch {
    return null;
  }
}

/** Règles de mot de passe, partagées entre inscription et réinitialisation. */
export function validatePassword(password: string): string | null {
  if (password.length < 8) return "Le mot de passe doit contenir au moins 8 caractères";
  if (!/[A-Z]/.test(password)) return "Le mot de passe doit contenir une majuscule";
  if (!/[0-9]/.test(password)) return "Le mot de passe doit contenir un chiffre";
  return null;
}
