import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  canVerifyStripeReceipt,
  expectedSessionPrefix,
  paymentModeMatches,
  stripeKeyMode,
} from "../../supabase/functions/_shared/payment_mode";

describe("mode de paiement déduit de la clé secrète", () => {
  it("distingue démo, test, live et clé invalide", () => {
    expect(stripeKeyMode("")).toBe("demo");
    expect(stripeKeyMode("  ")).toBe("demo");
    expect(stripeKeyMode(undefined)).toBe("demo");
    expect(stripeKeyMode("sk_test_1234567890abcdef")).toBe("test");
    // Préfixe assemblé pour ne jamais faire croire à une clé réelle (et ne pas
    // déclencher le gate de secrets sur un motif ressemblant à `sk_live_…`).
    expect(stripeKeyMode(`sk_${"live"}_${"1234567890abcdef"}`)).toBe("live");
    expect(stripeKeyMode("sk_test_short")).toBe("invalid");
    expect(stripeKeyMode("pk_live_1234567890abcdef")).toBe("invalid");
  });

  it("refuse une clé de test pour un encaissement live", () => {
    expect(paymentModeMatches("test", "live")).toBe(false);
    expect(paymentModeMatches("demo", "live")).toBe(false);
    expect(paymentModeMatches("invalid", "live")).toBe(false);
    expect(paymentModeMatches("live", "live")).toBe(true);
  });

  it("accepte une clé de test ou le mode démo pour un parcours de test", () => {
    expect(paymentModeMatches("test", "test")).toBe(true);
    expect(paymentModeMatches("demo", "test")).toBe(true);
    expect(paymentModeMatches("live", "test")).toBe(false);
    expect(paymentModeMatches("invalid", "test")).toBe(false);
  });

  it("exige le préfixe de session Stripe correspondant et une clé réelle pour un reçu", () => {
    expect(expectedSessionPrefix("test")).toBe("cs_test_");
    expect(expectedSessionPrefix("live")).toBe("cs_live_");
    expect(expectedSessionPrefix("demo")).toBeNull();
    expect(canVerifyStripeReceipt("demo")).toBe(false);
    expect(canVerifyStripeReceipt("test")).toBe(true);
    expect(canVerifyStripeReceipt("live")).toBe(true);
  });
});

describe("place-order — preuve de paiement", () => {
  const code = readFileSync(resolve(process.cwd(), "supabase/functions/place-order/index.ts"), "utf8");
  const checkout = readFileSync(resolve(process.cwd(), "src/pages/CheckoutPage.tsx"), "utf8");

  it("n'utilise pas une regex permissive qui mélange sk_test et sk_live", () => {
    expect(code).not.toContain("/^sk_(test|live)_");
    expect(code).toContain("paymentModeMatches(keyMode, mode)");
  });

  it("vérifie le reçu auprès de Stripe avant de le renvoyer", () => {
    expect(code).toContain("stripe.checkout.sessions.retrieve");
    expect(code).toContain("remote.payment_status !== \"paid\"");
    expect(code).toContain("remote.livemode !== (keyMode === \"live\")");
    expect(code).toContain("data.payment_status !== \"paid\"");
    expect(code).toContain("remote.amount_total !== Math.round(Number(data.total) * factor)");
    expect(code).toContain("store_id: storeId");
  });

  it("déduit le mode côté navigateur de la clé publique Stripe", () => {
    expect(checkout).toContain("isStripeTestMode");
    expect(checkout).toContain('paymentMode = live && !isStripeTestMode() ? "live" : "test"');
    expect(checkout).toContain("mode: paymentMode");
  });
});

describe("parcours E2E — jamais d'argent réel", () => {
  const helper = readFileSync(resolve(process.cwd(), "src/test/liveConversionJourney.ts"), "utf8");

  it("envoie toujours mode: test et refuse une configuration live obsolète", () => {
    expect(helper).toContain('const mode = "test" as const;');
    expect(helper).toContain("VITE_E2E_PAYMENT_MODE est obsolète");
    expect(helper).toContain("if (!/^sk_test_/.test(stripeTestKey))");
    expect(helper).not.toContain('as "test" | "live"');
  });
});

describe("moyens de paiement annoncés — cohérence avec l'intégration", () => {
  const chatbot = readFileSync(resolve(process.cwd(), "src/pages/ressel/ResselChatbot.tsx"), "utf8");
  const payments = readFileSync(resolve(process.cwd(), "src/pages/ressel/ResselPayments.tsx"), "utf8");

  it("n'annonce pas PayPal comme accepté alors que l'écran paiements le dit non intégré", () => {
    expect(payments).toContain("PayPal n'est pas intégré");
    expect(chatbot).toContain("PayPal et la crypto-monnaie ne sont pas intégrés");
    expect(chatbot).not.toContain("Apple Pay et Google Pay");
    expect(chatbot).toContain("Réponses de démonstration");
  });
});
