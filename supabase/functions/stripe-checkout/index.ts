/**
 * Création d'une session Checkout abonnement — version durcie.
 *
 * Anciennement publique : priceId, userId, e-mail et URLs de retour venaient
 * du navigateur. Désormais : JWT vérifié, identité et e-mail lus en base,
 * priceId limité à la liste blanche configurée côté serveur, URLs de retour
 * construites depuis PUBLIC_APP_URL (aucune redirection ouverte).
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
import { resolvePlanFromPriceId, type StripePriceIds } from "../_shared/stripe_plans.ts";

const bodySchema = z.object({ priceId: z.string().min(1) });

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
    const { priceId } = await parseBody(req, bodySchema);
    await enforceRateLimit(createServiceClient(), userId, "payment");

    const priceIds: StripePriceIds = {
      starter: Deno.env.get("STRIPE_STARTER_PRICE_ID") || "",
      pro: Deno.env.get("STRIPE_PRO_PRICE_ID") || "",
      enterprise: Deno.env.get("STRIPE_ENTERPRISE_PRICE_ID") || "",
    };
    // Aucune valeur inconnue ne peut être envoyée à Stripe : liste blanche serveur.
    const plan = resolvePlanFromPriceId(priceId, priceIds);
    if (!plan) throw new HttpError(400, "invalid_price", "Offre inconnue");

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
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: profile.email,
      client_reference_id: userId,
      metadata: { user_id: userId, plan },
      success_url: `${origin}/settings?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pricing`,
      subscription_data: { metadata: { user_id: userId, plan } },
    });
    return jsonResponse({ sessionId: session.id, url: session.url });
  } catch (error) {
    return errorResponse(error);
  }
});
