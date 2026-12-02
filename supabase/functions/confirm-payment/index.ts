/**
 * Confirmation d'un paiement Stripe — endpoint authentifié.
 *
 * Le navigateur ne peut pas déclarer lui-même qu'un paiement a réussi :
 * cette fonction relit le PaymentIntent auprès de Stripe, vérifie le montant
 * et les métadonnées attendus, puis accorde l'éligibilité ou la licence via
 * une RPC service_role atomique. L'idempotence est portée par la base.
 */
import Stripe from "npm:stripe@14.25.0";
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient,
  enforceRateLimit,
  errorResponse,
  handleOptions,
  HttpError,
  jsonResponse,
  parseBody,
  requireMethod,
  requireUser,
} from "../_shared/security.ts";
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
} from "../_shared/checkout.ts";

const bodySchema = z.object({
  paymentIntentId: z.string().regex(/^pi_[A-Za-z0-9]+$/),
  productId: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).optional(),
});

type CheckoutFlow = CheckoutInput["flow"];

function getStripe(): Stripe {
  const key = (Deno.env.get("STRIPE_SECRET_KEY") || "").trim();
  if (!key.startsWith("sk_") || key.length < 24 || key.includes("...")) {
    throw new HttpError(503, "server_config", "Stripe non configuré");
  }
  return new Stripe(key, {
    apiVersion: "2023-10-16",
    httpClient: Stripe.createFetchHttpClient(),
  });
}

function readFlow(value: string | undefined): CheckoutFlow {
  if (value === FLOW_EARLY_ACCESS || value === FLOW_PLAN || value === FLOW_PACK) {
    return value;
  }
  throw new HttpError(400, "invalid_checkout", "Commande invalide");
}

function firstRow<T>(data: unknown): T | null {
  const row = Array.isArray(data) ? data[0] : data;
  return (row as T | null) ?? null;
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId } = await requireUser(req);
    const { paymentIntentId, productId: requestedProductId } = await parseBody(req, bodySchema);
    const service = createServiceClient();
    await enforceRateLimit(service, userId, "payment");

    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const flow = readFlow(paymentIntent.metadata?.[FLOW_KEY]);
    const productId = paymentIntent.metadata?.product_id || "";
    const ownerId = paymentIntent.metadata?.user_id || "";
    if (ownerId !== userId) {
      throw new HttpError(404, "not_found", "Paiement introuvable");
    }
    if (requestedProductId !== undefined && productId !== requestedProductId) {
      throw new HttpError(400, "invalid_checkout", "Ce paiement correspond à une autre offre");
    }

    const eligible = await userHasEarlyAccess(service, userId);
    const expectedAmount = expectedAmountCents(flow, productId, eligible);
    verifyPaymentIntent({
      flow,
      productId,
      userId,
      expectedAmount,
      paymentIntent,
    });

    if (flow === FLOW_EARLY_ACCESS) {
      const { data, error } = await service.rpc("grant_early_access", {
        p_payment_intent_id: paymentIntentId,
        p_user_id: userId,
        p_amount_cents: paymentIntent.amount,
        p_currency: paymentIntent.currency,
      });
      if (error) {
        console.error("[confirm-payment] grant_early_access failed", error.message);
        throw new HttpError(500, "confirmation_failed", "Confirmation impossible");
      }
      const grant = firstRow<{ reference: string; granted_at: string }>(data);
      if (!grant?.reference || !grant.granted_at) {
        throw new HttpError(500, "confirmation_failed", "Confirmation impossible");
      }
      return jsonResponse({
        status: "succeeded",
        productId,
        earlyAccess: true,
        reference: grant.reference,
        grantedAt: grant.granted_at,
        amount: paymentIntent.amount,
      });
    }

    const planLabel = PLAN_LABELS[productId];
    if (!planLabel) {
      throw new HttpError(400, "invalid_checkout", "Commande invalide");
    }
    const { data, error } = await service.rpc("issue_payment_license", {
      p_payment_intent_id: paymentIntentId,
      p_user_id: userId,
      p_plan: productId,
      p_plan_label: planLabel,
      p_amount_cents: paymentIntent.amount,
      p_is_lifetime: flow === FLOW_PACK,
    });
    if (error || typeof data !== "string") {
      console.error("[confirm-payment] issue_payment_license failed", error?.message);
      throw new HttpError(500, "confirmation_failed", "Confirmation impossible");
    }
    return jsonResponse({
      status: "succeeded",
      productId,
      licenseKey: data,
      reference: data,
      amount: paymentIntent.amount,
    });
  } catch (error) {
    if (error instanceof Error && [
      "payment_not_succeeded",
      "amount_mismatch",
      "currency_mismatch",
      "flow_mismatch",
      "product_mismatch",
      "identity_mismatch",
      "invalid_product",
    ].includes(error.message)) {
      return errorResponse(new HttpError(400, "invalid_checkout", "Commande invalide"));
    }
    return errorResponse(error);
  }
});
