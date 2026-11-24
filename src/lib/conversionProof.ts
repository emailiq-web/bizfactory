/**
 * Preuves d'une commande payée, vérifiables sans secret.
 *
 * Ces fonctions sont pures : elles ne lisent ni `window`, ni l'environnement,
 * ni réseau. Le helper E2E (`src/test/liveConversionJourney.ts`) les utilise
 * pour refuser tout « succès » déduit d'une simple réponse HTTP ou d'une URL
 * de paiement. Une commande n'est confirmée que si elle est **lue** et si
 * `payment_status`, montant, devise et référence de session concordent.
 */

export type PaidOrder = {
  id: string;
  total: number | string;
  order_currency: string;
  payment_status: string;
  conversion_session_id?: string | null;
};

export type ExpectedOrder = {
  /** Total calculé par place-order, en unités monétaires (pas en centimes). */
  total: number;
  /** Devise ISO à trois lettres, en majuscules. */
  currency: string;
};

/**
 * Reproduit `priceLine` + `shippingFee` de `supabase/functions/_shared/conversion.ts`
 * pour le catalogue du parcours E2E (un produit, une quantité, aucune offre
 * publiée). Le serveur reçoit ce total via `expectedTotal` et le refuse s'il
 * diverge : la valeur n'est donc pas une affirmation side-client, mais un
 * contrôle croisé avec le calcul réel de `place-order`.
 */
export function expectedOrderTotals(unitPrice: number, quantity: number, currency = "EUR"): ExpectedOrder & {
  subtotal: number;
  shipping: number;
} {
  const code = currency.toUpperCase();
  const factor = code === "JPY" ? 1 : 100;
  const subtotal = Math.round(unitPrice * factor) * quantity / factor;
  const shipping = subtotal <= 0 || subtotal >= 50 ? 0 : code === "JPY" ? 6 : 5.99;
  return {
    subtotal,
    shipping,
    total: Math.round((subtotal + shipping) * factor) / factor,
    currency: code,
  };
}

/** Une session n'est acceptable que si elle est réellement de test. */
export function isStripeTestSession(session: { id: string; livemode: boolean } | null | undefined): boolean {
  return Boolean(
    session &&
    session.livemode === false &&
    /^cs_test_[a-zA-Z0-9]{20,200}$/.test(session.id),
  );
}

/**
 * Vérifie la commande lue en base. Retourne `true` uniquement si elle est
 * payée, au bon montant, dans la bonne devise et — en chemin Stripe — rattachée
 * à la session attendue. Lève une erreur explicite sinon : un test qui échoue
 * doit dire quelle preuve manque, jamais se contenter d'une URL.
 */
export function verifyPaidOrder(
  order: PaidOrder | null | undefined,
  expected: ExpectedOrder,
  expectedSession?: string | null,
): true {
  if (!order?.id) throw new Error("E2E : aucune commande enregistrée pour cette clé d'idempotence.");
  if (order.payment_status !== "paid") {
    throw new Error(`E2E : commande ${order.id} non payée (${order.payment_status}).`);
  }
  const paidMinor = Math.round(Number(order.total) * 100);
  const expectedMinor = Math.round(expected.total * 100);
  if (!Number.isFinite(paidMinor) || paidMinor !== expectedMinor) {
    throw new Error(`E2E : montant de la commande ${order.id} incorrect (${order.total} au lieu de ${expected.total}).`);
  }
  if ((order.order_currency || "").toUpperCase() !== expected.currency.toUpperCase()) {
    throw new Error(`E2E : devise de la commande ${order.id} incorrecte (${order.order_currency}).`);
  }
  if (expectedSession != null) {
    if (!order.conversion_session_id) {
      throw new Error(`E2E : commande ${order.id} sans référence de session Stripe.`);
    }
    if (order.conversion_session_id !== expectedSession) {
      throw new Error(`E2E : la commande ${order.id} ne correspond pas à la session ${expectedSession}.`);
    }
  }
  return true;
}

/** Une clé d'idempotence ne doit produire qu'une seule commande. */
export function assertSingleOrder(rows: PaidOrder[] | null | undefined): PaidOrder {
  if (!rows || rows.length === 0) {
    throw new Error("E2E : aucune commande lue dans la base de test.");
  }
  if (rows.length > 1) {
    throw new Error(`E2E : ${rows.length} commandes pour la même clé d'idempotence.`);
  }
  return rows[0];
}
