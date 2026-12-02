/**
 * Règles de paiement partagées entre les Edge Functions de checkout.
 *
 * Le montant n'est jamais accepté depuis le navigateur : il est dérivé ici
 * d'un catalogue serveur. Pour un abonnement mensuel, la remise d'accès
 * anticipé (-60 %) n'est appliquée que si l'achat de 35 € est confirmé en base.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.119.0";

export const EARLY_ACCESS_PRODUCT_ID = "early_access";
export const EARLY_ACCESS_AMOUNT_CENTS = 3500;
export const EARLY_ACCESS_DISCOUNT_RATE = 0.6;

export const FLOW_KEY = "bizfactory_flow";
export const FLOW_EARLY_ACCESS = "early_access";
export const FLOW_PLAN = "plan";
export const FLOW_PACK = "pack";

/** Prix de base en centimes, identiques à src/lib/plans.ts. */
export const PLAN_AMOUNTS_CENTS: Record<string, number> = {
  starter: 2900,
  pro: 7900,
  enterprise: 19900,
};

export const PACK_AMOUNTS_CENTS: Record<string, number> = {
  pack_fashion: 9900,
  pack_tech: 14900,
  pack_wellness: 8900,
  pack_home: 7900,
};

export const PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
  pack_fashion: "Fashion Empire Pro",
  pack_tech: "Tech Titans Bundle",
  pack_wellness: "Wellness & Self-Care",
  pack_home: "Home Decor Collection",
};

export type CheckoutInput = {
  flow: typeof FLOW_EARLY_ACCESS | typeof FLOW_PLAN | typeof FLOW_PACK;
  productId: typeof EARLY_ACCESS_PRODUCT_ID | (string & {});
};

/** Lit l'éligibilité dans la table confirmée par Stripe, jamais dans le client. */
export async function userHasEarlyAccess(
  service: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await service
    .from("early_access_purchases")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("early_access_lookup_failed");
  return Boolean(data?.user_id);
}

/** Calcule le montant attendu, uniquement à partir de données serveur. */
export function expectedAmountCents(
  flow: CheckoutInput["flow"],
  productId: string,
  hasEarlyAccess: boolean,
): number {
  if (flow === FLOW_EARLY_ACCESS) {
    if (productId !== EARLY_ACCESS_PRODUCT_ID) {
      throw new Error("invalid_product");
    }
    return EARLY_ACCESS_AMOUNT_CENTS;
  }

  if (flow === FLOW_PACK) {
    const amount = PACK_AMOUNTS_CENTS[productId];
    if (!amount) throw new Error("invalid_product");
    return amount;
  }

  const base = PLAN_AMOUNTS_CENTS[productId];
  if (!base) throw new Error("invalid_product");
  return hasEarlyAccess ? Math.round(base * (1 - EARLY_ACCESS_DISCOUNT_RATE)) : base;
}

/** Valide le vrai prix récurrent avant que le webhook accorde un abonnement. */
export function verifiedRecurringPlan(input: {
  plan: string | null | undefined;
  earlyAccess: string | null | undefined;
  currency: string | null | undefined;
  interval: string | null | undefined;
  intervalCount: number | null | undefined;
  unitAmount: number | null | undefined;
}): "starter" | "pro" | "enterprise" | null {
  const { plan } = input;
  if (plan !== "starter" && plan !== "pro" && plan !== "enterprise") return null;
  // Les anciens abonnements créés avant la remise n'ont pas ce champ.
  const earlyAccess = input.earlyAccess ?? "false";
  if (earlyAccess !== "true" && earlyAccess !== "false") return null;
  if (input.currency !== "eur" || input.interval !== "month" ||
      (input.intervalCount ?? 1) !== 1) return null;
  try {
    return input.unitAmount === expectedAmountCents(FLOW_PLAN, plan, earlyAccess === "true") ? plan : null;
  } catch {
    return null;
  }
}

/** Compare un PaymentIntent Stripe au montant et aux métadonnées attendus. */
export function verifyPaymentIntent(input: {
  flow: CheckoutInput["flow"];
  productId: string;
  userId: string;
  expectedAmount: number;
  paymentIntent: {
    status: string;
    amount: number;
    currency: string;
    metadata?: { [key: string]: string } | null;
  };
}): void {
  const { paymentIntent: pi } = input;
  if (pi.status !== "succeeded") throw new Error("payment_not_succeeded");
  if (pi.amount !== input.expectedAmount) throw new Error("amount_mismatch");
  if (pi.currency !== "eur") throw new Error("currency_mismatch");
  if (pi.metadata?.[FLOW_KEY] !== input.flow) throw new Error("flow_mismatch");
  if (pi.metadata?.product_id !== input.productId) throw new Error("product_mismatch");
  if (pi.metadata?.user_id !== input.userId) throw new Error("identity_mismatch");
}
