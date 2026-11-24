import { describe, expect, it } from "vitest";
import { computeMargin, minimumPrice, paymentFee } from "../lib/margin";

describe("computeMargin", () => {
  it("calcule le net avec des coûts renseignés", () => {
    const result = computeMargin({
      revenue: 48,
      productCost: 12,
      shippingCost: 4,
      fees: 0.97,
    });
    expect(result.net).toBe(31.03);
    expect(result.missing).toEqual([]);
    expect(result.estimated).toEqual([]);
    expect(result.lines).toHaveLength(4);
  });

  it("ne invente pas de net quand le coût d'achat manque", () => {
    const result = computeMargin({ revenue: 48, productCost: null });
    expect(result.net).toBeNull();
    expect(result.missing).toContain("coût d'achat");
    expect(result.estimated).toContain("frais de port");
    expect(result.estimated).toContain("frais de paiement");
  });

  it("signale les frais estimés sans les compter dans le net", () => {
    const result = computeMargin({ revenue: 48, productCost: 12 });
    expect(result.net).toBe(36);
    expect(result.estimated).toEqual(["frais de port", "frais de paiement"]);
    expect(result.lines.filter((l) => l.kind === "estimated")).toHaveLength(2);
  });
});

describe("minimumPrice", () => {
  it("arrondit au centime supérieur", () => {
    // (12 + 0,25) / (1 - 0,015 - 0,40) = 20,9401… → 20,95 €
    expect(minimumPrice(12, 0.015, 0.25, 0.4)).toBe(20.95);
  });

  it("refuse une marge impossible", () => {
    expect(minimumPrice(12, 0.7, 0, 0.4)).toBeNull();
    expect(minimumPrice(-1, 0.01, 0, 0.4)).toBeNull();
  });
});

describe("paymentFee", () => {
  it("applique 1,5 % + 0,25 €", () => {
    expect(paymentFee(48)).toBe(0.97);
  });
});
