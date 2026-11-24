import type Stripe from "npm:stripe@14.25.0";
type PaymentDatabase = {
  rpc(name: "finish_store_checkout", args: Record<string, unknown>): PromiseLike<{ error: unknown }>;
};

export async function applyStorePayment(event: Stripe.Event, db: PaymentDatabase) {
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.expired") return false;
  const session = event.data.object as Stripe.Checkout.Session;
  if (session.metadata?.bizfactory_flow !== "store_order") return false;
  const paid = event.type === "checkout.session.completed";
  if (paid && session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return true;
  const { error } = await db.rpc("finish_store_checkout", {
    p_session: session.id, p_paid: paid, p_minor: session.amount_total,
    p_currency: session.currency, p_payment: typeof session.payment_intent === "string" ? session.payment_intent : null,
  });
  if (error) throw error;
  return true;
}
