import { describe, it, expect } from "vitest";
import {
  mapSubscriptionStatus,
  PLAN_ENTITLEMENTS,
  resolvePlanFromPriceId,
  type StripePriceIds,
} from "../../supabase/functions/_shared/stripe_plans";

const priceIds: StripePriceIds = {
  starter: "price_starter_monthly",
  pro: "price_pro_monthly",
  enterprise: "price_enterprise_monthly",
};

describe("mapping Stripe → plan (source de vérité serveur)", () => {
  it("ne déduit un plan que d'un price ID configuré côté serveur", () => {
    expect(resolvePlanFromPriceId("price_pro_monthly", priceIds)).toBe("pro");
    expect(resolvePlanFromPriceId("price_enterprise_monthly", priceIds)).toBe("enterprise");
    expect(resolvePlanFromPriceId("price_inconnu", priceIds)).toBeNull();
    expect(resolvePlanFromPriceId(null, priceIds)).toBeNull();
  });

  it("ne retombe jamais sur un nickname ni sur une métadonnée client", () => {
    expect(resolvePlanFromPriceId("enterprise", priceIds)).toBeNull();
    expect(resolvePlanFromPriceId("Pro", priceIds)).toBeNull();
    expect(resolvePlanFromPriceId("price_pro_monthly", { ...priceIds, pro: "" })).toBeNull();
  });

  it("ne mappe que des statuts acceptés par la contrainte SQL", () => {
    expect(mapSubscriptionStatus("active")).toBe("active");
    expect(mapSubscriptionStatus("trialing")).toBe("trialing");
    expect(mapSubscriptionStatus("past_due")).toBe("past_due");
    expect(mapSubscriptionStatus("canceled")).toBe("cancelled");
    expect(mapSubscriptionStatus("unpaid")).toBe("cancelled");
    expect(mapSubscriptionStatus(undefined)).toBe("cancelled");
  });

  it("applique les bons quotas par plan", () => {
    expect(PLAN_ENTITLEMENTS.starter).toEqual({ ai_credits_limit: 10, stores_limit: 1 });
    expect(PLAN_ENTITLEMENTS.pro).toEqual({ ai_credits_limit: 50, stores_limit: 3 });
    expect(PLAN_ENTITLEMENTS.enterprise.stores_limit).toBe(999);
  });
});
