/**
 * Applique les effets de stock d'une commande vitrine confirmée/expirée.
 *
 * Convention :
 * - la décrémentation de stock est faite atomiquement à la réservation
 *   (`reserve_store_checkout`) ;
 * - `finish_store_checkout` réincrémente le stock UNIQUEMENT sur échec
 *   de paiement (`p_paid=false`) ;
 * - sur confirmation de paiement, aucun mouvement de stock ici.
 *
 * Les remboursements / litiges (`charge.refunded`, `refund.*`,
 * `charge.dispute.*`) sont gérés par `applyStoreRefund` dans
 * `_shared/store-refund.ts` : le webhook Stripe déclenche le
 * réapprovisionnement serveur idempotent
 * (`restock_store_order_by_payment`, migration 30), séparément de ce flux
 * de checkout. Aucun `payment_intent` prouvé = aucun réapprovisionnement.
 */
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
