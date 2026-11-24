import Stripe from "stripe";
import { env } from "../../config/env.js";
import { PaymentError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import { resolveAmount, type CheckoutFlow } from "./catalog.js";

let stripe: Stripe | null = null;
function getStripe(): Stripe {
  if (!stripe) {
    if (!env.STRIPE_SECRET_KEY) throw new PaymentError("Stripe non configuré");
    stripe = new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: "2025-02-24.acacia" });
  }
  return stripe;
}

/** Price IDs de la liste blanche serveur (jamais fournis par le navigateur). */
const PLAN_PRICE_IDS: Record<string, string | undefined> = {
  starter: env.STRIPE_STARTER_PRICE_ID,
  pro: env.STRIPE_PRO_PRICE_ID,
  enterprise: env.STRIPE_ENTERPRISE_PRICE_ID,
};

export function planForPriceId(priceId: string): string | null {
  for (const [plan, id] of Object.entries(PLAN_PRICE_IDS)) {
    if (id && id === priceId) return plan;
  }
  return null;
}

export const stripeService = {
  /**
   * Session d'abonnement. Le priceId vient de la liste blanche serveur et les
   * URLs de retour de PUBLIC_APP_URL : aucun paramètre de paiement n'est
   * accepté depuis le corps de requête.
   */
  async createCheckoutSession(params: {
    plan: "starter" | "pro" | "enterprise";
    billing: "monthly" | "yearly";
    customerId?: string;
    userId: string;
    email: string;
  }) {
    const priceId = PLAN_PRICE_IDS[params.plan];
    if (!priceId) throw new PaymentError("Plan indisponible");
    const s = getStripe();
    const origin = env.PUBLIC_APP_URL.replace(/\/$/, "");
    const session = await s.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      customer: params.customerId,
      customer_email: params.customerId ? undefined : params.email,
      client_reference_id: params.userId,
      // métadonnées écrites par le serveur : source de vérité pour le webhook.
      metadata: { user_id: params.userId, plan: params.plan },
      subscription_data: { metadata: { user_id: params.userId, plan: params.plan } },
      success_url: `${origin}/plan-checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pricing`,
    });
    return { url: session.url, sessionId: session.id };
  },

  /**
   * PaymentIntent : le montant est résolu côté serveur depuis le catalogue.
   * `metadata` n'est fusionné qu'après l'identité, qui ne peut donc pas être
   * écrasée par le client.
   */
  async createPaymentIntent(params: {
    flow: CheckoutFlow;
    productId: string;
    userId: string;
  }) {
    const amountEur = resolveAmount(params.flow, params.productId);
    const s = getStripe();
    const intent = await s.paymentIntents.create({
      amount: Math.round(amountEur * 100),
      currency: "eur",
      metadata: {
        user_id: params.userId,
        flow: params.flow,
        product_id: params.productId,
      },
    });
    return { clientSecret: intent.client_secret, intentId: intent.id, amount: amountEur };
  },

  /**
   * Relit un PaymentIntent depuis Stripe (source de vérité) avant toute
   * délivrance de droits : le statut, le montant, la devise et les métadonnées
   * d'identité sont vérifiés côté serveur, jamais acceptés du navigateur.
   */
  async retrievePaymentIntent(intentId: string): Promise<{
    id: string;
    status: string;
    amount: number;
    currency: string;
    metadata: Record<string, string> | null;
  }> {
    const s = getStripe();
    const pi = await s.paymentIntents.retrieve(intentId);
    return {
      id: pi.id,
      status: pi.status,
      amount: pi.amount,
      currency: pi.currency,
      metadata: pi.metadata ?? null,
    };
  },

  /** Price ID réel d'un abonnement, pour dériver le plan depuis Stripe. */
  async retrieveSubscriptionPriceId(subscriptionId: string): Promise<string | null> {
    const s = getStripe();
    const sub = await s.subscriptions.retrieve(subscriptionId);
    return sub.items.data[0]?.price?.id ?? null;
  },

  /**
   * Le corps brut (Buffer) produit par express.raw doit être vérifié tel quel :
   * JSON.stringify(req.body) casserait la signature Stripe.
   */
  async handleWebhook(body: Buffer, signature: string) {
    const s = getStripe();
    if (!env.STRIPE_WEBHOOK_SECRET) throw new PaymentError("Webhook secret non configuré");
    let event: Stripe.Event;
    try {
      event = s.webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET);
    } catch {
      throw new PaymentError("Signature webhook invalide");
    }
    logger.info(`Stripe webhook: ${event.type}`);
    return event;
  },
};
