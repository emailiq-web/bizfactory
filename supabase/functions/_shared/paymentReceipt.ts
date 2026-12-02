/**
 * Reçu de paiement émis UNIQUEMENT depuis un événement Stripe signé et revérifié.
 *
 * Garde-fous :
 * - aucun appel depuis le navigateur, aucun `checkoutUrl` comme preuve ;
 * - `livemode=true` exigé sur l'événement ET sur l'objet relu chez Stripe ;
 * - relecture Stripe de la session / de l'intention après réception ;
 * - montant, devise, statut et identité revérifiés côté serveur ;
 * - destinataire lu dans `orders.customer_email` ou `profiles.email`, jamais
 *   dans un champ libre du client ;
 * - clé d'idempotence déterministe dérivée de l'ID de paiement Stripe.
 */
import type Stripe from "npm:stripe@14.25.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.119.0";
import {
  expectedAmountCents,
  FLOW_EARLY_ACCESS,
  FLOW_KEY,
  FLOW_PACK,
  FLOW_PLAN,
  PLAN_LABELS,
  userHasEarlyAccess,
  verifyPaymentIntent,
  type CheckoutInput,
} from "./checkout.ts";
import { sendConfiguredEmail } from "./emailDelivery.ts";
import { selectEmailTemplate, type EmailDetails } from "./emailTemplates.ts";
import { HttpError } from "./security.ts";

type StripeReader = {
  checkout: {
    sessions: { retrieve: (id: string) => PromiseLike<Stripe.Checkout.Session> };
  };
  paymentIntents: { retrieve: (id: string) => PromiseLike<Stripe.PaymentIntent> };
};

type ReceiptDatabase = SupabaseClient;

type CheckoutFlow = CheckoutInput["flow"];

