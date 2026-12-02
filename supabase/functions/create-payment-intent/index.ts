/**
 * Création d'un PaymentIntent Stripe — version durcie.
 *
 * Le navigateur envoie uniquement un flow + un identifiant de produit.
 * Le montant, la devise et les métadonnées sont calculés côté serveur :
 * aucun montant arbitraire ni identité forgée n'est accepté.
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
  FLOW_KEY,
  userHasEarlyAccess,
} from "../_shared/checkout.ts";

const PRODUCT_ID = /^[a-z][a-z0-9_]{0,39}$/;

const bodySchema = z.object({
  // Les abonnements mensuels passent par Stripe Checkout, jamais par un paiement unique.
  flow: z.enum(["early_access", "pack"]),
  productId: z.string().regex(PRODUCT_ID),
});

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

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId } = await requireUser(req);
    const body = await parseBody(req, bodySchema);
    const service = createServiceClient();
    await enforceRateLimit(service, userId, "payment");

    const eligible = await userHasEarlyAccess(service, userId);
    const amount = expectedAmountCents(body.flow, body.productId, eligible);

    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: "eur",
      metadata: {
        user_id: userId,
        [FLOW_KEY]: body.flow,
        product_id: body.productId,
      },
      automatic_payment_methods: { enabled: true },
    });
    return jsonResponse({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      ["invalid_product", "early_access_lookup_failed"].includes(error.message)
    ) {
      return errorResponse(new HttpError(400, "invalid_checkout", "Commande invalide"));
    }
    return errorResponse(error);
  }
});
