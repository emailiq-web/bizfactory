import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import Stripe from "npm:stripe@14.25.0";
import { z } from "npm:zod@4.4.3";
import { createServiceClient, handleOptions, errorResponse, HttpError, jsonResponse, requireMethod } from "../_shared/security.ts";
import { priceLine, shippingFee } from "../_shared/conversion.ts";
import {
  canVerifyStripeReceipt,
  expectedSessionPrefix,
  paymentModeMatches,
  stripeKeyMode,
} from "../_shared/payment_mode.ts";

const requestSchema = z.object({
  storeId: z.string().uuid(),
  items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(10000) })).min(1).max(90),
  customer: z.object({ name: z.string().trim().min(1).max(160), email: z.string().trim().email().max(254), address: z.string().max(1000) }),
  idempotencyKey: z.string().min(16).max(128),
  mode: z.enum(["test", "live"]).default("test"),
  expectedTotal: z.number().nonnegative().optional(),
  expectedCurrency: z.string().length(3).optional(),
});
function reject(message: string): never { throw new HttpError(409, "checkout_changed", message); }
async function digest(input: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}

serve(async req => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;
  try {
    requireMethod(req, "POST");
    const payload = await req.json().catch(() => null);
    if (payload?.action === "receipt") {
      const receipt = z.object({ storeId: z.string().uuid(), session: z.string().regex(/^cs_(test|live)_[a-zA-Z0-9]{20,200}$/) }).safeParse(payload);
      if (!receipt.success) throw new HttpError(400, "invalid_receipt", "Référence de paiement invalide.");
      // Un reçu n'est une preuve que si Stripe lui-même confirme le paiement :
      // la ligne de commande seule (ou une URL de paiement) ne suffit jamais.
      const rawSecret = Deno.env.get("STRIPE_SECRET_KEY");
      const keyMode = stripeKeyMode(rawSecret);
      if (!canVerifyStripeReceipt(keyMode)) throw new HttpError(503, "payment_mode", "La confirmation Stripe n'est pas disponible.");
      const prefix = expectedSessionPrefix(keyMode);
      if (!prefix || !receipt.data.session.startsWith(prefix)) {
        throw new HttpError(409, "payment_mode", "La session ne correspond pas au mode de paiement configuré.");
      }
      const stripe = new Stripe((rawSecret || "").trim(), { apiVersion: "2023-10-16", httpClient: Stripe.createFetchHttpClient() });
      const remote = await stripe.checkout.sessions.retrieve(receipt.data.session);
      if (remote.id !== receipt.data.session
        || remote.metadata?.bizfactory_flow !== "store_order"
        || remote.metadata?.store_id !== receipt.data.storeId
        || remote.livemode !== (keyMode === "live")
        || (remote.payment_status !== "paid" && remote.payment_status !== "no_payment_required")) {
        throw new HttpError(409, "payment_unverified", "Le paiement n'est pas confirmé par Stripe.");
      }
      const { data, error } = await createServiceClient().from("orders")
        .select("id,total,order_currency,payment_status,conversion_session_id")
        .eq("store_id", receipt.data.storeId).eq("conversion_session_id", receipt.data.session).maybeSingle();
      if (error) throw error;
      if (!data) throw new HttpError(404, "unknown_receipt", "Commande introuvable.");
      if (data.payment_status !== "paid" || data.conversion_session_id !== receipt.data.session) {
        throw new HttpError(409, "payment_unverified", "Le paiement n'est pas confirmé.");
      }
      const factor = data.order_currency.toUpperCase() === "JPY" ? 1 : 100;
      if (remote.amount_total !== Math.round(Number(data.total) * factor)
        || remote.currency?.toLowerCase() !== data.order_currency.toLowerCase()) {
        throw new HttpError(409, "payment_unverified", "Le montant confirmé ne correspond pas à la commande.");
      }
      return jsonResponse(data);
    }
    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) throw new HttpError(400, "invalid_cart", "Vérifie ton panier et tes coordonnées.");
    const { storeId, items, customer, idempotencyKey, mode, expectedTotal, expectedCurrency } = parsed.data;
    const sorted = [...items].sort((a, b) => a.productId.localeCompare(b.productId));
    if (new Set(sorted.map(i => i.productId)).size !== sorted.length) reject("Article en double dans le panier.");
    const db = createServiceClient();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rate = await db.rpc("consume_public_rate_limit", { p_client_key: await digest("checkout:" + ip), p_limit: 30 });
    if (rate.error) throw rate.error;
    if (!rate.data?.allowed) throw new HttpError(429, "rate_limited", "Réessaie dans une minute.");
    const rawSecret = Deno.env.get("STRIPE_SECRET_KEY");
    const keyMode = stripeKeyMode(rawSecret);
    if (!paymentModeMatches(keyMode, mode)) {
      throw new HttpError(503, "payment_mode", "Le mode de paiement de la boutique doit être vérifié.");
    }
    const stripe = keyMode === "demo" ? null
      : new Stripe((rawSecret || "").trim(), { apiVersion: "2023-10-16", httpClient: Stripe.createFetchHttpClient() });
    const fingerprint = await digest(JSON.stringify([storeId, sorted, customer, mode, expectedTotal, expectedCurrency]));
    const key = await digest(storeId + ":" + idempotencyKey);
    const prior = await db.from("orders").select("id,total,status,payment_status,checkout_fingerprint,conversion_session_id").eq("idempotency_key", key).maybeSingle();
    if (prior.error) throw prior.error;
    if (prior.data) {
      const order = prior.data;
      if (order.checkout_fingerprint !== fingerprint) reject("Le panier a changé. Confirme la nouvelle commande.");
      if (order.status === "cancelled") reject("La réservation a expiré. Relance la commande.");
      if (stripe && order.conversion_session_id && order.payment_status !== "paid") {
        const session = await stripe.checkout.sessions.retrieve(order.conversion_session_id);
        if (session.status === "open" && session.url) return jsonResponse({ checkoutUrl: session.url });
        if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") reject("La session de paiement a expiré.");
        return jsonResponse({ order: { id: order.id, total: order.total }, pending: true });
      }
      return jsonResponse({ order: { id: order.id, total: order.total }, replayed: true });
    }

    const [shop, catalog, rules] = await Promise.all([
      db.from("stores").select("id,name,status,currency,subdomain,custom_domain,custom_domain_verified").eq("id", storeId).single(),
      db.from("products").select("id,name,price,stock,cost_price").eq("store_id", storeId).eq("status", "active").in("id", sorted.map(i => i.productId)),
      db.from("conversion_offers").select("*").eq("store_id", storeId).eq("published", true).order("created_at").order("id"),
    ]);
    if (catalog.error || rules.error) throw catalog.error || rules.error;
    if (shop.error || shop.data.status !== "active") reject("Cette boutique est indisponible.");
    const currency = (shop.data.currency || "EUR").toUpperCase();
    const factor = currency === "JPY" ? 1 : 100;
    const lines = sorted.map(item => {
      const product = catalog.data!.find(p => p.id === item.productId);
      if (!product || product.stock < item.quantity) reject("Le stock a changé. Vérifie les quantités.");
      const price = priceLine(product.id, Number(product.price), item.quantity, rules.data!, currency);
      return { product_id: product.id, product_name: product.name, quantity: item.quantity, unit_price: price.unit,
        total: price.total, cost_price: product.cost_price, offer_id: price.offer?.id || null,
        offer_title: price.offer?.title || null, discount: price.savings };
    });
    const subtotal = lines.reduce((n, l) => n + Math.round(l.total * factor), 0) / factor;
    const shipping = shippingFee(subtotal, currency);
    const total = Math.round((subtotal + shipping) * factor) / factor;
    if ((expectedTotal != null && Math.round(expectedTotal * factor) !== Math.round(total * factor))
      || (expectedCurrency && expectedCurrency.toUpperCase() !== currency)) reject("Le tarif a changé. Actualise le panier avant de confirmer.");

    let session: Stripe.Checkout.Session | null = null;
    if (stripe) {
      // Origine canonique fournie par le déploiement. Aucun domaine n'est
      // fabriqué : sans configuration explicite on refuse de construire une
      // URL de retour Stripe plutôt que d'inventer une adresse.
      const configuredBase = Deno.env.get("PUBLIC_APP_URL")?.trim() || "";
      if (!configuredBase) throw new HttpError(503, "app_url_missing", "L'URL publique de l'application n'est pas configurée.");
      let base: URL;
      try { base = new URL(configuredBase); }
      catch { throw new HttpError(503, "app_url_invalid", "L'URL publique de l'application est invalide."); }
      if (base.protocol !== "https:" && base.protocol !== "http:") throw new HttpError(503, "app_url_invalid", "L'URL publique de l'application doit être en http(s).");
      let origin = base.origin;
      const requested = req.headers.get("origin");
      if (requested) {
        let url: URL;
        try { url = new URL(requested); } catch { url = base; }
        if (url.origin === base.origin || (url.protocol === "https:" && (
          url.hostname === shop.data.subdomain + "." + base.hostname ||
          (shop.data.custom_domain_verified && url.hostname === shop.data.custom_domain)))) origin = url.origin;
      }
      const back = origin + "/checkout/" + storeId;
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = lines.map(l => ({
        quantity: l.quantity, price_data: { currency: currency.toLowerCase(), unit_amount: Math.round(l.unit_price * factor),
          product_data: { name: l.product_name } },
      }));
      if (shipping) lineItems.push({ quantity: 1, price_data: { currency: currency.toLowerCase(), unit_amount: Math.round(shipping * factor), product_data: { name: "Livraison" } } });
      session = await stripe.checkout.sessions.create({ mode: "payment", payment_method_types: ["card"], line_items: lineItems,
        customer_email: customer.email, metadata: { bizfactory_flow: "store_order", store_id: storeId },
        success_url: back + "?receipt={CHECKOUT_SESSION_ID}", cancel_url: back,
      }, { idempotencyKey: "store-" + key + "-" + fingerprint });
      if (!session.url || session.status !== "open") reject("La session a expiré. Recommence la commande.");
    }
    const result = await db.rpc("reserve_store_checkout", { p_store: storeId, p_key: key, p_fingerprint: fingerprint,
      p_customer: customer, p_lines: lines, p_shipping: shipping, p_currency: currency, p_session: session?.id || null });
    if (result.error) {
      if (result.error.code === "23505" || result.error.message.includes("Stock insuffisant")) reject("Commande modifiée ou stock insuffisant.");
      throw result.error;
    }
    return jsonResponse(session ? { checkoutUrl: session.url } : { order: { id: result.data, total }, paymentMode: "test" });
  } catch (err) { return errorResponse(err); }
});
