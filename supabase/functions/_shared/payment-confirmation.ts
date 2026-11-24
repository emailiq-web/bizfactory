/**
 * Traitement idempotent d'un PaymentIntent Stripe réussi.
 *
 * Utilisé par les webhooks : le montant et les métadonnées sont revérifiés
 * côté serveur avant d'accorder l'accès anticipé ou de délivrer une licence.
 * Les intentions sans marqueur BizFactory sont ignorées (ventes boutique).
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

type CheckoutFlow = CheckoutInput["flow"];

function readFlow(value: string | undefined): CheckoutFlow | null {
  if (value === FLOW_EARLY_ACCESS || value === FLOW_PLAN || value === FLOW_PACK) {
    return value;
  }
  return null;
}

/** Retourne true lorsque l'événement a été consommé. */
export async function applyPaymentIntentConfirmation(
  event: Stripe.Event,
  service: SupabaseClient,
): Promise<boolean> {
  if (event.type !== "payment_intent.succeeded") return false;

  const pi = event.data.object as Stripe.PaymentIntent;
  const flow = readFlow(pi.metadata?.[FLOW_KEY]);
  if (!flow) return false; // paiement boutique ou événement étranger

  const userId = pi.metadata?.user_id || "";
  const productId = pi.metadata?.product_id || "";
  if (!userId || !productId) {
    throw new Error("invalid_metadata");
  }
  const eligible = await userHasEarlyAccess(service, userId);
  verifyPaymentIntent({
    flow,
    productId,
    userId,
    expectedAmount: expectedAmountCents(flow, productId, eligible),
    paymentIntent: pi,
  });

  if (flow === FLOW_EARLY_ACCESS) {
    const { error } = await service.rpc("grant_early_access", {
      p_payment_intent_id: pi.id,
      p_user_id: userId,
      p_amount_cents: pi.amount,
      p_currency: pi.currency,
    });
    if (error) throw new Error("grant_early_access_failed");
    return true;
  }

  const planLabel = PLAN_LABELS[productId];
  if (!planLabel) throw new Error("invalid_product");
  const { error } = await service.rpc("issue_payment_license", {
    p_payment_intent_id: pi.id,
    p_user_id: userId,
    p_plan: productId,
    p_plan_label: planLabel,
    p_amount_cents: pi.amount,
    p_is_lifetime: flow === FLOW_PACK,
  });
  if (error) throw new Error("issue_payment_license_failed");
  return true;
}
