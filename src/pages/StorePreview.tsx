import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { m } from "framer-motion";
import { ShoppingBag, Package, ArrowLeft, ShoppingCart, Plus, Zap, ArrowRight } from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { useStore, useProducts } from "../lib/queries";
import { formatPrice } from "../lib/utils";
import { cartRecovery } from "../lib/cartRecovery";
import { VolumeOffers, CartSuggestions, ProductSections, ShippingProgress } from "../components/ConversionWidgets";
import { priceLine, useConversionOffers } from "../lib/conversion";
import { useStoreCart } from "../lib/useStoreCart";
import { isStripeConfigured } from "../lib/stripe";

export default function StorePreview() {
  const { id, productId } = useParams<{ id: string; productId?: string }>();
  const navigate = useNavigate();
  const { data: store } = useStore(id!);
  const { data: allProducts = [] } = useProducts(id);
  const { data: offers = [] } = useConversionOffers(id);
  const currency = store?.currency || "EUR";
  const { cart, update: setCart, remove } = useStoreCart(id);
  const [cartVisible, setCartVisible] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const products = id ? allProducts.filter((p) => p.store_id === id && p.status === "active") : [];
  const focusedProduct = productId ? products.find((p) => p.id === productId) || null : null;
  const sticky = focusedProduct && offers.find(o => o.kind === "sticky" && o.product_id === focusedProduct.id);
  const price = (value: number) => formatPrice(value, store?.currency || "EUR", "fr-FR");

  useEffect(() => {
    if (store && Object.keys(cart).length > 0 && !sessionId) {
      const sid = cartRecovery.createSession(store.id, "visitor@example.com", "Visitor");
      setSessionId(sid.id);
    }
  }, [cart, store, sessionId]);

  const addToCart = (product: any, quantity = 1) => {
    quantity = Math.min(quantity, product.stock - (cart[product.id] || 0));
    if (quantity < 1) return;
    let sid = sessionId;
    if (!sid && store) {
      const session = cartRecovery.createSession(store.id, "visitor@example.com", "Visitor");
      sid = session.id;
      setSessionId(sid);
    }
    setCart((prev) => ({ ...prev, [product.id]: Math.min(product.stock, (prev[product.id] || 0) + quantity) }));
    if (sid) {
      cartRecovery.addItem(sid, {
        productId: product.id,
        productName: product.name,
        price: product.price,
        quantity,
      });
    }
    setCartVisible(true);
  };

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);
  const cartTotal = products
    .filter((p) => cart[p.id])
    .reduce((sum, p) => sum + priceLine(p.id, p.price, cart[p.id], offers, currency).total, 0);

  const goToCheckout = () => {
    const items = products.filter((p) => cart[p.id]).map((p) => ({
      productId: p.id, productName: p.name, price: p.price, quantity: cart[p.id], image: p.image_url,
    }));
    sessionStorage.setItem(`checkout_cart_${store!.id}`, JSON.stringify(items));
    navigate(`/checkout/${store!.id}`);
  };

  if (!store) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <Package className="w-12 h-12 mx-auto mb-4 text-foreground/20" />
          <p className="text-foreground/50">Chargement de la boutique…</p>
        </div>
      </div>
    );
  }

  if (store.status && store.status !== "active") {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center px-4">
        <div className="text-center">
          <Package className="w-12 h-12 mx-auto mb-4 text-foreground/20" />
          <p className="text-foreground/70 font-semibold">Cette boutique n’est pas encore publiée.</p>
          <p className="text-foreground/50 text-sm mt-2">Revenez lorsque le vendeur l’aura activée.</p>
        </div>
      </div>
    );
  }

  if (productId && !focusedProduct) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center px-4">
        <div className="text-center">
          <Package className="w-12 h-12 mx-auto mb-4 text-foreground/20" />
          <p className="text-foreground/70 font-semibold">Cet article n’est plus disponible.</p>
          <Link to={`/store/${id}`} className="mt-3 inline-flex items-center gap-1 text-sm text-sky-400 hover:underline">
            <ArrowLeft className="w-4 h-4" /> Voir les autres articles
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={sticky ? "min-h-screen bg-black pb-24" : "min-h-screen bg-black"}>
      {/* Store Header */}
      <div className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            background: `linear-gradient(135deg, ${store.primary_color}, ${store.secondary_color})`,
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 py-12">
          <Link to="/" className="inline-flex items-center gap-1 text-sm text-foreground/60 hover:text-foreground mb-6 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Retour à BizFactory
          </Link>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-xl"
                  style={{ background: `linear-gradient(135deg, ${store.primary_color}, ${store.secondary_color})` }}
                >
                  <Zap className="w-6 h-6 text-foreground" />
                </div>
                <div>
                  <h1 className="font-grotesk text-3xl font-bold">{store.name}</h1>
                  <p className="text-foreground/50">{store.tagline}</p>
                </div>
              </div>
              <Badge variant="outline" className="mt-2 text-xs">
                {store.niche}
              </Badge>
            </div>
            <div className="text-right">
              <div className="text-sm text-foreground/50">{store.target_audience}</div>
              <div className="text-xs text-foreground/50">{store.pricing_strategy}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Catalogue ou fiche partagée */}
      <div className={`mx-auto px-4 py-8 ${focusedProduct ? "max-w-3xl" : "max-w-6xl"}`}>
        <div className="flex items-center justify-between mb-8">
          <div>
            {focusedProduct && (
              <Link to={`/store/${id}`} className="mb-2 inline-flex items-center gap-1 text-sm text-foreground/60 hover:text-foreground transition-colors">
                <ArrowLeft className="w-4 h-4" /> Tous les articles
              </Link>
            )}
            <h2 className="font-grotesk text-xl font-semibold">
              {focusedProduct ? focusedProduct.name : `Articles (${products.length})`}
            </h2>
          </div>
          <button
            onClick={() => setCartVisible(!cartVisible)}
            className="relative p-2 rounded-lg hover:bg-foreground/5 text-foreground/50 hover:text-foreground transition-colors"
          >
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-sky-500 rounded-full flex items-center justify-center text-[10px] font-bold text-foreground">
                {cartCount}
              </span>
            )}
          </button>
        </div>

        {focusedProduct ? (
          <GlassCard className="overflow-hidden">
            <div className="aspect-[4/3] sm:aspect-[16/9] bg-foreground/[0.02] flex items-center justify-center">
              {focusedProduct.image_url ? (
                <img src={focusedProduct.image_url} alt={focusedProduct.name} className="w-full h-full object-cover" />
              ) : (
                <Package className="w-20 h-20 text-foreground/10" />
              )}
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                  <p className="text-xs text-foreground/60">{focusedProduct.category}</p>
                  {focusedProduct.condition && (
                    <span className="inline-block mt-2 rounded-full bg-purple-500/15 text-purple-300 text-[10px] font-semibold px-2 py-1">
                      {focusedProduct.condition}
                    </span>
                  )}
                </div>
                <span className="font-bold text-2xl">{price(focusedProduct.price)}</span>
              </div>
              <p className="text-sm text-foreground/60 leading-relaxed mb-5">
                {focusedProduct.description || "Aucune description pour cet article."}
              </p>
              <VolumeOffers product={focusedProduct} inCart={cart[focusedProduct.id] || 0} offers={offers} currency={currency} add={qty => addToCart(focusedProduct, qty)} />
              <ProductSections productId={focusedProduct.id} offers={offers} />
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <span className="text-xs text-foreground/50">
                  {focusedProduct.stock > 0 ? `${focusedProduct.stock} en stock` : "Épuisé"}
                </span>
                <Button
                  onClick={() => addToCart(focusedProduct)}
                  disabled={focusedProduct.stock === 0}
                  className="gap-2"
                  size="lg"
                >
                  <Plus className="w-4 h-4" /> Ajouter au panier
                </Button>
              </div>
              {!isStripeConfigured() && <p className="mt-4 text-[11px] text-foreground/40">Commande de démonstration · aucun paiement réel.</p>}
            </div>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product, i) => (
              <m.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <GlassCard className="overflow-hidden">
                  <Link to={`/store/${id}/products/${product.id}`} className="block aspect-square bg-foreground/[0.02]">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center"><Package className="w-16 h-16 text-foreground/10" /></div>
                    )}
                  </Link>
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <Link to={`/store/${id}/products/${product.id}`} className="font-grotesk font-semibold hover:underline">
                          {product.name}
                        </Link>
                        <p className="text-xs text-foreground/60">{product.category}</p>
                        {product.condition && (
                          <span className="inline-block mt-2 rounded-full bg-purple-500/15 text-purple-300 text-[10px] font-semibold px-2 py-1">
                            {product.condition}
                          </span>
                        )}
                      </div>
                      <span className="font-bold text-lg">{price(product.price)}</span>
                    </div>
                    <p className="text-xs text-foreground/50 mb-3 line-clamp-2">{product.description}</p>
                    <VolumeOffers product={product} inCart={cart[product.id] || 0} offers={offers} currency={currency} add={qty => addToCart(product, qty)} />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 text-xs text-foreground/50">
                        <span>{product.stock > 0 ? `${product.stock} en stock` : "Épuisé"}</span>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => addToCart(product)}
                        disabled={product.stock === 0}
                        className="gap-1"
                      >
                        <Plus className="w-3 h-3" /> Ajouter
                      </Button>
                    </div>
                  </div>
                </GlassCard>
              </m.div>
            ))}
          </div>
        )}
      </div>

      {/* Cart Slideout */}
      {focusedProduct && !cartVisible && sticky && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-foreground/15 bg-background p-4">
          <span>{focusedProduct.name} · {price(focusedProduct.price)}</span>
          <Button disabled={(cart[focusedProduct.id] || 0) >= focusedProduct.stock} onClick={() => addToCart(focusedProduct)}>
            {sticky.title}
          </Button>
        </div>
      )}
      {cartVisible && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/60" onClick={() => setCartVisible(false)} />
          <m.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            className="relative w-full max-w-md bg-[#0a0a1a] border-l border-foreground/10 p-6 overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-grotesk text-lg font-semibold flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" /> Votre panier
              </h2>
              <button onClick={() => setCartVisible(false)} className="text-foreground/50 hover:text-foreground text-sm">
                Fermer
              </button>
            </div>

            {cartCount === 0 ? (
              <div className="text-center py-12 text-foreground/50">
                <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">Votre panier est vide</p>
              </div>
            ) : (
              <div className="space-y-4">
                {products
                  .filter((p) => cart[p.id])
                  .map((p) => (
                    <div key={p.id} className="flex items-center justify-between glass rounded-xl p-3">
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-foreground/60">Quantité : {cart[p.id]}</p>
                        <button className="text-xs underline" onClick={() => remove(p.id)}>Retirer</button>
                      </div>
                      <span className="text-sm font-semibold">{price(priceLine(p.id, p.price, cart[p.id], offers, currency).total)}</span>
                    </div>
                  ))}
                <CartSuggestions products={products} cart={cart} offers={offers} currency={currency} add={addToCart}/>
                <ShippingProgress total={cartTotal} currency={currency} />
                <div className="border-t border-foreground/10 pt-4 mt-4">
                  <div className="flex justify-between text-lg font-bold mb-4">
                    <span>Total</span>
                    <span className="text-gradient">{price(cartTotal)}</span>
                  </div>
                  <Button className="w-full gap-2" size="lg" onClick={goToCheckout}>
                    <ShoppingBag className="w-4 h-4" /> Commander <ArrowRight className="w-4 h-4" />
                  </Button>
                  {!isStripeConfigured() && <p className="text-xs text-foreground/50 text-center mt-2">Commande de démonstration · aucun paiement réel</p>}
                </div>
              </div>
            )}
          </m.div>
        </div>
      )}
    </div>
  );
}
