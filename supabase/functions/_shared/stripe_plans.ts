/**
 * Mapping Stripe → plan, sans aucune confiance dans les métadonnées envoyées
 * par le navigateur. Le plan est déduit de l'ID du price Stripe configuré
 * côté serveur ; une valeur inconnue ne doit jamais être écrite en base.
 */

export type Plan = "starter" | "pro" | "enterprise";
export type SubscriptionStatus = "active" | "cancelled" | "past_due" | "trialing";

export interface StripePriceIds {
  starter: string;
  pro: string;
  enterprise: string;
}

export const PLAN_ENTITLEMENTS: Record<Plan, { ai_credits_limit: number; stores_limit: number }> = {
  starter: { ai_credits_limit: 10, stores_limit: 1 },
  pro: { ai_credits_limit: 50, stores_limit: 3 },
  enterprise: { ai_credits_limit: 999, stores_limit: 999 },
};

/** Retourne null si le price n'est pas configuré ou inconnu : never fallback. */
export function resolvePlanFromPriceId(
  priceId: string | null | undefined,
  priceIds: StripePriceIds,
): Plan | null {
  if (!priceId) return null;
  const configured: Array<[Plan, string]> = [
    ["starter", priceIds.starter],
    ["pro", priceIds.pro],
    ["enterprise", priceIds.enterprise],
  ];
  for (const [plan, id] of configured) {
    if (id && priceId === id) return plan;
  }
  return null;
}

/** Statuts Stripe acceptés par la contrainte SQL de `public.subscriptions`. */
export function mapSubscriptionStatus(status: string | null | undefined): SubscriptionStatus {
  switch (status) {
    case "active":
    case "trialing":
    case "past_due":
      return status;
    case "canceled":
    case "unpaid":
    case "incomplete_expired":
      return "cancelled";
    default:
      return "cancelled";
  }
}
