/**
 * Transformation des ventes réelles en chiffres affichés par Ressel.
 *
 * Fonctions pures : aucune requête, aucune date « maintenant ». Elles sont
 * utilisées à la fois par les hooks TanStack Query et par les tests, ce qui
 * permet de vérifier un parcours complet (achat, vente, remboursement, frais
 * inconnus) sans base de données.
 */

import { computeMargin, paymentFee } from "./margin";
import type { MarginResult } from "./margin";

export type ResselSale = {
  id: string;
  date: string;
  product: string;
  customer: string;
  /** Montant encaissé (frais de port inclus). */
  amount: number;
  /** Gain net, ou null tant que le coût d'achat est inconnu. */
  profit: number | null;
  status: string;
  platform: string;
  source: "boutique" | "marketplace";
};

export type ResselSaleMarginRow = {
  id: string;
  createdAt: string;
  itemsLabel: string;
  revenue: number;
  productCost: number | null;
  fees: number;
  net: number | null;
  paymentMode: string | null;
  isTest: boolean;
  margin: MarginResult;
};

export type ResselSalesMarginTotals = {
  revenue: number;
  net: number;
  ordersCount: number;
  missingCount: number;
};

export type ResselSalesMarginResult = {
  rows: ResselSaleMarginRow[];
  totals: ResselSalesMarginTotals;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Une commande remboursée ou annulée n'est pas une vente encaissée. */
export function isRefundedOrder(order: any): boolean {
  const status = String(order?.status ?? "").toLowerCase();
  const payment = String(order?.payment_status ?? "").toLowerCase();
  return (
    payment === "refunded" ||
    status === "refunded" ||
    status === "cancelled" ||
    /rembours|refund/i.test(status)
  );
}

/** Coût d'achat total d'une commande ; null si aucun article ne le renseigne. */
export function orderProductCost(order: any): number | null {
  const items: any[] = Array.isArray(order?.items) ? order.items : [];
  let cost: number | null = null;
  for (const item of items) {
    const raw = item?.cost_price;
    if (typeof raw === "number" && Number.isFinite(raw)) {
      const quantity = Number(item?.quantity) || 0;
      cost = (cost ?? 0) + raw * quantity;
    }
  }
  return cost;
}

function itemsLabel(order: any): string {
  const items: any[] = Array.isArray(order?.items) ? order.items : [];
  return (
    items
      .map((item) => {
        const name = item?.product_name || "Article";
        const quantity = Number(item?.quantity) || 0;
        return quantity > 1 ? `${name} ×${quantity}` : name;
      })
      .join(", ") || "Article non précisé"
  );
}

/** Une commande boutique payée devient une ligne de vente. Remboursée → null. */
export function orderToSale(order: any): ResselSale | null {
  if (isRefundedOrder(order)) return null;
  const total = Number(order?.total) || 0;
  const items: any[] = Array.isArray(order?.items) ? order.items : [];
  const seller = sellerFees(order, total);
  const margin = computeMargin({
    revenue: total,
    productCost: orderProductCost(order),
    fees: seller.fees,
    feeLabel: seller.label,
  });
  return {
    id: String(order?.id ?? ""),
    date: String(order?.created_at ?? ""),
    product: items.map((i: any) => i?.product_name || "Article").join(", ") || "Commande boutique",
    customer: String(order?.customer_name || "Client"),
    amount: total,
    profit: margin.net == null ? null : round2(margin.net),
    status: String(order?.status || "payée"),
    platform: "Boutique BizFactory",
    source: "boutique",
  };
}

/**
 * Frais vendeur réellement renseignés sur une commande, sinon estimation.
 * `seller_fees` est le champ métier (frais de la place de marché) ; `fees`
 * est accepté pour compatibilité. Un montant 0 est un montant réel (offert).
 */
function sellerFees(order: any, total: number): { fees: number; estimated: boolean; label: string } {
  const raw = order?.seller_fees ?? order?.fees;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return { fees: Math.round(raw * 100) / 100, estimated: false, label: "Frais vendeur" };
  }
  return { fees: paymentFee(total), estimated: true, label: "frais de paiement estimés" };
}

/**
 * Lignes de marge d'une liste de commandes payées. Les frais de port absents
 * et les frais vendeur non renseignés sont signalés comme estimés : ils ne
 * sont jamais présentés comme des montants réels. Une commande en mode test
 * reste visible mais est marquée `isTest` pour ne pas être confondue avec une
 * vente vérifiée.
 */
export function buildSalesMargin(orders: any[]): ResselSalesMarginResult {
  const rows: ResselSaleMarginRow[] = [];
  let revenue = 0;
  let net = 0;
  let ordersCount = 0;
  let missingCount = 0;

  for (const order of orders) {
    if (isRefundedOrder(order)) continue;
    const total = Number(order?.total) || 0;
    const productCost = orderProductCost(order);
    const seller = sellerFees(order, total);
    const margin = computeMargin({
      revenue: total,
      productCost,
      shippingCost: null,
      fees: seller.fees,
      feeLabel: seller.label,
    });
    // Quand les frais sont estimés, la ligne doit être marquée comme telle
    // même si son montant est déduit du net (sinon l'estimation paraît réelle).
    if (seller.estimated) {
      margin.estimated.push(seller.label);
      for (const line of margin.lines) {
        if (line.label.includes(seller.label)) line.kind = "estimated";
      }
    }
    const paymentMode = order?.payment_mode == null ? null : String(order.payment_mode);
    const isTest = paymentMode === "test";

    // Une commande en mode test est une simulation : elle reste visible dans
    // le détail (marquée « test ») mais n'entre jamais dans le chiffre
    // d'affaires, le gain net ni les compteurs affichés en haut du dashboard.
    if (!isTest) {
      revenue += total;
      ordersCount += 1;
      if (margin.net == null) missingCount += 1;
      else net += margin.net;
    }

    rows.push({
      id: String(order?.id ?? ""),
      createdAt: String(order?.created_at ?? ""),
      itemsLabel: itemsLabel(order),
      revenue: total,
      productCost,
      fees: seller.fees,
      net: margin.net,
      paymentMode,
      isTest,
      margin,
    });
  }

  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    rows,
    totals: {
      revenue: round2(revenue),
      net: round2(net),
      ordersCount,
      missingCount,
    },
  };
}

/**
 * Filtre le détail affiché quand on clique sur un montant du dashboard.
 * `all` conserve tout ; les autres valeurs ciblent une population précise.
 */
export type MarginDrilldown = "all" | "revenue" | "net" | "missing" | "test";

export function filterMarginRows(rows: ResselSaleMarginRow[], view: MarginDrilldown): ResselSaleMarginRow[] {
  switch (view) {
    // Les vues qui correspondent à un montant affiché (CA, gain net, à
    // renseigner) excluent les simulations pour que la somme des lignes
    // affichées égale exactement le montant cliqué.
    case "revenue": return rows.filter((row) => !row.isTest);
    case "net": return rows.filter((row) => row.net != null && !row.isTest);
    case "missing": return rows.filter((row) => row.net == null && !row.isTest);
    case "test": return rows.filter((row) => row.isTest);
    case "all":
    default: return rows;
  }
}

export function isMarginDrilldown(value: string | null | undefined): MarginDrilldown {
  return value === "net" || value === "missing" || value === "test" || value === "revenue"
    ? value
    : "all";
}
