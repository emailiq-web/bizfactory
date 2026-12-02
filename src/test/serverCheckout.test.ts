import { describe, expect, it } from "vitest";
import {
  EARLY_ACCESS_AMOUNT_CENTS,
  EARLY_ACCESS_DISCOUNT_RATE,
  EARLY_ACCESS_PRODUCT_ID,
  expectedAmountCents,
  FLOW_EARLY_ACCESS,
  FLOW_KEY,
  FLOW_PACK,
  FLOW_PLAN,
  PACK_AMOUNTS_CENTS,
  PLAN_AMOUNTS_CENTS,
  verifyPaymentIntent,
  verifiedRecurringPlan,
} from "../../supabase/functions/_shared/checkout";

/**
 * Règles de paiement côté serveur. Ces tests portent sur les helpers partagés
 * par create-payment-intent, confirm-payment et les webhooks : ils garantissent
 * qu'aucun montant arbitraire venant du navigateur ne peut être accepté et que
 * la remise d'accès anticipé ne s'applique qu'aux abonnements mensuels.
 */
describe("expectedAmountCents", () => {
  it("facture 35 € l'accès anticipé, quel que soit l'état d'éligibilité", () => {
    expect(EARLY_ACCESS_AMOUNT_CENTS).toBe(3500);
    expect(expectedAmountCents(FLOW_EARLY_ACCESS, EARLY_ACCESS_PRODUCT_ID, false)).toBe(3500);
    expect(expectedAmountCents(FLOW_EARLY_ACCESS, EARLY_ACCESS_PRODUCT_ID, true)).toBe(3500);
  });

  it("refuse un produit d'accès anticipé inattendu", () => {
    expect(() => expectedAmountCents(FLOW_EARLY_ACCESS, "starter", false)).toThrow("invalid_product");
  });

  it("applique -60 % uniquement aux abonnements mensuels éligibles", () => {
    expect(EARLY_ACCESS_DISCOUNT_RATE).toBe(0.6);
    for (const [plan, base] of Object.entries(PLAN_AMOUNTS_CENTS)) {
      expect(expectedAmountCents(FLOW_PLAN, plan, false)).toBe(base);
      expect(expectedAmountCents(FLOW_PLAN, plan, true)).toBe(Math.round(base * 0.4));
    }
    expect(expectedAmountCents(FLOW_PLAN, "starter", true)).toBe(1160);
    expect(expectedAmountCents(FLOW_PLAN, "pro", true)).toBe(3160);
    expect(expectedAmountCents(FLOW_PLAN, "enterprise", true)).toBe(7960);
  });

  it("ne remise jamais les packs lifetime", () => {
    for (const [pack, amount] of Object.entries(PACK_AMOUNTS_CENTS)) {
      expect(expectedAmountCents(FLOW_PACK, pack, false)).toBe(amount);
      expect(expectedAmountCents(FLOW_PACK, pack, true)).toBe(amount);
    }
  });

  it("rejette un produit inconnu ou un flow incohérent", () => {
    expect(() => expectedAmountCents(FLOW_PLAN, "inconnu", false)).toThrow("invalid_product");
    expect(() => expectedAmountCents(FLOW_PACK, "starter", false)).toThrow("invalid_product");
    expect(() => expectedAmountCents(FLOW_EARLY_ACCESS, "pack_tech", false)).toThrow("invalid_product");
  });
});

describe("verifyPaymentIntent", () => {
  const validInput = {
    flow: FLOW_PLAN,
    productId: "starter",
    userId: "user-123",
    expectedAmount: 1160,
    paymentIntent: {
      status: "succeeded",
      amount: 1160,
      currency: "eur",
      metadata: {
        [FLOW_KEY]: FLOW_PLAN,
        product_id: "starter",
        user_id: "user-123",
      },
    },
  };

  it("accepte un PaymentIntent payé au montant et aux métadonnées attendus", () => {
    expect(() => verifyPaymentIntent(validInput)).not.toThrow();
  });

  it("rejette un paiement non réussi", () => {
    expect(() =>
      verifyPaymentIntent({
        ...validInput,
        paymentIntent: { ...validInput.paymentIntent, status: "requires_payment_method" },
      }),
    ).toThrow("payment_not_succeeded");
  });

  it("rejette un montant différent du montant calculé côté serveur", () => {
    expect(() =>
      verifyPaymentIntent({
        ...validInput,
        paymentIntent: { ...validInput.paymentIntent, amount: 100 },
      }),
    ).toThrow("amount_mismatch");
  });

  it("rejette une devise autre que l'euro", () => {
    expect(() =>
      verifyPaymentIntent({
        ...validInput,
        paymentIntent: { ...validInput.paymentIntent, currency: "usd" },
      }),
    ).toThrow("currency_mismatch");
  });

  it("rejette un flow, un produit ou une identité forgés", () => {
    expect(() =>
      verifyPaymentIntent({
        ...validInput,
        paymentIntent: {
          ...validInput.paymentIntent,
          metadata: { ...validInput.paymentIntent.metadata, [FLOW_KEY]: FLOW_EARLY_ACCESS },
        },
      }),
    ).toThrow("flow_mismatch");

    expect(() =>
      verifyPaymentIntent({
        ...validInput,
        paymentIntent: {
          ...validInput.paymentIntent,
          metadata: { ...validInput.paymentIntent.metadata, product_id: "enterprise" },
        },
      }),
    ).toThrow("product_mismatch");

    expect(() =>
      verifyPaymentIntent({
        ...validInput,
        paymentIntent: {
          ...validInput.paymentIntent,
          metadata: { ...validInput.paymentIntent.metadata, user_id: "autre-user" },
        },
      }),
    ).toThrow("identity_mismatch");
  });

  it("rejette un PaymentIntent sans métadonnées", () => {
    expect(() =>
      verifyPaymentIntent({
        ...validInput,
        paymentIntent: { status: "succeeded", amount: 1160, currency: "eur" },
      }),
    ).toThrow("flow_mismatch");
  });
});

describe("verifiedRecurringPlan", () => {
  const valid = {
    plan: "pro",
    earlyAccess: "true",
    currency: "eur",
    interval: "month",
    intervalCount: 1,
    unitAmount: 3160,
  };

  it("accepte uniquement le montant mensuel attendu, avec remise confirmée", () => {
    expect(verifiedRecurringPlan(valid)).toBe("pro");
  });

  it("garde les anciens abonnements au prix normal compatibles", () => {
    expect(verifiedRecurringPlan({ ...valid, earlyAccess: undefined, unitAmount: 7900 })).toBe("pro");
  });

  it("refuse un montant, une devise ou une périodicité différente", () => {
    expect(verifiedRecurringPlan({ ...valid, unitAmount: 7900 })).toBeNull();
    expect(verifiedRecurringPlan({ ...valid, currency: "usd" })).toBeNull();
    expect(verifiedRecurringPlan({ ...valid, interval: "year" })).toBeNull();
    expect(verifiedRecurringPlan({ ...valid, intervalCount: 2 })).toBeNull();
  });

  it("refuse un plan ou une éligibilité non reconnus", () => {
    expect(verifiedRecurringPlan({ ...valid, plan: "unknown" })).toBeNull();
    expect(verifiedRecurringPlan({ ...valid, earlyAccess: "yes" })).toBeNull();
  });
});
