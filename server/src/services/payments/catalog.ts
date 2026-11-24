import { PaymentError } from "../../utils/errors.js";

/**
 * Catalogue serveur des montants. Le navigateur n'envoie jamais de montant :
 * il transmet uniquement un `flow` et un `productId` validés contre ce catalogue.
 * Toute valeur inconnue est refusée (fail-closed).
 */
export type CheckoutFlow = "early_access" | "plan" | "pack";

export const EARLY_ACCESS_PRODUCT_ID = "early_access";
export const EARLY_ACCESS_PRICE_EUR = 35;

export const PLAN_PRICE_EUR: Record<string, number> = {
  starter: 29,
  pro: 79,
  enterprise: 199,
};

export const PACK_PRICE_EUR: Record<string, number> = {
  pack_fashion: 99,
  pack_tech: 149,
  pack_wellness: 89,
  pack_home: 79,
};

export function resolveAmount(flow: CheckoutFlow, productId: string): number {
  if (flow === "early_access" && productId === EARLY_ACCESS_PRODUCT_ID) {
    return EARLY_ACCESS_PRICE_EUR;
  }
  if (flow === "plan" && Object.prototype.hasOwnProperty.call(PLAN_PRICE_EUR, productId)) {
    return PLAN_PRICE_EUR[productId]!;
  }
  if (flow === "pack" && Object.prototype.hasOwnProperty.call(PACK_PRICE_EUR, productId)) {
    return PACK_PRICE_EUR[productId]!;
  }
  throw new PaymentError("Produit inconnu ou non éligible");
}

/**
 * Déduit le plan du montant RÉELLEMENT encaissé (et non d'un champ fourni par
 * le client). Les montants annuels et les remises sont gérés par les price IDs
 * Stripe mappés côté serveur ; ici on couvre les montants mensuels canoniques.
 */
export function planForAmountEur(amountEur: number): string | null {
  for (const [plan, price] of Object.entries(PLAN_PRICE_EUR)) {
    if (price === amountEur) return plan;
  }
  return null;
}

export function packForAmountEur(amountEur: number): string | null {
  for (const [pack, price] of Object.entries(PACK_PRICE_EUR)) {
    if (price === amountEur) return pack;
  }
  return null;
}
