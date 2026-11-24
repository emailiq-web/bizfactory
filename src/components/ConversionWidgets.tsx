import { priceLine } from "../lib/conversion";
import type { ConversionOffer } from "../lib/conversion";
import { formatPrice } from "../lib/utils";

type Item = { id: string; name: string; price: number; stock: number };

export function ProductSections({ productId, offers }: { productId: string; offers: ConversionOffer[] }) {
  return <>{offers.filter(o => o.published && o.product_id === productId && (o.kind === "section" || o.kind === "story")).map(o =>
    <section key={o.id} className="my-4 rounded-xl border border-foreground/15 p-4"><h3 className="font-semibold">{o.title}</h3>
      {o.kind === "section" && <p className="mt-2 whitespace-pre-line text-sm">{o.body_text}</p>}
      {o.kind === "story" && o.video_url?.startsWith("https://") && <video className="mx-auto mt-3 max-h-96 max-w-full" controls playsInline preload="none" src={o.video_url} aria-label={o.title}/>}
    </section>)}</>;
}

export function ShippingProgress({ total, currency }: { total: number; currency: string }) {
  if (total <= 0) return null;
  return <div className="space-y-1 text-sm"><p>{total >= 50 ? "Livraison offerte" : "Encore " + formatPrice(50 - total, currency, "fr-FR") + " pour la livraison offerte"}</p>
    <progress className="h-1.5 w-full accent-teal-500" aria-label="Seuil de livraison offerte" max={50} value={Math.min(50, total)} /></div>;
}

export function VolumeOffers({ product, offers, currency, inCart, add }: {
  product: Item; offers: ConversionOffer[]; currency: string; inCart: number; add: (quantity: number) => void;
}) {
  const tiers = offers.filter(o => o.published && o.kind === "volume" && o.product_id === product.id)
    .sort((a, b) => a.min_quantity! - b.min_quantity!);
  if (!tiers.length) return null;
  return <div className="my-3 grid gap-2">{tiers.map(tier => {
    const count = tier.min_quantity!;
    const price = priceLine(product.id, product.price, count, offers, currency);
    return <button type="button" key={tier.id} disabled={count > product.stock || inCart >= count}
      className="flex items-center justify-between gap-2 rounded-lg border border-teal-500/35 p-3 text-left text-sm disabled:opacity-60"
      onClick={() => add(count - inCart)}>
      <span><strong>{tier.title}</strong><br/>{count} articles · −{price.offer?.discount_percent} %</span>
      <span>{formatPrice(price.total, currency, "fr-FR")}</span>
    </button>;
  })}</div>;
}

export function CartSuggestions<T extends Item>({ products, cart, offers, currency, add }: {
  products: T[]; cart: Record<string, number>; offers: ConversionOffer[]; currency: string; add: (item: T) => void;
}) {
  const shown = new Set<string>();
  const suggestions = offers.flatMap(offer => {
    if (!offer.published || offer.kind !== "cross_sell" || !cart[offer.product_id]) return [];
    const extra = products.find(p => p.id === offer.extra_product_id);
    if (!extra || extra.stock <= 0 || cart[extra.id] || shown.has(extra.id)) return [];
    shown.add(extra.id);
    return [{ offer, extra }];
  });
  return <>{suggestions.map(({ offer, extra }) => <div key={offer.id} className="rounded-xl border border-teal-500/30 p-3 text-sm">
    <p className="font-semibold">{offer.title}</p><p>{extra.name} · {formatPrice(extra.price, currency, "fr-FR")}</p>
    <button className="mt-2 underline" onClick={() => add(extra)}>Ajouter {extra.name}</button>
  </div>)}</>;
}
