/**
 * Accès anticipé : 35 € payés une seule fois, puis -60 % sur les abonnements
 * mensuels souscrits après cet achat.
 *
 * L'éligibilité n'est plus décidée par le navigateur : elle est lue depuis la
 * RPC `get_early_access_status`, alimentée par un PaymentIntent Stripe confirmé
 * côté serveur. Le cache ci-dessous sert uniquement à éviter un aller-retour
 * par rendu ; il ne peut pas accorder la remise à un utilisateur non éligible.
 */
import { supabase } from "./supabase";

export const EARLY_ACCESS_PRODUCT_ID = "early_access";
export const EARLY_ACCESS_PRICE_EUR = 35;
/** -60 % : on ne paie plus que 40 % du prix mensuel initial. */
export const EARLY_ACCESS_DISCOUNT_RATE = 0.6;

export const EARLY_ACCESS_SESSION_KEY = "bf_early_access_session";
export const EARLY_ACCESS_STATUS_EVENT = "bf:early-access-status";

export type EarlyAccessStatus = {
  granted: boolean;
  grantedAt: string | null;
  reference: string | null;
};

const EMPTY_STATUS: EarlyAccessStatus = { granted: false, grantedAt: null, reference: null };
const statusCache = new Map<string, EarlyAccessStatus>();

type StatusRow = { granted?: boolean; granted_at?: string | null; reference?: string | null };

/** Lecture synchrone du dernier statut serveur connu. */
export function hasEarlyAccess(userId: string | null | undefined): boolean {
  if (!userId) return false;
  return statusCache.get(userId)?.granted === true;
}

/** Identité Supabase courante, publiée par le composant de synchronisation. */
let currentAuthUserId: string | null = null;

export function setCurrentAuthUserId(userId: string | null): void {
  currentAuthUserId = userId;
}

/**
 * Gate d'accès : consulte le cache avec strictement la même identité que celle
 * utilisée par la RPC serveur. Un identifiant local périmé ne peut donc pas
 * accorder la remise ou contourner la liste d'attente.
 */
export function hasEarlyAccessForCurrentAuthUser(): boolean {
  return hasEarlyAccess(currentAuthUserId);
}

export function getEarlyAccessGrantedAt(userId: string | null | undefined): string | null {
  if (!userId) return null;
  return statusCache.get(userId)?.grantedAt ?? null;
}

export function getEarlyAccessReference(userId: string | null | undefined): string | null {
  if (!userId) return null;
  return statusCache.get(userId)?.reference ?? null;
}

function notifyStatusChange(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(EARLY_ACCESS_STATUS_EVENT));
  } catch {
    // Événements indisponibles : le prochain rendu relira le cache.
  }
}

/** Applique un statut vérifié (RPC ou confirmation de paiement). */
export function applyEarlyAccessStatus(
  userId: string | null | undefined,
  status: EarlyAccessStatus,
): void {
  if (!userId) return;
  statusCache.set(userId, status);
  if (status.granted) markEarlyAccessSession();
  notifyStatusChange();
}

/** Efface le cache local : utilisé à la déconnexion et dans les tests. */
export function clearEarlyAccessCache(): void {
  statusCache.clear();
  notifyStatusChange();
}

/**
 * Interroge la source de vérité serveur. Aucune écriture locale ne peut
 * accorder la remise : en cas d'erreur, le statut reste non accordé.
 */
export async function refreshEarlyAccessStatus(
  userId: string | null | undefined,
): Promise<EarlyAccessStatus> {
  if (!userId) return EMPTY_STATUS;
  const client = supabase as unknown as {
    rpc: (name: string) => Promise<{ data: unknown; error: { message: string } | null }>;
  };
  try {
    const { data, error } = await client.rpc("get_early_access_status");
    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as StatusRow | null;
    const status: EarlyAccessStatus = {
      granted: row?.granted === true,
      grantedAt: typeof row?.granted_at === "string" ? row.granted_at : null,
      reference: typeof row?.reference === "string" ? row.reference : null,
    };
    statusCache.set(userId, status);
    if (status.granted) markEarlyAccessSession();
    notifyStatusChange();
    return status;
  } catch {
    const previous = statusCache.get(userId) ?? EMPTY_STATUS;
    // Une panne réseau ne révoque pas un achat déjà confirmé, mais n'en crée pas.
    return previous;
  }
}

