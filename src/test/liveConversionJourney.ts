import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  assertSingleOrder,
  expectedOrderTotals,
  isStripeTestSession,
  verifyPaidOrder,
  type ExpectedOrder,
  type PaidOrder,
} from "../lib/conversionProof";

/**
 * Parcours « description produit → première commande payée » exécuté contre une
 * BASE DE TEST et des functions déployées, avec une clé Stripe de TEST.
 *
 * Ce helper ne simule rien et ne déduit jamais le succès d'une réponse HTTP :
 * la commande est **lue dans la base de test** (une seule ligne pour la clé
 * d'idempotence), avec `payment_status='paid'`, le montant calculé par
 * `place-order`, la devise et — en chemin Stripe — le reçu relié à la session
 * `cs_test_`. Il n'est appelé que par le test E2E protégé par
 * `VITE_E2E_BASE_URL` + `VITE_E2E_STRIPE_TEST_KEY` (voir
 * `conversionJourney.test.tsx`). Sans accès, il n'est jamais chargé.
 *
 * Variables requises (aucune valeur par défaut, aucun secret écrit ici) :
 *   VITE_E2E_BASE_URL, VITE_E2E_STRIPE_TEST_KEY, VITE_E2E_SUPABASE_URL,
 *   VITE_E2E_SUPABASE_ANON_KEY, VITE_E2E_TEST_EMAIL, VITE_E2E_TEST_PASSWORD.
 *   La clé est TOUJOURS `sk_test_` et le champ `mode` envoyé à `place-order` est
 *   TOUJOURS `"test"` : ce helper ne manipule jamais d'argent réel. Le choix
 *   entre commande locale immédiate et session Stripe de test est fait par le
 *   SERVEUR selon la présence de `STRIPE_SECRET_KEY` : c'est la présence de
 *   `checkoutUrl` dans la réponse qui le révèle, jamais un indicateur client.
 *   `VITE_E2E_PAYMENT_MODE` est obsolète ; une valeur `live` est refusée (elle
 *   exigerait `sk_live_` côté serveur et renverrait `503 payment_mode` ici).
 *   VITE_E2E_PAID_TIMEOUT_MS (optionnel, 180000 par défaut) : délai d'attente du
 *   statut `paid` en base après finalisation manuelle dans Checkout.
 *   Voir docs/CONVERSION_JOURNEY.md pour le détail des preuves et des durées.
 */
export type LiveConversionReport = {
  storefrontReachable: boolean;
  orderConfirmed: boolean;
  stockDecremented: boolean;
  replayedWithoutSecondOrder: boolean;
  timeToPublicLinkMs: number;
  timeToConfirmedOrderMs: number;
  paymentMode: "stripe_test" | "local_test";
  paidOrderId: string;
  paidTotal: number;
  expectedTotal: number;
  paidCurrency: string;
};

type CatalogResult = {
  store: { id: string; subdomain: string };
  products: { id: string }[];
};

type CheckoutResponse = {
  order?: { id: string; total?: number | string };
  checkoutUrl?: string;
  replayed?: boolean;
  pending?: boolean;
};

function env(name: string): string {
  const value = (import.meta.env as Record<string, string | undefined>)[name];
  if (!value) throw new Error(`E2E : variable d'environnement absente : ${name}`);
  return value;
}

/** Même empreinte que `place-order` : SHA-256 de `storeId + ':' + idempotencyKey`. */
function idempotencyHash(storeId: string, idempotencyKey: string): string {
  return createHash("sha256").update(`${storeId}:${idempotencyKey}`, "utf8").digest("hex");
}

/** Attente bornée du webhook, sans jamais soumettre le formulaire Stripe à la place de l'acheteur. */
const paidTimeoutMs = (() => {
  const raw = (import.meta.env as Record<string, string | undefined>).VITE_E2E_PAID_TIMEOUT_MS;
  const parsed = raw ? Number(raw) : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 1000 ? parsed : 180_000;
})();
const POLL_INTERVAL_MS = 2_000;

/**
 * En chemin Stripe, le paiement est finalisé par l'acheteur dans la page
 * Checkout : la session a initialement `payment_intent: null`. On relit donc
 * la commande en base jusqu'à `payment_status='paid'` (webhook traité), puis
 * on vérifie montant, devise et session. Un dépassement échoue explicitement
 * en rappelant l'URL à finaliser : l'URL de paiement seule n'est jamais une
 * preuve et aucun succès n'est déduit d'une réponse HTTP.
 */
