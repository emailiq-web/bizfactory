import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Lock, ShoppingBag } from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { formatPrice } from "../lib/utils";
import { supabase } from "../lib/supabase";
import { EdgeError, invokeEdge } from "../lib/edge";
import { checkoutErrorMessage } from "../lib/checkoutErrors";
import { isStripeConfigured, isStripeTestMode } from "../lib/stripe";
import { priceLine, shippingFee, useConversionOffers } from "../lib/conversion";

type StoredLine = { productId: string; quantity: number };
type Receipt = { id: string; total: number; order_currency: string; payment_status: string };
type Result = { order?: { id: string; total: number }; checkoutUrl?: string; pending?: boolean };

function readCart(storeId: string): StoredLine[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem("checkout_cart_" + storeId) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(item => item && typeof item.productId === "string" && Number.isInteger(item.quantity) && item.quantity > 0)
      .map(({ productId, quantity }) => ({ productId, quantity }));
  } catch { return []; }
}

function PaymentReceipt({ storeId, session }: { storeId: string; session: string }) {
  const receipt = useQuery({
    queryKey: ["store-payment-receipt", storeId, session],
    queryFn: () => invokeEdge<Receipt>("place-order", { action: "receipt", storeId, session }),
    refetchInterval: query => query.state.data?.payment_status === "pending" && query.state.dataUpdateCount < 12 ? 2500 : false,
    retry: 1,
  });
  const paid = receipt.data?.payment_status === "paid";
  useEffect(() => {
    if (paid) {
      sessionStorage.removeItem("checkout_cart_" + storeId);
      sessionStorage.removeItem("checkout_attempt_" + storeId);
    }
  }, [paid, storeId]);
  return <div aria-live="polite"><GlassCard className="space-y-4 p-6">
    <h1 className="text-2xl font-semibold">{paid ? "Paiement confirmé" : receipt.data?.payment_status === "failed" ? "Paiement annulé" : "Vérification du paiement"}</h1>
    {paid && receipt.data && <p>Commande #{receipt.data.id.slice(-8).toUpperCase()} · {formatPrice(receipt.data.total, receipt.data.order_currency, "fr-FR")}</p>}
    {receipt.data?.payment_status === "pending" && <p>Nous attendons la confirmation de Stripe.</p>}
    {receipt.isError && <p role="alert">{checkoutErrorMessage(receipt.error, "Impossible de lire la confirmation pour le moment.")}</p>}
    {!paid && <Button variant="outline" onClick={() => receipt.refetch()}>Actualiser</Button>}
  </GlassCard></div>;
}

function StoreCheckout({ storeId }: { storeId: string }) {
  const cache = useQueryClient();
  const [cart] = useState(() => readCart(storeId));
  const [customer, setCustomer] = useState({ name: "", email: "", address: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Result | null>(null);
  const offers = useConversionOffers(storeId);
  const catalog = useQuery({ queryKey: ["checkout-catalog", storeId, cart], queryFn: async () => {
    const shop = await supabase.from("stores").select("id,name,currency").eq("id", storeId).eq("status", "active").single();
    if (shop.error) throw shop.error;
    const products = cart.length ? await supabase.from("products").select("id,name,price,stock").eq("store_id", storeId).eq("status", "active").in("id", cart.map(i => i.productId)) : { data: [], error: null };
    if (products.error) throw products.error;
    return { shop: shop.data, products: products.data || [] };
  } });
  const currency = catalog.data?.shop.currency || "EUR";
  const money = (amount: number) => formatPrice(amount, currency, "fr-FR");
  const lines = cart.map(line => {
    const product = catalog.data?.products.find(p => p.id === line.productId);
    return { ...line, product, price: priceLine(line.productId, product?.price || 0, line.quantity, offers.data || [], currency) };
  });
  const subtotal = Math.round(lines.reduce((sum, l) => sum + l.price.total, 0) * 100) / 100;
  const shipping = shippingFee(subtotal, currency);
  const total = Math.round((subtotal + shipping) * 100) / 100;
  const unavailable = lines.some(l => !l.product || l.quantity > l.product.stock);
  const live = isStripeConfigured();
  // Le mode est déduit de la clé publique : une clé `pk_test_` doit rester un
  // parcours de test côté serveur, même si une clé secrète est configurée.
  const paymentMode = live && !isStripeTestMode() ? "live" : "test";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending || !cart.length || unavailable) return;
    setSending(true); setError("");
    try {
      const signature = JSON.stringify([cart, total, currency, customer, live]);
      const storageKey = "checkout_attempt_" + storeId;
      const previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      const key = previous?.signature === signature ? previous.key : crypto.randomUUID();
      sessionStorage.setItem(storageKey, JSON.stringify({ signature, key }));
      const response = await invokeEdge<Result>("place-order", { storeId, items: cart, customer, idempotencyKey: key,
        mode: paymentMode, expectedTotal: total, expectedCurrency: currency });
      if (response.checkoutUrl) { window.location.assign(response.checkoutUrl); return; }
      if (!response.order) throw new Error("La commande doit être vérifiée.");
      setDone(response);
      sessionStorage.removeItem("checkout_cart_" + storeId); sessionStorage.removeItem(storageKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de confirmer la commande.");
      if (err instanceof EdgeError && err.code === "checkout_changed") {
        sessionStorage.removeItem("checkout_attempt_" + storeId);
        await Promise.all([catalog.refetch(), cache.invalidateQueries({ queryKey: ["conversion-offers", storeId] })]);
      }
    } finally { setSending(false); }
  }

  if (done?.order) return <GlassCard className="space-y-3 p-6"><h1 className="text-2xl font-semibold">{done.pending ? "Paiement en cours de confirmation" : live ? "Commande confirmée" : "Commande de test confirmée"}</h1>
    <p>Commande #{done.order.id.slice(-8).toUpperCase()} · {money(done.order.total)}</p></GlassCard>;
  if (catalog.isError || offers.isError) {
    const firstError = catalog.error ?? offers.error;
    return <p role="alert">{checkoutErrorMessage(firstError, "Le panier est indisponible.")} <button className="underline" onClick={() => { void catalog.refetch(); void offers.refetch(); }}>Réessayer</button></p>;
  }
  if (!catalog.data || !offers.data) return <p role="status">Chargement du panier…</p>;
  if (!cart.length) return <p>Votre panier est vide.</p>;
  return <>
    <h1 className="mb-5 text-3xl font-bold">{catalog.data.shop.name}</h1>
    <div className="grid gap-5 md:grid-cols-2">
      <GlassCard className="space-y-4 p-6"><h2 className="flex items-center gap-2 text-xl font-semibold"><ShoppingBag size={18} />Votre commande</h2>
        {lines.map(l => <div key={l.productId} className="flex justify-between gap-3 border-b border-foreground/10 pb-3 text-sm"><div>
          <strong>{l.product?.name || "Article indisponible"}</strong><p>Quantité · {l.quantity}</p>
          {l.price.offer && <p className="text-teal-500">{l.price.offer.title} · économie de {money(l.price.savings)}</p>}</div><span>{money(l.price.total)}</span></div>)}
        <p className="flex justify-between"><span>Livraison</span><span>{shipping ? money(shipping) : "Offerte"}</span></p>
        <p className="flex justify-between text-lg font-bold"><span>Total</span><span>{money(total)}</span></p>
      </GlassCard>
      <form onSubmit={submit}><GlassCard className="space-y-4 p-6"><h2 className="text-xl font-semibold">Coordonnées de livraison</h2>
        <label className="block">Nom complet<Input autoComplete="name" required maxLength={160} value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} /></label>
        <label className="block">E-mail<Input autoComplete="email" type="email" required maxLength={254} value={customer.email} onChange={e => setCustomer({ ...customer, email: e.target.value })} /></label>
        <label className="block">Adresse de livraison<Input autoComplete="street-address" required maxLength={1000} value={customer.address} onChange={e => setCustomer({ ...customer, address: e.target.value })} /></label>
        {!live && <p className="text-sm opacity-70">Mode démonstration. La commande met à jour le stock. Aucun montant ne sera débité.</p>}
        {unavailable && <p role="alert">Un article est épuisé ou sa quantité dépasse le stock disponible.</p>}
        {error && <p role="alert" className="text-red-500">{error}</p>}
        <Button className="w-full gap-2" disabled={sending || unavailable}><Lock size={16}/>{sending ? "Préparation…" : live ? "Payer " + money(total) : "Confirmer la commande de test"}</Button>
      </GlassCard></form>
    </div></>;
}

export default function CheckoutPage() {
  const { storeId = "" } = useParams();
  const [search] = useSearchParams();
  const session = search.get("receipt");
  return <main className="mx-auto min-h-screen max-w-4xl space-y-5 px-4 py-10">
    <Link className="inline-flex items-center gap-2 text-sm underline" to={"/store/" + storeId}><ArrowLeft size={16}/>Retour à la boutique</Link>
    {session ? <PaymentReceipt storeId={storeId} session={session}/> : <StoreCheckout key={storeId} storeId={storeId}/>}
  </main>;
}