export function markEarlyAccessSession(): void {
  try {
    sessionStorage.setItem(EARLY_ACCESS_SESSION_KEY, "1");
  } catch {
    // Session indisponible : le statut serveur reste la source de vérité.
  }
}

export function hasEarlyAccessSession(): boolean {
  try {
    return sessionStorage.getItem(EARLY_ACCESS_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

/* ─── Parcours isolé « offre seule » ────────────────────────────────────────
 * Une fois l'offre ouverte, aucun lien ne doit mener au reste du site.
 * Le marqueur vit dans la session : un nouvel onglet n'hérite pas du parcours.
 */
export const EARLY_ACCESS_FOCUS_KEY = "bf_early_access_focus";
export const EARLY_ACCESS_FOCUS_EVENT = "bf:early-access-focus";
export const EARLY_ACCESS_FOCUS_PATH = "/acces-anticipe";
export const EARLY_ACCESS_CHECKOUT_PATH = `/plan-checkout/${EARLY_ACCESS_PRODUCT_ID}`;

function notifyFocusChange(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(EARLY_ACCESS_FOCUS_EVENT));
  } catch {
    // Événements indisponibles : la lecture du stockage reste la source de vérité.
  }
}

export function enterEarlyAccessFocus(): void {
  try {
    sessionStorage.setItem(EARLY_ACCESS_FOCUS_KEY, "1");
  } catch {
    // Session indisponible : le parcours restera simple page, sans garde-fou.
  }
  notifyFocusChange();
}

export function exitEarlyAccessFocus(): void {
  try {
    sessionStorage.removeItem(EARLY_ACCESS_FOCUS_KEY);
  } catch {
    // Session indisponible : rien à nettoyer.
  }
  notifyFocusChange();
}

export function isEarlyAccessFocusActive(): boolean {
  try {
    return sessionStorage.getItem(EARLY_ACCESS_FOCUS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Routes autorisées dans le parcours : l'offre, son checkout, et l'étape
 * d'authentification nécessaire pour payer (le retour se fait via `?next=`).
 */
export function isEarlyAccessRoute(pathname: string): boolean {
  return (
    pathname === EARLY_ACCESS_FOCUS_PATH ||
    pathname === EARLY_ACCESS_CHECKOUT_PATH ||
    pathname === "/login" ||
    pathname === "/register"
  );
}

/**
 * Destination après création de compte.
 *
 * Tant que la liste d'attente est active, le dashboard reste fermé : dans le
 * parcours anticipé, un nouvel utilisateur doit revenir à l'offre plutôt qu'au
 * checkout, qu'il n'a pas encore les moyens d'utiliser (achat en attente).
 * Hors de ce parcours, la destination habituelle est conservée.
 */
export function postSignUpPath(options: {
  betaActive: boolean;
  focusActive: boolean;
  nextPath: string;
}): string {
  return options.betaActive && options.focusActive ? EARLY_ACCESS_FOCUS_PATH : options.nextPath;
}

/** Prix mensuel après remise, arrondi au centime. */
export function discountedMonthlyPrice(monthlyPriceEur: number): number {
  return Math.round(monthlyPriceEur * (1 - EARLY_ACCESS_DISCOUNT_RATE) * 100) / 100;
}

/** Les packs à vie restent au prix initial. */
export function monthlyPriceFor(monthlyPriceEur: number, eligible: boolean): number {
  return eligible ? discountedMonthlyPrice(monthlyPriceEur) : monthlyPriceEur;
}

/** Point d'entrée unique : la remise ne s'applique jamais au prix annuel. */
export function planPriceFor(
  monthlyPriceEur: number,
  yearlyPriceEur: number,
  isYearly: boolean,
  eligible: boolean,
): number {
  return isYearly ? yearlyPriceEur : monthlyPriceFor(monthlyPriceEur, eligible);
}
