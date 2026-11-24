import { describe, expect, it } from "vitest";
import {
  analyseAnnonce,
  centimes,
  comparerBudget,
  formatCents,
  ORIGIN_LABELS,
  purchaseUnitCost,
} from "../lib/resselVeille";
import { centimes as extensionCentimes, comparer, formatPrix } from "../../extensions/ressel-veille/modele.js";

describe("veille → revente — parité avec l'extension locale", () => {
  it("parse les montants exactement comme l'extension (centimes entiers)", () => {
    for (const valeur of ["18", "18,5", "18,50", "18.5", "0", "24,95", "1000"]) {
      expect(centimes(valeur)).toBe((extensionCentimes as (v: string) => number | null)(valeur));
    }
    for (const invalide of ["", "abc", "-5", "1,234", "1 000", "12,3,4"]) {
      expect(centimes(invalide)).toBeNull();
      expect((extensionCentimes as (v: string) => number | null)(invalide)).toBeNull();
    }
  });

  it("formate les prix avec la même locale que l'extension", () => {
    expect(formatCents(1800)).toBe((formatPrix as (v: number) => string)(1800));
    expect(formatCents(2200)).toBe((formatPrix as (v: number) => string)(2200));
  });

  it("produit les mêmes mots que comparer() pour tous les cas métier", () => {
    // L'extension attend un budget en centimes (entier). On compare la parité
    // sur son domaine de définition ; le cas « budget absent » est géré à part.
    const cas: Array<[number, string, string]> = [
      [3000, "24,95", "5.05"],   // exactement le budget
      [3000, "30", "0,01"],      // au-dessus
      [3000, "29,99", "0"],      // sous le budget
      [3000, "24", ""],          // frais manquants
      [2500, "abc", "4"],        // prix invalide
    ];
    for (const [budget, prix, frais] of cas) {
      expect(comparerBudget(budget, prix, frais)).toBe(
        (comparer as (b: number, p: string, f: string) => string)(budget, prix, frais),
      );
    }
  });

  it("annonce un budget non renseigné au lieu d'inventer un écart", () => {
    expect(comparerBudget(null, "18", "4")).toContain("budget non renseigné");
  });

  it("demande le prix quand il est absent", () => {
    expect(comparerBudget(3000, "", "4")).toContain("prix affiché");
  });
});

describe("transformation d'une annonce en achat", () => {
  const base = {
    name: "Veste en jean Levi's taille M",
    price: "18",
    fees: "4",
    budget: "25",
    origin: "rappel" as const,
    platform: "Vinted",
  };

  it("calcule le coût d'achat prix + port/frais et pré-remplit sans ressaisie", () => {
    const analyse = analyseAnnonce(base);
    expect(analyse.totalCents).toBe(2200);
    expect(analyse.budgetCents).toBe(2500);
    expect(analyse.withinBudget).toBe(true);
    expect(analyse.canRegister).toBe(true);
    expect(analyse.prefill).toMatchObject({
      name: base.name,
      costPrice: 22,
      extraFees: 0,
      platform: "Vinted",
      noteKind: "rappel",
    });
  });

  it("consigne explicitement l'origine : rappel local, notification Vinted ou estimation", () => {
    for (const origin of ["rappel", "notification", "estimation"] as const) {
      const analyse = analyseAnnonce({ ...base, origin });
      expect(analyse.prefill?.noteKind).toBe(origin);
      expect(analyse.prefill?.note).toContain(ORIGIN_LABELS[origin]);
    }
    expect(ORIGIN_LABELS.notification).toContain("officielle Vinted");
    expect(ORIGIN_LABELS.estimation).toContain("Estimation");
  });

  it("refuse d'enregistrer tant que le total n'est pas calculable", () => {
    expect(analyseAnnonce({ ...base, fees: "" }).canRegister).toBe(false);
    expect(analyseAnnonce({ ...base, price: "abc" }).canRegister).toBe(false);
    expect(analyseAnnonce({ ...base, name: "   " }).canRegister).toBe(false);
  });

  it("signale un achat au-dessus du budget sans le présenter comme une vente", () => {
    const analyse = analyseAnnonce({ ...base, price: "40", budget: "25" });
    expect(analyse.withinBudget).toBe(false);
    expect(analyse.message).toContain("au-dessus du budget");
    // Le montant reste un coût d'achat, jamais un chiffre d'affaires.
    expect(analyse.prefill?.note).toContain("coût d'achat");
    expect(analyse.prefill?.note).not.toMatch(/vente|gain|marge/i);
  });
});

describe("coût de revient unitaire (achat + frais)", () => {
  it("additionne prix et frais réellement payés", () => {
    expect(purchaseUnitCost(18, 4)).toBe(22);
    expect(purchaseUnitCost(18.1, 4)).toBe(22.1);
    expect(purchaseUnitCost(18, null)).toBe(18); // rien déclaré = 0 frais
  });

  it("laisse le coût « à renseigner » quand le prix manque", () => {
    expect(purchaseUnitCost(null, 4)).toBeNull();
    expect(purchaseUnitCost(0, 4)).toBeNull();
    expect(purchaseUnitCost(-2, 4)).toBeNull();
  });
});
