import type Stripe from "npm:stripe@14.25.0";
import { applyStorePayment } from "./store-payment.ts";
import { applyStoreRefund } from "./store-refund.ts";

type SupabaseLike = Parameters<typeof applyStorePayment>[1];
const STORE_PAYMENT_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.expired",
]);

export async function applyStoreStripeEvent(
  event: Stripe.Event,
  db: SupabaseLike,
): Promise<boolean> {
  if (STORE_PAYMENT_EVENTS.has(event.type)) {
    return applyStorePayment(event, db);
  }
  return applyStoreRefund(event, db);
}