async function waitForPaidOrder(
  readOrder: () => PromiseLike<{ data: unknown; error: unknown }>,
  expected: ExpectedOrder,
  sessionId: string,
  checkoutUrl: string,
): Promise<PaidOrder> {
  const deadline = Date.now() + paidTimeoutMs;
  let observed: PaidOrder | undefined;
  do {
    const { data, error } = await readOrder();
    if (error) throw error;
    const order = assertSingleOrder(data as PaidOrder[] | null);
    observed = order;
    if (order.payment_status === "paid") {
      verifyPaidOrder(order, expected, sessionId);
      return order;
    }
    if (Date.now() >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  } while (Date.now() < deadline);
  throw new Error(
    `E2E : commande ${observed?.id ?? "?"} encore "${observed?.payment_status ?? "?"}" ` +
    `après ${paidTimeoutMs} ms. Finalise le paiement de test dans la page Checkout ` +
    `Stripe (${checkoutUrl}) avant la fin de l'attente, ou augmente ` +
    `VITE_E2E_PAID_TIMEOUT_MS. Le helper ne reprend pas une session expirée : ` +
    `le relancer créerait une autre commande. L'URL de paiement seule n'est pas une preuve.`,
  );
}

export async function runLiveConversionJourney(): Promise<LiveConversionReport> {
  // Le chronomètre couvre le parcours annoncé (« une boutique prête à vendre
  // en 5 minutes ») : il démarre avant la connexion vendeur et avant la
  // description du catalogue (le brief), pas seulement avant l'appel RPC.
  const started = Date.now();
  const suffix = String(started);

  const baseUrl = env("VITE_E2E_BASE_URL").replace(/\/$/, "");
  const stripeTestKey = env("VITE_E2E_STRIPE_TEST_KEY");
  const supabaseUrl = env("VITE_E2E_SUPABASE_URL");
  const anonKey = env("VITE_E2E_SUPABASE_ANON_KEY");
  const email = env("VITE_E2E_TEST_EMAIL");
  const password = env("VITE_E2E_TEST_PASSWORD");
  const staleMode = (import.meta.env as Record<string, string | undefined>).VITE_E2E_PAYMENT_MODE;
  if (staleMode && staleMode !== "test") {
    throw new Error("E2E : VITE_E2E_PAYMENT_MODE est obsolète ; le parcours est toujours en mode test (sk_test_).");
  }
  const mode = "test" as const;
  if (!/^sk_test_/.test(stripeTestKey)) throw new Error("E2E : la clé Stripe doit être une clé de test (sk_test_).");

  // Session vendeur : connecté, propriétaire de la boutique.
  const client = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;

  // 1. Catalogue atomique (même RPC que le parcours réel).
  const { data: saved, error: saveError } = await client.rpc("save_store_catalog", {
    p_idempotency_key: `e2e-catalog-${suffix}`,
    p_store: { name: `Boutique E2E ${suffix}`, tagline: "Parcours de vérification", niche: "Test" },
    p_products: [{ name: "Produit E2E", price: 10, stock: 5 }],
  });
  if (saveError) throw saveError;
  const catalog = saved as CatalogResult | null;
  const productId = catalog?.products?.[0]?.id;
  if (!catalog?.store?.id || !productId) {
    throw new Error("E2E : catalogue incomplet renvoyé par save_store_catalog.");
  }

  // 2. Publication vérifiée (même RPC que le parcours réel).
  const { error: publishError } = await client.rpc("publish_store_catalog", { p_store_id: catalog.store.id });
  if (publishError) throw publishError;

  // 3. Lecture publique réelle, avec les droits anon : la vitrine doit être lisible.
  const publicClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: storefront, error: storefrontError } = await publicClient.rpc("get_public_storefront", {
    p_subdomain: catalog.store.subdomain,
  });
  if (storefrontError) throw storefrontError;
  const storefrontReachable = Boolean((storefront as { store?: unknown } | null)?.store);
  const timeToPublicLinkMs = Date.now() - started;
  if (!storefrontReachable) throw new Error("E2E : vitrine publique illisible après publication.");

  // 4. Prix et stock relus dans la base de test. Le total attendu suit les
  // mêmes règles que place-order ; il lui est envoyé pour détecter toute dérive.
  const { data: seededProduct, error: seededError } = await client.from("products")
    .select("price,stock").eq("id", productId).single();
  if (seededError) throw seededError;
  const seeded = seededProduct as { price: number | string; stock: number | string } | null;
  if (!seeded || Number(seeded.stock) !== 5) throw new Error("E2E : stock initial du produit inattendu.");
  const expected = expectedOrderTotals(Number(seeded.price), 1, "EUR");

  // 5. Commande passée par l'acheteur anonyme via la vraie Edge Function.
  const post = (body: unknown) => fetch(baseUrl + "/functions/v1/place-order", {
    method: "POST",
    headers: { apikey: anonKey, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const idempotencyKey = `e2e-order-${suffix}`;
  const orderBody = {
    storeId: catalog.store.id,
    items: [{ productId, quantity: 1 }],
    customer: { name: "Acheteur E2E", email: `acheteur.e2e+${suffix}@example.test`, address: "1 rue de test" },
    idempotencyKey,
    mode,
    expectedTotal: expected.total,
    expectedCurrency: expected.currency,
  };
  const firstResponse = await post(orderBody);
  if (!firstResponse.ok) throw new Error(`E2E : place-order a répondu ${firstResponse.status}.`);
  const first = (await firstResponse.json()) as CheckoutResponse;

  let sessionId: string | null = null;
  let paymentMode: LiveConversionReport["paymentMode"] = "local_test";
  if (first.checkoutUrl) {
    // Session Stripe réelle : on vérifie auprès de Stripe qu'elle est en mode
    // test. Aucun succès n'est déduit de la présence de l'URL.
    const fromUrl = new URL(first.checkoutUrl).searchParams.get("session_id");
    const stripeResponse = await fetch(
      "https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(fromUrl || ""),
      { headers: { Authorization: `Bearer ${stripeTestKey}` } },
    );
    if (!stripeResponse.ok) throw new Error("E2E : session Stripe illisible avec la clé de test.");
    const session = (await stripeResponse.json()) as { id: string; livemode: boolean };
    if (!isStripeTestSession(session)) throw new Error("E2E : la session Stripe n'est pas en mode test.");
    sessionId = session.id;
    paymentMode = "stripe_test";
  } else if (!first.order?.id) {
    throw new Error("E2E : place-order n'a renvoyé ni commande ni session de paiement.");
  }

  // 6. Preuve lue dans la base de test : une seule commande pour la clé,
  // payée, au bon montant et dans la bonne devise. En chemin Stripe, le reçu
  // est en plus lu par `conversion_session_id` via l'action `receipt`.
  const key = idempotencyHash(catalog.store.id, idempotencyKey);
  const readOrder = () => client.from("orders")
    .select("id,total,order_currency,payment_status,conversion_session_id")
    .eq("idempotency_key", key)
    .eq("store_id", catalog.store.id);
  let stored: PaidOrder;
  if (sessionId && first.checkoutUrl) {
    // Le navigateur doit finaliser le paiement ; on attend la preuve en base.
    stored = await waitForPaidOrder(readOrder, expected, sessionId, first.checkoutUrl);
  } else {
    const { data: rows, error: ordersError } = await readOrder();
    if (ordersError) throw ordersError;
    stored = assertSingleOrder(rows as PaidOrder[] | null);
  }

  if (sessionId) {
    const receiptResponse = await post({ action: "receipt", storeId: catalog.store.id, session: sessionId });
    if (!receiptResponse.ok) throw new Error(`E2E : reçu introuvable pour ${sessionId} (${receiptResponse.status}).`);
    const receipt = (await receiptResponse.json()) as PaidOrder;
    if (receipt.id !== stored.id) throw new Error("E2E : le reçu ne correspond pas à la commande enregistrée.");
  }
  if (first.order?.id && first.order.id !== stored.id) {
    throw new Error("E2E : la commande renvoyée ne correspond pas à la commande enregistrée.");
  }
  if (first.order?.total != null && Math.round(Number(first.order.total) * 100) !== Math.round(Number(stored.total) * 100)) {
    throw new Error("E2E : le total renvoyé diffère du total enregistré.");
  }
  const orderConfirmed = verifyPaidOrder(stored, expected, sessionId);
  const timeToConfirmedOrderMs = Date.now() - started;

  // 7. Stock relu dans la base de test : 5 → 4 après la réservation.
  const { data: afterOrder, error: stockError } = await client.from("products")
    .select("stock").eq("id", productId).single();
  if (stockError) throw stockError;
  const afterOrderStock = (afterOrder as { stock: number | string } | null)?.stock;
  const stockDecremented = Number(afterOrderStock) === Number(seeded.stock) - 1;

  // 8. Rejeu avec la MÊME clé : une seule commande, même identifiant, aucune
  // nouvelle session et aucun second débit de stock.
  const secondResponse = await post(orderBody);
  if (!secondResponse.ok) throw new Error(`E2E : rejeu place-order a répondu ${secondResponse.status}.`);
  const second = (await secondResponse.json()) as CheckoutResponse;
  const { data: replayRows, error: replayError } = await readOrder();
  if (replayError) throw replayError;
  const afterReplay = assertSingleOrder(replayRows as PaidOrder[] | null);
  const { data: replayProduct, error: replayStockError } = await client.from("products")
    .select("stock").eq("id", productId).single();
  if (replayStockError) throw replayStockError;
  const replayedWithoutSecondOrder =
    afterReplay.id === stored.id &&
    (!second.order?.id || second.order.id === stored.id) &&
    (!second.checkoutUrl || second.checkoutUrl === first.checkoutUrl) &&
    Number((replayProduct as { stock: number | string } | null)?.stock) === Number(afterOrderStock) &&
    (second.replayed === true || second.pending === true || Boolean(second.checkoutUrl));

  return {
    storefrontReachable,
    orderConfirmed,
    stockDecremented,
    replayedWithoutSecondOrder,
    timeToPublicLinkMs,
    timeToConfirmedOrderMs,
    paymentMode,
    paidOrderId: stored.id,
    paidTotal: Number(stored.total),
    expectedTotal: expected.total,
    paidCurrency: stored.order_currency,
  };
}
