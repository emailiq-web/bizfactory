/**
 * Règle unique pour les chiffres financiers affichés dans l'application.
 *
 * Seules les commandes réellement encaissées comptent comme une vente :
 * - `payment_status === "paid"` est écrit par le webhook Stripe, pas par le
 *   navigateur ;
 * - `payment_mode === "test"` est une simulation et ne doit jamais gonfler un
 *   chiffre présenté comme du chiffre d'affaires.
 *
 * Les remboursements ont leur propre `payment_status` ("refunded"), donc ils
 * sont déjà exclus par le premier filtre.
 */
export interface PaidOrderLike {
  total?: number | string | null;
  payment_status?: string | null;
  payment_mode?: string | null;
  order_currency?: string | null;
}

export function isPaidOrder(order: PaidOrderLike): boolean {
  return order?.payment_status === "paid" && order?.payment_mode !== "test";
}

export function selectPaidOrders<T extends PaidOrderLike>(orders: T[]): T[] {
  return orders.filter(isPaidOrder);
}

export function sumPaidOrders(orders: PaidOrderLike[]): number {
  return Math.round(
    selectPaidOrders(orders).reduce((sum, order) => sum + (Number(order.total) || 0), 0) * 100,
  ) / 100;
}
