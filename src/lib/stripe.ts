// Import "pure" : l'entrée principale de @stripe/stripe-js précharge Stripe.js
// dès l'import du module. Sur un environnement sans clé publique, ce préchargement
// injecte un script bloqué par la CSP et affiche une erreur inutile. La variante
// pure ne charge Stripe.js que lorsque getStripe() est réellement appelé.
import { loadStripe } from "@stripe/stripe-js/pure";
import type { Stripe } from "@stripe/stripe-js";
import { invokeEdge } from "./edge";

const STRIPE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "";

let stripeInstance: Promise<Stripe | null> | null = null;

export function getStripe(): Promise<Stripe | null> {
  if (!stripeInstance) {
    stripeInstance = STRIPE_KEY ? loadStripe(STRIPE_KEY) : Promise.resolve(null);
  }
  return stripeInstance;
}

/** Vrai si une clé publique Stripe est configurée. Sinon, le paiement réel est indisponible. */
export function isStripeConfigured(): boolean {
  return Boolean(STRIPE_KEY.trim());
}

/** Vrai uniquement avec une clé de test Stripe : l'indicateur « Mode test » ne doit jamais être codé en dur. */
export function isStripeTestMode(): boolean {
  return STRIPE_KEY.trim().startsWith("pk_test_");
}

/** Montants de référence pour l'affichage. La source de vérité reste serveur. */
export const STRIPE_PLANS = {
  starter: { priceId: import.meta.env.VITE_STRIPE_STARTER_PRICE_ID || "price_starter_monthly", amount: 2900 },
  pro: { priceId: import.meta.env.VITE_STRIPE_PRO_PRICE_ID || "price_pro_monthly", amount: 7900 },
  enterprise: { priceId: import.meta.env.VITE_STRIPE_ENTERPRISE_PRICE_ID || "price_enterprise_monthly", amount: 19900 },
};

export type CheckoutFlow = "early_access" | "plan" | "pack";

export type CreatePaymentIntentResult = {
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
};

export type ConfirmPaymentResult = {
  status: "succeeded";
  licenseKey?: string;
  reference?: string | null;
  grantedAt?: string | null;
  earlyAccess?: boolean;
  amount: number;
};

/**
 * Crée une intention de paiement. Le montant n'est jamais envoyé : le serveur
 * le déduit du catalogue et de l'éligibilité confirmée en base.
 */
export function createPaymentIntent(
  flow: CheckoutFlow,
  productId: string,
): Promise<CreatePaymentIntentResult> {
  return invokeEdge<CreatePaymentIntentResult>("create-payment-intent", { flow, productId });
}

/** Confirme un paiement auprès de Stripe avant toute délivrance. */
export function confirmPayment(
  paymentIntentId: string,
): Promise<ConfirmPaymentResult> {
  return invokeEdge<ConfirmPaymentResult>("confirm-payment", { paymentIntentId });
}

/** Session Checkout abonnement : le priceId est validé par la liste blanche serveur. */
export function createCheckoutSession(plan: keyof typeof STRIPE_PLANS) {
  return invokeEdge<{ sessionId: string; url: string }>("stripe-checkout", {
    priceId: STRIPE_PLANS[plan].priceId,
  });
}