function readFlow(value: string | undefined): CheckoutFlow | null {
  if (value === FLOW_EARLY_ACCESS || value === FLOW_PLAN || value === FLOW_PACK) return value;
  return null;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Format accepté par le template figé : aucune chaîne libre n'est interpolée. */
function amountLabel(minor: number | null | undefined, currency: string | null | undefined): string {
  if (typeof minor !== "number" || !Number.isFinite(minor) || !currency) {
    throw new HttpError(409, "receipt_verification_failed", "Paiement incomplet");
  }
  const code = currency.toUpperCase();
  if (code === "JPY") return `${minor} JPY`;
  const value = (minor / 100).toFixed(2).replace(".", ",");
  return code === "EUR" ? `${value} €` : `${value} ${code}`;
}

async function deliverReceipt(
  service: ReceiptDatabase,
  recipientEmail: string,
  reference: string,
  details: EmailDetails,
): Promise<void> {
  const message = selectEmailTemplate("payment_receipt", {
    email: null,
    recipientEmail,
    details,
  });
  const { data: claim, error: claimError } = await service.rpc("claim_payment_receipt", {
    p_reference: reference,
  });
  if (claimError) throw new HttpError(503, "receipt_tracking_unavailable", "Suivi du reçu indisponible");
  if (claim === "sent") return;
  if (claim === "needs_review") throw new HttpError(503, "receipt_needs_review", "Reçu à vérifier manuellement");
  if (claim !== "claimed") throw new HttpError(503, "receipt_in_progress", "Envoi du reçu en cours");

  // Resend déduplique pendant 24 h. Le suivi persistant empêche aussi un
  // nouvel envoi après cette fenêtre si le reçu a déjà été accepté.
  const idempotencyKey = `bf-payment-${await sha256Hex(reference)}`;
  try {
    const result = await sendConfiguredEmail("payment_receipt", message, idempotencyKey);
    if (result.mock) throw new HttpError(503, "email_unavailable", "Envoi du reçu indisponible");
  } catch (error) {
    const { error: finishError } = await service.rpc("finish_payment_receipt", {
      p_reference: reference, p_accepted: false,
    });
    if (finishError) throw new HttpError(503, "receipt_tracking_unavailable", "Suivi du reçu indisponible");
    throw error;
  }
  const { data: finished, error: finishError } = await service.rpc("finish_payment_receipt", {
    p_reference: reference, p_accepted: true,
  });
  if (finishError || finished !== true) {
    throw new HttpError(503, "receipt_tracking_unavailable", "Suivi du reçu indisponible");
  }
}

async function sendStoreReceipt(
  event: Stripe.Event,
  service: ReceiptDatabase,
  stripe: StripeReader,
): Promise<boolean> {
  if (event.type !== "checkout.session.completed") return false;
  const fromEvent = event.data.object as Stripe.Checkout.Session;
  if (fromEvent.metadata?.bizfactory_flow !== "store_order") return false;
  if (!event.livemode || fromEvent.livemode !== true) return false;

  const session = await stripe.checkout.sessions.retrieve(fromEvent.id);
  if (
    session.id !== fromEvent.id ||
    session.livemode !== true ||
    session.payment_status !== "paid"
  ) {
    throw new HttpError(409, "receipt_verification_failed", "Paiement non vérifié");
  }

  const paymentId = typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent?.id;
  if (!paymentId) {
    throw new HttpError(409, "receipt_verification_failed", "Paiement non vérifié");
  }

  const { data: order, error } = await service
    .from("orders")
    .select("customer_email, total, order_currency, payment_status, stripe_payment_id")
    .eq("conversion_session_id", session.id)
    .maybeSingle();
  if (error || !order) {
    throw new HttpError(409, "receipt_verification_failed", "Commande non vérifiée");
  }
  if (order.payment_status !== "paid" || order.stripe_payment_id !== paymentId) {
    throw new HttpError(409, "receipt_verification_failed", "Commande non payée");
  }

  const factor = String(order.order_currency || "").toUpperCase() === "JPY" ? 1 : 100;
  const expectedMinor = Math.round(Number(order.total) * factor);
  if (
    !Number.isFinite(expectedMinor) ||
    expectedMinor !== session.amount_total ||
    String(order.order_currency || "").toLowerCase() !== String(session.currency || "").toLowerCase()
  ) {
    throw new HttpError(409, "receipt_verification_failed", "Montant incohérent");
  }

  await deliverReceipt(service, String(order.customer_email), paymentId, {
    reference: paymentId,
    amountLabel: amountLabel(session.amount_total, session.currency),
    productLabel: "Commande",
  });
  return true;
}

async function sendPaymentIntentReceipt(
  event: Stripe.Event,
  service: ReceiptDatabase,
  stripe: StripeReader,
): Promise<boolean> {
  if (event.type !== "payment_intent.succeeded") return false;
  const fromEvent = event.data.object as Stripe.PaymentIntent;
  const flow = readFlow(fromEvent.metadata?.[FLOW_KEY]);
  if (!flow) return false;
  if (!event.livemode || fromEvent.livemode !== true) return false;

  const pi = await stripe.paymentIntents.retrieve(fromEvent.id);
  if (pi.id !== fromEvent.id || pi.livemode !== true) {
    throw new HttpError(409, "receipt_verification_failed", "Paiement non vérifié");
  }

  const userId = fromEvent.metadata?.user_id || "";
  const productId = fromEvent.metadata?.product_id || "";
  if (!userId || !productId) {
    throw new HttpError(409, "receipt_verification_failed", "Métadonnées incomplètes");
  }
  if (pi.status !== "succeeded" || pi.amount_received !== pi.amount) {
    throw new HttpError(409, "receipt_verification_failed", "Paiement non vérifié");
  }
  if (
    pi.metadata?.user_id !== fromEvent.metadata?.user_id ||
    pi.metadata?.product_id !== fromEvent.metadata?.product_id ||
    pi.metadata?.[FLOW_KEY] !== fromEvent.metadata?.[FLOW_KEY]
  ) {
    throw new HttpError(409, "receipt_verification_failed", "Paiement non vérifié");
  }

  // Les métadonnées de l'événement signé servent d'attendu : l'objet relu doit
  // correspondre exactement, en plus du montant calculé côté serveur. Un
  // accès anticipé déjà accordé n'est pas une raison de refuser le reçu : le
  // rejeu Stripe reste idempotent par payment ID.
  const eligible = await userHasEarlyAccess(service, userId);
  verifyPaymentIntent({
    flow,
    productId,
    userId,
    expectedAmount: expectedAmountCents(flow, productId, eligible),
    paymentIntent: pi,
  });

  const { data: profile, error } = await service
    .from("profiles")
    .select("email")
    .eq("id", userId)
    .maybeSingle();
  if (error || !profile?.email) {
    throw new HttpError(409, "receipt_verification_failed", "Destinataire non vérifié");
  }

  const productLabel = flow === FLOW_EARLY_ACCESS ? "Accès anticipé" : PLAN_LABELS[productId];
  if (!productLabel) {
    throw new HttpError(409, "receipt_verification_failed", "Produit inconnu");
  }

  await deliverReceipt(service, String(profile.email), pi.id, {
    reference: pi.id,
    amountLabel: amountLabel(pi.amount, pi.currency),
    productLabel,
  });
  return true;
}

/** Retourne true lorsqu'un reçu a été remis à l'expéditeur vérifié. */
export async function sendVerifiedPaymentReceipt(
  event: Stripe.Event,
  service: ReceiptDatabase,
  stripe: StripeReader,
): Promise<boolean> {
  if (await sendStoreReceipt(event, service, stripe)) return true;
  return sendPaymentIntentReceipt(event, service, stripe);
}
