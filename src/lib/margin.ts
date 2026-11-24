/**
 * Calcul de marge — fonction pure, partagée entre le tableau de bord vendeur
 * et la démonstration. Aucun chiffre n'est inventé ici : une donnée absente
 * est signalée comme manquante, une donnée par défaut comme estimée.
 */

export type AmountLine = {
  label: string;
  amount: number;
  kind: "in" | "out" | "estimated";
};

export type MarginResult = {
  net: number | null;
  lines: AmountLine[];
  missing: string[];
  estimated: string[];
};

export type MarginInput = {
  /** Total encaissé, frais de port inclus */
  revenue: number;
  /** Coût d'achat des articles (null = non renseigné) */
  productCost: number | null | undefined;
  /** Frais d'expédition réels (null = non renseignés) */
  shippingCost?: number | null;
  /** Frais de paiement / plateforme (null = non renseignés) */
  fees?: number | null;
  /** Utilisé uniquement pour le libellé des frais estimés */
  feeLabel?: string;
};

const euro = (n: number) => Math.round(n * 100) / 100;

/**
 * Calcule le montant restant après coûts. Tant qu'un coût obligatoire
 * (coût d'achat) manque, le net est `null` et ne doit pas être affiché
 * comme un chiffre certain.
 */
export function computeMargin(input: MarginInput): MarginResult {
  const lines: AmountLine[] = [
    { label: "Montant encaissé", amount: euro(input.revenue), kind: "in" },
  ];
  const missing: string[] = [];
  const estimated: string[] = [];

  let total = input.revenue;

  if (input.productCost == null) {
    missing.push("coût d'achat");
  } else {
    total -= input.productCost;
    lines.push({ label: "Coût d'achat", amount: euro(input.productCost), kind: "out" });
  }

  if (input.shippingCost == null) {
    estimated.push("frais de port");
    lines.push({ label: "Frais de port (estimation)", amount: 0, kind: "estimated" });
  } else if (input.shippingCost > 0) {
    total -= input.shippingCost;
    lines.push({ label: "Frais de port", amount: euro(input.shippingCost), kind: "out" });
  }

  if (input.fees == null) {
    const label = input.feeLabel || "frais de paiement";
    estimated.push(label);
    lines.push({ label: `${label} (estimation)`, amount: 0, kind: "estimated" });
  } else if (input.fees > 0) {
    total -= input.fees;
    lines.push({ label: input.feeLabel || "Frais de paiement", amount: euro(input.fees), kind: "out" });
  }

  return {
    net: missing.length === 0 ? euro(total) : null,
    lines,
    missing,
    estimated,
  };
}

/**
 * Prix de vente minimum pour atteindre un gain visé.
 * @param cost coût d'achat
 * @param feeRate taux de frais (ex. 0,015 pour 1,5 %)
 * @param fixedFee frais fixes par vente
 * @param targetMargin marge visée (ex. 0,4 pour 40 %)
 */
export function minimumPrice(
  cost: number,
  feeRate: number,
  fixedFee: number,
  targetMargin: number,
): number | null {
  if (!Number.isFinite(cost) || cost < 0) return null;
  if (!Number.isFinite(feeRate) || feeRate < 0 || feeRate >= 1) return null;
  if (!Number.isFinite(targetMargin) || targetMargin < 0 || targetMargin >= 1) return null;
  if (feeRate + targetMargin >= 1) return null;
  return Math.ceil(((cost + fixedFee) / (1 - feeRate - targetMargin)) * 100) / 100;
}

/** Frais de paiement par défaut en mode test : 1,5 % + 0,25 €. */
export const TEST_FEE_RATE = 0.015;
export const TEST_FEE_FIXED = 0.25;

export function paymentFee(amount: number): number {
  return euro(amount * TEST_FEE_RATE + TEST_FEE_FIXED);
}
