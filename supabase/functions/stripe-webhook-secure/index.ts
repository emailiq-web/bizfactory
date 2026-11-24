/**
 * Webhook Stripe durci.
 *
 * - signature vérifiée avec le corps brut et un secret serveur obligatoire ;
 * - idempotence via `record_webhook_event` (rejouage = une seule écriture) ;
 * - plan déduit UNIQUEMENT du price Stripe configuré côté serveur : aucune
 *   métadonnée envoyée par le navigateur ne peut modifier un abonnement ;
 * - écritures atomiques via `sync_stripe_subscription` (service_role) ;
 * - erreurs génériques, aucun détail serveur renvoyé à l'appelant.
 */
import Stripe from "npm:stripe@14.25.0";
import { applyPaymentIntentConfirmation } from "../_shared/payment-confirmation.ts";
import { sendVerifiedPaymentReceipt } from "../_shared/paymentReceipt.ts";
import { applyStoreStripeEvent } from "../_shared/store-stripe-events.ts";
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import {
  mapSubscriptionStatus,
  resolvePlanFromPriceId,
  type StripePriceIds,
} from "../_shared/stripe_plans.ts";

const headers = { "Content-Type": "application/json" };

class WebhookError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function fail(error: unknown): Response {
  if (error instanceof WebhookError) {
    return reply({ error: { code: error.code, message: error.message } }, error.status);
  }
  console.error("[stripe-webhook] unexpected error", error);
  return reply({ error: { code: "internal_error", message: "Erreur interne" } }, 500);
}

function envPriceIds(): StripePriceIds {
  const ids: StripePriceIds = {
    starter: Deno.env.get("STRIPE_STARTER_PRICE_ID") || "",
    pro: Deno.env.get("STRIPE_PRO_PRICE_ID") || "",
    enterprise: Deno.env.get("STRIPE_ENTERPRISE_PRICE_ID") || "",
  };
  if (!ids.starter || !ids.pro || !ids.enterprise) {
    throw new WebhookError(503, "server_config", "Configuration Stripe incomplète");
  }
  return ids;
}

function serviceClient() {
  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !key) {
    throw new WebhookError(503, "server_config", "Configuration serveur incomplète");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

function priceIdFromSubscription(sub: {
  items?: { data?: Array<{ price?: { id?: string } }> };
}): string | null {
  return sub.items?.data?.[0]?.price?.id || null;
}

function toIso(seconds: number | null | undefined): string | null {
  return typeof seconds === "number" && Number.isFinite(seconds)
    ? new Date(seconds * 1000).toISOString()
    : null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: { "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, stripe-signature" },
    });
  }

  try {
    if (req.method !== "POST") {
      throw new WebhookError(405, "method_not_allowed", "Méthode non autorisée");
    }

    const apiKey = Deno.env.get("STRIPE_SECRET_KEY") || "";
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";
    if (!apiKey || !webhookSecret) {
      throw new WebhookError(503, "server_config", "Configuration Stripe incomplète");
    }

    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      throw new WebhookError(400, "invalid_signature", "Signature manquante");
    }
    const rawBody = await req.text();

    const stripe = new Stripe(apiKey, {
      apiVersion: "2023-10-16",
      httpClient: Stripe.createFetchHttpClient(),
    });

    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(
        rawBody,
        signature,
        webhookSecret,
        undefined,
        Stripe.createSubtleCryptoProvider(),
      );
    } catch {
      throw new WebhookError(400, "invalid_signature", "Signature invalide");
    }

    const service = serviceClient();
    // Enregistrer l'événement AVANT tout effet de bord, mais ne jamais
    // interrompre le traitement d'un rejeu : les RPC d'écriture sont déjà
    // idempotentes (finish_store_checkout, grant_early_access,
    // issue_payment_license, sync_stripe_subscription). Cela permet à un
    // événement dont le premier traitement a échoué d'être rejoué par Stripe
    // tout en empêchant un second envoi de reçu.
    const { data: isNew, error: idemError } = await service.rpc("record_webhook_event", {
      p_event_id: event.id,
      p_type: event.type,
    });
    if (idemError) {
      console.error("[stripe-webhook] idempotence rpc failed", idemError);
      throw new WebhookError(500, "server_config", "Idempotence indisponible");
    }
    const firstDelivery = isNew === true;

    const storeApplied = await applyStoreStripeEvent(event, service);
    const intentApplied = storeApplied ? false : await applyPaymentIntentConfirmation(event, service);

    const apply = async (args: {
      userId: string | null;
      subscriptionId: string;
      status: string;
      plan: string | null;
      customerId?: string | null;
      periodStart?: number | null;
      periodEnd?: number | null;
    }) => {
      const { data, error } = await service.rpc("sync_stripe_subscription", {
        p_user_id: args.userId,
        p_stripe_subscription_id: args.subscriptionId,
        p_status: args.status,
        p_plan: args.plan,
        p_stripe_customer_id: args.customerId ?? null,
        p_period_start: toIso(args.periodStart),
        p_period_end: toIso(args.periodEnd),
      });
      if (error) {
        console.error("[stripe-webhook] subscription rpc failed", error);
        throw new WebhookError(500, "server_config", "Écriture impossible");
      }
      return data as string | null;
    };

    if (!storeApplied && !intentApplied) switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const subscriptionId = typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id;
        if (!subscriptionId) break; // achat unique : pas de plan d'abonnement

        const priceIds = envPriceIds();
        const userId = session.client_reference_id || session.metadata?.user_id || null;
        if (!userId) break;

        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        const priceId = priceIdFromSubscription(subscription);
        const plan = resolvePlanFromPriceId(priceId, priceIds);
        if (!plan) {
          // Price inconnu : on ne devine jamais un plan.
          console.error("[stripe-webhook] unknown price id", priceId);
          break;
        }
        // Vérification de cohérence : l'identité doit être la même que celle
        // enregistrée sur l'abonnement Stripe lors de la création du checkout.
        const subscriptionUser = subscription.metadata?.user_id;
        if (subscriptionUser && subscriptionUser !== userId) {
          throw new WebhookError(400, "identity_mismatch", "Identité incohérente");
        }

        await apply({
          userId,
          subscriptionId,
          status: mapSubscriptionStatus(subscription.status),
          plan,
          customerId: typeof session.customer === "string" ? session.customer : session.customer?.id,
          periodStart: subscription.current_period_start,
          periodEnd: subscription.current_period_end,
        });
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const priceIds = envPriceIds();
        const plan = event.type === "customer.subscription.updated"
          ? resolvePlanFromPriceId(priceIdFromSubscription(subscription), priceIds)
          : null;
        if (event.type === "customer.subscription.updated" && !plan) {
          console.error("[stripe-webhook] unknown price id on update");
          break;
        }
        await apply({
          userId: subscription.metadata?.user_id || null,
          subscriptionId: subscription.id,
          status: mapSubscriptionStatus(subscription.status),
          plan,
          periodStart: subscription.current_period_start,
          periodEnd: subscription.current_period_end,
        });
        break;
      }
    }

    if (firstDelivery && (storeApplied || intentApplied)) {
      await sendVerifiedPaymentReceipt(event, service, stripe);
    }

    return reply({ received: true, duplicate: !firstDelivery });
  } catch (error) {
    return fail(error);
  }
});
