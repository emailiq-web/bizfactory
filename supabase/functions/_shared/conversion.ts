export type OfferKind = "volume" | "cross_sell" | "sticky" | "section" | "story";
export interface ConversionOffer {
  id: string;
  store_id: string;
  product_id: string;
  title: string;
  kind: OfferKind;
  min_quantity: number | null;
  discount_percent: number | null;
  extra_product_id: string | null;
  published: boolean;
  body_text?: string | null;
  video_url?: string | null;
}

export function priceLine(productId: string, price: number, quantity: number, offers: ConversionOffer[], currency = "EUR") {
  const factor = currency.toUpperCase() === "JPY" ? 1 : 100;
  const listMinor = Math.round(price * factor);
  let best: ConversionOffer | null = null;
  for (const offer of offers) {
    if (offer.published && offer.kind === "volume" && offer.product_id === productId
      && offer.min_quantity != null && quantity >= offer.min_quantity
      && (offer.discount_percent ?? 0) > (best?.discount_percent ?? 0)) best = offer;
  }
  const unitMinor = Math.round(listMinor * (100 - (best?.discount_percent ?? 0)) / 100);
  return { unit: unitMinor / factor, total: unitMinor * quantity / factor,
    savings: (listMinor - unitMinor) * quantity / factor, offer: best };
}

export function shippingFee(subtotal: number, currency = "EUR") {
  return subtotal <= 0 || subtotal >= 50 ? 0 : currency.toUpperCase() === "JPY" ? 6 : 5.99;
}
