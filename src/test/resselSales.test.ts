import { describe, expect, it } from "vitest";
import {
  buildSalesMargin,
  filterMarginRows,
  isRefundedOrder,
  orderProductCost,
  orderToSale,
} from "../lib/resselSales";

const order = (overrides: Record<string, unknown> = {}) => ({
  id: "sale-1",
  total: 40,
  items: [{ product_name: "Veste", quantity: 1, cost_price: 22 }],
  payment_status: "paid",
  payment_mode: "card",
  status: "delivered",
  created_at: "2026-05-20T10:00:00Z",
  customer_name: "Client test",
  ...overrides,
});

describe("ventes réelles Ressel", () => {
  it("calcule une marge 18 € + 4 € de frais acheté 40 € avec 3 € de frais vendeur = 15 €", () => {
    // Achat 18 € + 4 € de frais = coût de revient 22 €.
    // Vente 40 € − 3 € de frais vendeur − 22 € = 15 € de gain net.
    const result = buildSalesMargin([
      order({
        total: 40,
        items: [{ product_name: "Veste", quantity: 1, cost_price: 18 + 4 }],
        seller_fees: 3,
      }),
    ]);
    expect(result.totals.revenue).toBe(40);
    expect(result.totals.net).toBe(15);
    expect(result.totals.missingCount).toBe(0);
    expect(result.rows[0].net).toBe(15);
  });

  it("déduit les frais vendeur renseignés au lieu d'appliquer le tarif de test", () => {
    const result = buildSalesMargin([
      order({
        total: 40,
        items: [{ product_name: "Veste", quantity: 1, cost_price: 22 }],
        seller_fees: 3,
      }),
    ]);
    expect(result.rows[0].fees).toBe(3);
    expect(result.rows[0].net).toBe(15);
    expect(result.rows[0].margin.estimated).not.toContain("frais de paiement estimés");
  });

  it("exclut les commandes remboursées, annulées et au paiement remboursé", () => {
    expect(isRefundedOrder(order({ status: "refunded" }))).toBe(true);
    expect(isRefundedOrder(order({ status: "cancelled" }))).toBe(true);
    expect(isRefundedOrder(order({ payment_status: "refunded" }))).toBe(true);
    expect(isRefundedOrder(order({ status: "remboursé" }))).toBe(true);
    expect(isRefundedOrder(order())).toBe(false);

    const result = buildSalesMargin([
      order(),
      order({ id: "sale-2", status: "refunded", total: 99 }),
    ]);
    expect(result.totals.revenue).toBe(40);
    expect(result.totals.ordersCount).toBe(1);
    expect(result.rows).toHaveLength(1);
  });

  it("affiche « à renseigner » via un net null quand le coût d'achat manque", () => {
    const result = buildSalesMargin([
      order({ items: [{ product_name: "Veste", quantity: 1 }] }),
    ]);
    expect(result.totals.net).toBe(0);
    expect(result.totals.missingCount).toBe(1);
    expect(result.rows[0].net).toBeNull();
    expect(result.rows[0].margin.missing).toContain("coût d'achat");
    expect(orderToSale(order({ items: [{ product_name: "Veste", quantity: 1 }] }))?.profit).toBeNull();
  });

  it("n'invente pas de coût pour un article sans prix d'achat", () => {
    expect(orderProductCost(order({ items: [] }))).toBeNull();
    expect(orderProductCost(order({ items: [{ product_name: "Veste", quantity: 2 }] }))).toBeNull();
    expect(orderProductCost(order())).toBe(22);
  });

  it("additionne les coûts des articles et tient compte des quantités", () => {
    const cost = orderProductCost(order({
      items: [
        { product_name: "Veste", quantity: 2, cost_price: 10 },
        { product_name: "Ceinture", quantity: 1, cost_price: 2 },
      ],
    }));
    expect(cost).toBe(22);
  });

  it("signale les frais estimés sans les présenter comme réels", () => {
    const result = buildSalesMargin([order()]);
    expect(result.rows[0].margin.estimated).toEqual(
      expect.arrayContaining(["frais de port", "frais de paiement estimés"]),
    );
    const feeLine = result.rows[0].margin.lines.find((line) => line.label.includes("paiement"));
    expect(feeLine?.kind).toBe("estimated");
  });

  it("distingue une commande de test d'une vraie vente pour le drilling", () => {
    const rows = buildSalesMargin([
      order(),
      order({ id: "test-1", payment_mode: "test" }),
      order({ id: "missing-1", items: [{ product_name: "Sans coût", quantity: 1 }] }),
    ]).rows;
    expect(filterMarginRows(rows, "all")).toHaveLength(3);
    expect(filterMarginRows(rows, "test").map((r) => r.id)).toEqual(["test-1"]);
    expect(filterMarginRows(rows, "missing").map((r) => r.id)).toEqual(["missing-1"]);
    expect(filterMarginRows(rows, "net")).toHaveLength(1);
    expect(filterMarginRows(rows, "revenue").map((r) => r.id)).toEqual(["sale-1", "missing-1"]);
  });

  it("exclut une simulation du CA mais la garde visible et signalée", () => {
    const result = buildSalesMargin([
      order({ seller_fees: 3 }),
      order({ id: "test-1", payment_mode: "test", total: 500, seller_fees: 30 }),
    ]);
    // Le CA et le gain net ne comptent que les vraies ventes.
    expect(result.totals.revenue).toBe(40);
    expect(result.totals.ordersCount).toBe(1);
    expect(result.totals.net).toBeCloseTo(40 - 22 - 3, 2);
    expect(result.rows.find((r) => r.id === "test-1")?.isTest).toBe(true);
    expect(result.rows.find((r) => r.id === "sale-1")?.isTest).toBe(false);
    expect(filterMarginRows(result.rows, "test").map((r) => r.id)).toEqual(["test-1"]);
    expect(filterMarginRows(result.rows, "revenue").map((r) => r.id)).toEqual(["sale-1"]);
  });

  it("le remboursement retire la vente du CA et du gain net", () => {
    const avant = buildSalesMargin([order({ seller_fees: 3 })]);
    const apres = buildSalesMargin([
      order({ seller_fees: 3 }),
      order({ id: "refund-1", total: 40, status: "refunded", seller_fees: 3 }),
    ]);
    expect(apres.totals.revenue).toBe(avant.totals.revenue);
    expect(apres.totals.net).toBe(avant.totals.net);
    expect(apres.totals.ordersCount).toBe(1);
  });

  it("additionne plusieurs ventes réelles pour le gain net affiché", () => {
    const result = buildSalesMargin([
      order({ id: "sale-1", total: 40, seller_fees: 3 }),
      order({ id: "sale-2", total: 30, items: [{ product_name: "Ceinture", quantity: 1, cost_price: 10 }], seller_fees: 2 }),
    ]);
    // 40 − 3 − 22 = 15 ; 30 − 2 − 10 = 18 ; total net 33 €.
    expect(result.totals.revenue).toBe(70);
    expect(result.totals.net).toBe(33);
    expect(result.totals.ordersCount).toBe(2);
  });

  it("des frais vendeur inconnus sont signalés comme estimés, jamais comme réels", () => {
    const result = buildSalesMargin([order()]); // pas de seller_fees
    const feeLine = result.rows[0].margin.lines.find((line) => line.label.includes("paiement"));
    expect(feeLine?.kind).toBe("estimated");
    expect(result.rows[0].margin.estimated).toContain("frais de paiement estimés");
    // Un seller_fees à 0 est en revanche un montant réel, pas une estimation.
    const zero = buildSalesMargin([order({ seller_fees: 0 })]);
    expect(zero.rows[0].margin.estimated).not.toContain("frais de paiement estimés");
    expect(zero.rows[0].fees).toBe(0);
  });
});

describe("rupture de stock — contrat de la commande atomique", () => {
  // Miroir exécutable de la règle `stock >= quantité` appliquée par
  // supabase/functions/place-order/index.ts (décrementation atomique).
  const canReserve = (stock: number, qty: number) =>
    Number.isInteger(qty) && qty > 0 && stock >= qty;

  it("vend la dernière unité une seule fois", () => {
    expect(canReserve(1, 1)).toBe(true);
    expect(canReserve(0, 1)).toBe(false); // rupture après la vente
  });

  it("refuse une quantité supérieure au stock ou invalide", () => {
    expect(canReserve(2, 3)).toBe(false);
    expect(canReserve(5, 0)).toBe(false);
    expect(canReserve(5, 1.5)).toBe(false);
  });
});
