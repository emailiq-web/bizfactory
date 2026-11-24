// Effet serveur idempotent : annulation / remboursement d'une commande
// vitrine payée => réapprovisionnement atomique, journalisé une seule fois.
//
// Ce helper ne déclenche jamais de remboursement : Stripe en est la seule
// source de vérité. Il est appelé APRÈS vérification de la signature et
// enregistrement de l'événement dans `webhook_events`.
import type Stripe from "npm:stripe@14.25.0";

type StockDatabase = {
  rpc(
    name: "restock_store_order_by_payment",
    args: { p_payment_id: string; p_reason: string },
  ): PromiseLike<{ error: unknown }>;
};

const REFUND_EVENTS = new Set([
  "charge.refunded",
  "refund.created",
  "refund.updated",
  "charge.dispute.closed",
  "charge.dispute.funds_reverted",
]);

function paymentIntentId(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value;
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id?: unknown }).id;
    if (typeof id === "string" && id.trim()) return id;
  }
  return null;
}

function shouldRestock(event: Stripe.Event): boolean {
  if (event.type === "charge.refunded") return true;
  if (event.type === "charge.dispute.funds_reverted") return true;
  if (event.type === "charge.dispute.closed") {
    const dispute = event.data.object as Stripe.Dispute;
    // Restock only when funds were withdrawn (lost dispute). Won disputes do not need restock.
    return dispute.status === "lost";
  }
  if (event.type === "refund.created" || event.type === "refund.updated") {
    const refund = event.data.object as Stripe.Refund;
    return refund.status === "succeeded";
  }
  return false;
}

export async function applyStoreRefund(event: Stripe.Event, db: StockDatabase) {
  if (!REFUND_EVENTS.has(event.type)) return false;
  if (!shouldRestock(event)) return false;

  const obj = event.data.object as Stripe.Charge | Stripe.Refund | Stripe.Dispute;
  const paymentId = paymentIntentId((obj as { payment_intent?: unknown }).payment_intent);
  if (!paymentId) return false; // no proven payment link => no-op

  const reason = event.type.startsWith("charge.dispute") ? "dispute" : "refund";
  const { error } = await db.rpc("restock_store_order_by_payment", {
    p_payment_id: paymentId,
    p_reason: reason,
  });
  if (error) throw error;
  return true;
}
