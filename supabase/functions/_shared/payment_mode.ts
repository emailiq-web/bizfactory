/**
 * Mode de paiement déduit de la clé secrète Stripe.
 *
 * Une clé de test ne doit jamais être acceptée comme « live ». Ce module est
 * pur (aucun import Deno) : il est utilisé par les Edge Functions et testé
 * directement par Vitest.
 */

export type CheckoutMode = "test" | "live";
export type StripeKeyMode = "demo" | "test" | "live" | "invalid";

/** Détecte le mode réel de la clé. Une clé vide autorise seulement le mode démo local. */
export function stripeKeyMode(rawSecret: string | null | undefined): StripeKeyMode {
  const key = (rawSecret || "").trim();
  if (!key) return "demo";
  if (/^sk_live_[A-Za-z0-9]{16,}$/.test(key)) return "live";
  if (/^sk_test_[A-Za-z0-9]{16,}$/.test(key)) return "test";
  return "invalid";
}

/**
 * Un mode « live » exige une clé live. Le mode « test » accepte une clé de test
 * (session Stripe réelle en test) ou l'absence de clé (commande de démonstration).
 * Toute clé invalide ou tout décalage est refusé.
 */
export function paymentModeMatches(keyMode: StripeKeyMode, requested: CheckoutMode): boolean {
  if (keyMode === "invalid") return false;
  if (requested === "live") return keyMode === "live";
  return keyMode === "test" || keyMode === "demo";
}

/** Préfixe de session attendu pour vérifier le reçu côté serveur. */
export function expectedSessionPrefix(keyMode: StripeKeyMode): "cs_test_" | "cs_live_" | null {
  if (keyMode === "test") return "cs_test_";
  if (keyMode === "live") return "cs_live_";
  return null;
}

/** Un reçu n'est vérifiable que si une clé Stripe est réellement configurée. */
export function canVerifyStripeReceipt(keyMode: StripeKeyMode): boolean {
  return keyMode === "test" || keyMode === "live";
}
