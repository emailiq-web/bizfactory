/**
 * Création d'une session Checkout abonnement — version durcie.
 *
 * Le navigateur transmet un nom de plan fermé. L'ancien corps `{ priceId }`
 * reste accepté uniquement si ce prix figure dans la liste serveur. Identité,
 * remise, tarif récurrent et URLs sont établis côté serveur après vérification JWT.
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
  FLOW_PLAN,
  PLAN_LABELS,
  userHasEarlyAccess,
} from "../_shared/checkout.ts";
import { resolvePlanFromPriceId, type StripePriceIds } from "../_shared/stripe_plans.ts";

const bodySchema = z.union([
  z.object({ plan: z.enum(["starter", "pro", "enterprise"]) }).strict(),
  z.object({ priceId: z.string().min(1) }).strict(),
]);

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

function appOrigin(): string {
  const configured = Deno.env.get("PUBLIC_APP_URL")?.trim() || "";
  if (!configured) throw new HttpError(503, "app_url_missing", "URL publique non configurée");
  let base: URL;
  try { base = new URL(configured); }
  catch { throw new HttpError(503, "app_url_invalid", "URL publique invalide"); }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new HttpError(503, "app_url_invalid", "URL publique invalide");
  }
  return base.origin;
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, supabase } = await requireUser(req);
    const request = await parseBody(req, bodySchema);
    const legacyRequest = "priceId" in request;
    const configuredPrices: StripePriceIds = {
      starter: Deno.env.get("STRIPE_STARTER_PRICE_ID") || "",
      pro: Deno.env.get("STRIPE_PRO_PRICE_ID") || "",
      enterprise: Deno.env.get("STRIPE_ENTERPRISE_PRICE_ID") || "",
    };
    const plan = legacyRequest
      ? resolvePlanFromPriceId(request.priceId, configuredPrices)
      : request.plan;
    if (!plan) throw new HttpError(400, "invalid_price", "Offre inconnue");
    const service = createServiceClient();
    await enforceRateLimit(service, userId, "payment");

    const earlyAccess = await userHasEarlyAccess(service, userId);
    const amount = expectedAmountCents(FLOW_PLAN, plan, earlyAccess);

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("email")
      .eq("id", userId)
      .single();
    if (error || !profile?.email) throw new HttpError(500, "server_config", "Profil indisponible");

    const origin = appOrigin();
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{
        price_data: {
          currency: "eur",
          unit_amount: amount,
          recurring: { interval: "month" },
          product_data: { name: `BizFactory ${PLAN_LABELS[plan]}` },
        },
        quantity: 1,
      }],
      customer_email: profile.email,
      client_reference_id: userId,
      metadata: { user_id: userId, plan, early_access: String(earlyAccess) },
      success_url: legacyRequest
        ? `${origin}/settings?session_id={CHECKOUT_SESSION_ID}`
        : `${origin}/pricing?checkout=subscription_pending`,
      cancel_url: legacyRequest ? `${origin}/pricing` : `${origin}/plan-checkout/${plan}?checkout=cancelled`,
      subscription_data: { metadata: { user_id: userId, plan, early_access: String(earlyAccess) } },
    });
    return jsonResponse({ sessionId: session.id, url: session.url, amount });
  } catch (error) {
    return errorResponse(error);
  }
});
