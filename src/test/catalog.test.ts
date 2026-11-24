import { describe, it, expect } from "vitest";
import { LIFETIME_PACKS, PACK_PRICES, SUBSCRIPTION_PLANS } from "../lib/plans";
import { mockPacks } from "../lib/data/mock-data";

/**
 * Le catalogue existait en trois copies (plans.ts, mock-data.ts, pages publiques)
 * et les trois affichaient des prix differents pour le meme pack. Ces tests
 * verrouillent la source de verite pour que la derive ne revienne pas.
 */
describe("catalogue des packs", () => {
  it("affiche le meme prix et le meme volume que la source de verite", () => {
    for (const pack of LIFETIME_PACKS) {
      const mock = mockPacks.find((p) => p.id === pack.id);
      expect(mock, `pack ${pack.id} absent de mockPacks`).toBeTruthy();
      expect(mock!.price).toBe(pack.price);
      expect(mock!.products_included).toBe(pack.products);
    }
  });

  it("expose un prix de checkout pour chaque pack", () => {
    for (const pack of LIFETIME_PACKS) {
      expect(PACK_PRICES[pack.id]).toBe(pack.price);
    }
  });

  it("n'a pas d'identifiant de pack en double", () => {
    const ids = LIFETIME_PACKS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("facture l'annuel comme dix mois (deux mois offerts)", () => {
    for (const plan of SUBSCRIPTION_PLANS.filter((p) => p.monthly > 0)) {
      expect(plan.yearly).toBe(plan.monthly * 10);
    }
  });
});
