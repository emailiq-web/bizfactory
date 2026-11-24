import { describe, expect, it } from "vitest";
import { isPaidOrder, selectPaidOrders, sumPaidOrders } from "../lib/paidSales";

const order = (overrides: Record<string, unknown> = {}) => ({
  total: 100,
  payment_status: "paid",
  payment_mode: "card",
  ...overrides,
});

describe("chiffres financiers affichés", () => {
  it("ne compte que les commandes payées et non simulées", () => {
    expect(isPaidOrder(order())).toBe(true);
    expect(isPaidOrder(order({ payment_status: "pending" }))).toBe(false);
    expect(isPaidOrder(order({ payment_status: "failed" }))).toBe(false);
    expect(isPaidOrder(order({ payment_status: "refunded" }))).toBe(false);
    expect(isPaidOrder(order({ payment_status: "cancelled" }))).toBe(false);
    expect(isPaidOrder(order({ payment_mode: "test" }))).toBe(false);
  });

  it("exclut les simulations d'une liste de ventes", () => {
    const orders = [
      order({ id: "paid" }),
      order({ id: "test", payment_mode: "test", total: 999 }),
      order({ id: "pending", payment_status: "pending", total: 999 }),
      order({ id: "refunded", payment_status: "refunded", total: 999 }),
    ];
    expect(selectPaidOrders(orders).map((o: any) => o.id)).toEqual(["paid"]);
  });

  it("additionne seulement les montants réellement encaissés", () => {
    expect(
      sumPaidOrders([
        order({ total: 10.5 }),
        order({ total: 20.25 }),
        order({ total: 999, payment_mode: "test" }),
        order({ total: 999, payment_status: "pending" }),
        order({ total: 999, payment_status: "refunded" }),
      ]),
    ).toBe(30.75);
  });

  it("renvoie zéro sur une liste vide ou sans montant valide", () => {
    expect(sumPaidOrders([])).toBe(0);
    expect(sumPaidOrders([order({ total: null }), order({ total: "abc" })])).toBe(0);
  });
});
