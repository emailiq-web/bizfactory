import { describe, expect, it } from "vitest";
import {
  assertSingleOrder,
  expectedOrderTotals,
  isStripeTestSession,
  verifyPaidOrder,
  type PaidOrder,
} from "../lib/conversionProof";

const paid = (overrides: Partial<PaidOrder> = {}): PaidOrder => ({
  id: "order-12345678",
  total: 15.99,
  order_currency: "EUR",
  payment_status: "paid",
  conversion_session_id: null,
  ...overrides,
});

describe("preuve de commande payée — montant calculé par place-order", () => {
  it("calcule le total à partir du prix lu et des frais de la fonction serveur", () => {
    const expected = expectedOrderTotals(10, 1, "EUR");
    expect(expected.subtotal).toBe(10);
    expect(expected.shipping).toBe(5.99);
    expect(expected.total).toBe(15.99);
    expect(expected.currency).toBe("EUR");
  });

  it("n'applique pas de frais au-delà du seuil et gère JPY", () => {
    expect(expectedOrderTotals(60, 1, "EUR").shipping).toBe(0);
    expect(expectedOrderTotals(10, 1, "JPY").total).toBe(16);
  });
});

describe("preuve de commande payée — session de test", () => {
  it("accepte une session cs_test_ en livemode=false", () => {
    expect(isStripeTestSession({ id: "cs_test_a1b2c3d4e5f6g7h8i9j0k1l2m3", livemode: false })).toBe(true);
  });

  it("refuse une session réelle, une session live ou un identifiant invalide", () => {
    expect(isStripeTestSession({ id: "cs_live_a1b2c3d4e5f6g7h8i9j0k1l2m3", livemode: false })).toBe(false);
    expect(isStripeTestSession({ id: "cs_test_a1b2c3d4e5f6g7h8i9j0k1l2m3", livemode: true })).toBe(false);
    expect(isStripeTestSession({ id: "cs_test_short", livemode: false })).toBe(false);
    expect(isStripeTestSession(null)).toBe(false);
  });
});

describe("preuve de commande payée — lecture en base", () => {
  const expected = { total: 15.99, currency: "EUR" };

  it("confirme uniquement une commande payée au bon montant et dans la bonne devise", () => {
    expect(verifyPaidOrder(paid(), expected)).toBe(true);
  });

  it("refuse une commande en attente de paiement", () => {
    expect(() => verifyPaidOrder(paid({ payment_status: "pending" }), expected)).toThrow(/non payée/);
  });

  it("refuse un montant différent, y compris à un centime près", () => {
    expect(() => verifyPaidOrder(paid({ total: "15.98" }), expected)).toThrow(/montant/);
    expect(() => verifyPaidOrder(paid({ total: "NaN" }), expected)).toThrow(/montant/);
  });

  it("refuse une devise différente", () => {
    expect(() => verifyPaidOrder(paid({ order_currency: "USD" }), expected)).toThrow(/devise/);
  });

  it("exige la session attendue quand le paiement passe par Stripe", () => {
    const session = "cs_test_a1b2c3d4e5f6g7h8i9j0k1l2m3";
    expect(verifyPaidOrder(paid({ conversion_session_id: session }), expected, session)).toBe(true);
    expect(() => verifyPaidOrder(paid(), expected, session)).toThrow(/sans référence/);
    expect(() => verifyPaidOrder(paid({ conversion_session_id: "cs_test_autre_session_123456" }), expected, session)).toThrow(/ne correspond pas/);
  });

  it("n'accepte ni commande absente ni plusieurs commandes pour la même clé", () => {
    expect(() => assertSingleOrder([])).toThrow(/aucune commande/);
    expect(() => assertSingleOrder([paid(), paid({ id: "order-2" })])).toThrow(/2 commandes/);
    expect(assertSingleOrder([paid()]).id).toBe("order-12345678");
  });

  it("une URL de paiement seule ne constitue jamais une preuve", () => {
    // Le helper ne peut plus déduire `orderConfirmed` de `checkoutUrl` :
    // sans ligne lue en base, la vérification lève systématiquement.
    expect(() => verifyPaidOrder(undefined, expected)).toThrow(/aucune commande/);
  });
});
