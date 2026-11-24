import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { m, AnimatePresence } from "framer-motion";
import { Package, ShoppingCart, ArrowRight, Menu, X, ExternalLink } from "lucide-react";
import { Button } from "../components/ui/button";
import { fetchStorefront } from "../lib/storefront";
import { formatPrice, cn } from "../lib/utils";
import { VolumeOffers, CartSuggestions, ShippingProgress } from "../components/ConversionWidgets";
import { priceLine, useConversionOffers } from "../lib/conversion";
import { useStoreCart } from "../lib/useStoreCart";

const NAV_LINKS = [
  { label: "Shop", href: "#products" },
  { label: "New Arrivals", href: "#products" },
  { label: "Collections", href: "#products" },
  { label: "About", href: "#story" },
];

const FOOTER_LINKS = [
  { title: "Shop", links: [["All Products", "#products"], ["New Arrivals", "#products"], ["Best Sellers", "#products"], ["Sale", "#products"]] },
  { title: "Support", links: [["FAQ", "/contact"], ["Shipping", "/contact"], ["Returns", "/contact"], ["Contact", "/contact"]] },
  { title: "Company", links: [["About", "#story"], ["Careers", "/blog"], ["Press", "/blog"], ["Privacy", "/contact"]] },
];

const SOCIAL_LINKS = ["Instagram", "Twitter", "YouTube"] as const;

export default function StoreBySubdomain({ subdomain }: { subdomain: string }) {
  const navigate = useNavigate();
  const [store, setStore] = useState<any | null>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { cart, update: setCart, remove } = useStoreCart(store?.id);
  const [cartVisible, setCartVisible] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchStorefront(subdomain);
        if (cancelled) return;
        setStore(data.store);
        setProducts(data.products);
        setError(null);
      } catch (e: any) {
        if (!cancelled) setError(typeof e === "string" ? e : "Boutique introuvable");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [subdomain]);

  const { data: offers = [] } = useConversionOffers(store?.id);
  const currency = store?.currency || "EUR";
  const addToCart = (product: any, quantity = 1) => {
    if (quantity <= 0 || (cart[product.id] || 0) >= product.stock) return;
    setCart((prev) => ({ ...prev, [product.id]: Math.min(product.stock, (prev[product.id] || 0) + quantity) }));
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

  const heroTitle = store?.name || "";
  const heroSubtitle = store?.tagline || store?.description || "Discover our latest collection";
  const niche = store?.niche || "Lifestyle";
  const targetAud = store?.target_audience || "Everyone";
  const pricingStr = store?.pricing_strategy || "Premium Quality";

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <Package className="w-14 h-14 mx-auto mb-4 text-neutral-300" />
          <p className="text-neutral-500 mb-4">{error || "Boutique introuvable"}</p>
          <a href="/" className="text-sm text-neutral-900 underline underline-offset-4 hover:no-underline">
            Back to BizFactory
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans antialiased">
      {/* ── Nav ── */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-neutral-100">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold text-white"
              style={{ background: store.primary_color }}
            >
              {(store.name || "S")[0].toUpperCase()}
            </div>
            <span className="font-extrabold text-lg tracking-tight">{store.name}</span>
          </div>
          <ul className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <a href={link.href} className="text-xs font-medium text-neutral-500 hover:text-neutral-900 uppercase tracking-wider transition-colors">{link.label}</a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <button onClick={() => setCartVisible(!cartVisible)} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 transition-colors relative" aria-label="Cart">
              <ShoppingCart className="w-4 h-4 text-neutral-600" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                  style={{ background: store.primary_color }}>
                  {cartCount}
                </span>
              )}
            </button>
            <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 transition-colors" aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={menuOpen}>
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <ul className="md:hidden absolute top-16 left-0 right-0 bg-white border-b border-neutral-100 px-6 py-3 shadow-lg">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <a href={link.href} onClick={() => setMenuOpen(false)} className="block py-3 text-sm font-medium text-neutral-700 hover:text-neutral-900">{link.label}</a>
              </li>
            ))}
          </ul>
        )}
      </nav>

      {/* ── Hero ── */}
      <section className="relative min-h-[80vh] flex items-center overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${store.primary_color} 0%, ${store.secondary_color || store.primary_color} 100%)` }}>
        <div className="absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: "radial-gradient(circle at 25% 25%, #fff 1px, transparent 1px), radial-gradient(circle at 75% 75%, #fff 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        <div className="relative z-10 max-w-7xl mx-auto px-6 w-full pt-24 pb-16">
          <m.span initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="inline-block px-4 py-1.5 rounded-full bg-white/15 backdrop-blur text-xs font-semibold text-white/90 uppercase tracking-widest mb-6">
            {niche}
          </m.span>
          <m.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-[clamp(48px,10vw,110px)] font-black tracking-[-0.04em] leading-[0.92] text-white max-w-4xl">
            {heroTitle}
          </m.h1>
          <m.p initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-white/70 mt-5 max-w-lg leading-relaxed">
            {heroSubtitle}
          </m.p>
          <m.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="flex gap-4 mt-8 flex-wrap">
            <a href="#products"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white text-neutral-900 font-semibold text-sm hover:-translate-y-0.5 transition-all shadow-lg hover:shadow-xl">
              Shop Collection <ArrowRight className="w-4 h-4" />
            </a>
            <a href="#story"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border-2 border-white/30 text-white font-semibold text-sm hover:border-white/60 hover:-translate-y-0.5 transition-all">
              Our Story
            </a>
          </m.div>
          <m.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
            className="flex gap-10 mt-12 flex-wrap">
            <div>
              <p className="text-2xl font-extrabold text-white">{products.length}</p>
              <p className="text-xs text-white/50 uppercase tracking-widest mt-0.5">Products</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-white">{targetAud}</p>
              <p className="text-xs text-white/50 uppercase tracking-widest mt-0.5">For</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-white">{pricingStr}</p>
              <p className="text-xs text-white/50 uppercase tracking-widest mt-0.5">Pricing</p>
            </div>
          </m.div>
        </div>
      </section>

      {/* ── Products ── */}
      <section id="products" className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-end justify-between mb-12 flex-wrap gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] mb-2" style={{ color: store.primary_color }}>Collection</p>
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">Featured Products</h2>
              <p className="text-neutral-400 text-sm mt-2">Curated just for you — explore our latest drops.</p>
            </div>
            <a href="#products" className="text-xs font-semibold flex items-center gap-1 hover:gap-2 transition-all whitespace-nowrap" style={{ color: store.primary_color }}>
              View All <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {products.map((product, i) => (
              <m.div key={product.id}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="group bg-white rounded-2xl overflow-hidden border border-neutral-100 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300">
                <div className="aspect-square bg-neutral-100 flex items-center justify-center overflow-hidden">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <Package className="w-16 h-16 text-neutral-300" />
                  )}
                  {i === 0 && (
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ background: store.primary_color }}>Featured</span>
                  )}
                </div>
                <div className="p-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400 mb-1">
                    {product.category || store.niche || "General"}
                  </p>
                  <h3 className="font-semibold text-base tracking-tight mb-1"><a href={"/store/" + store.id + "/products/" + product.id}>{product.name}</a></h3>
                  <VolumeOffers product={product} inCart={cart[product.id] || 0} offers={offers} currency={currency} add={qty => addToCart(product, qty)} />
                  <p className="text-xs text-neutral-400 line-clamp-2 mb-4 leading-relaxed">{product.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-bold tracking-tight">{formatPrice(product.price, store.currency)}</span>
                    <button onClick={() => addToCart(product)} disabled={product.stock === 0}
                      className={cn(
                        "text-xs font-semibold px-4 py-2 rounded-full transition-all",
                        product.stock > 0
                          ? "bg-neutral-100 text-neutral-600 hover:text-white hover:-translate-y-0.5"
                          : "bg-neutral-50 text-neutral-300 cursor-not-allowed",
                      )}
                      style={product.stock > 0 ? { ["--hover-bg" as string]: store.primary_color } : {}}
                      onMouseEnter={(e) => { if (product.stock > 0) (e.currentTarget as HTMLElement).style.background = store.primary_color; (e.currentTarget as HTMLElement).style.color = "#fff"; }}
                      onMouseLeave={(e) => { if (product.stock > 0) { (e.currentTarget as HTMLElement).style.background = ""; (e.currentTarget as HTMLElement).style.color = ""; }}}
                    >
                      {product.stock > 0 ? "Shop Now" : "Sold Out"}
                    </button>
                  </div>
                </div>
              </m.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Story ── */}
      <section id="story" className="py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-16 items-center">
          <div className="aspect-[4/5] rounded-3xl flex items-center justify-center relative overflow-hidden"
            style={{ background: `linear-gradient(135deg, ${store.primary_color}11, ${store.secondary_color || store.primary_color}11)` }}>
            <div className="absolute inset-0 opacity-[0.03]"
              style={{ background: `radial-gradient(circle at 50% 50%, ${store.primary_color} 0%, transparent 50%)`, backgroundSize: "200% 200%" }} />
            <div className="relative z-10 text-center p-12">
              <div className="w-20 h-20 mx-auto rounded-2xl flex items-center justify-center mb-6"
                style={{ background: `linear-gradient(135deg, ${store.primary_color}, ${store.secondary_color || store.primary_color})` }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.5">
                  <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
                </svg>
              </div>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] mb-3" style={{ color: store.primary_color }}>Our Story</p>
            <h3 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-5">Born from passion, built for {targetAud}</h3>
            <p className="text-neutral-500 leading-relaxed mb-4">
              {store.description || `Welcome to ${store.name}. We believe in quality, design, and purpose. Every product in our collection is carefully selected to bring you the best experience.`}
            </p>
            <p className="text-neutral-500 leading-relaxed mb-6">
              Our mission is simple: deliver exceptional {niche.toLowerCase()} products that inspire and empower. Join thousands of satisfied customers worldwide.
            </p>
            <a href="#story" className="inline-flex items-center gap-1 text-sm font-semibold hover:gap-2 transition-all" style={{ color: store.primary_color }}>
              Learn more <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* ── Newsletter ── */}
      <section className="py-24 px-6 text-center" style={{ background: "#111" }}>
        <div className="max-w-lg mx-auto">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-3">Stay in the loop</h2>
          <p className="text-neutral-400 text-sm leading-relaxed mb-8">
            Be the first to know about new drops, exclusive offers, and behind-the-scenes content.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); alert("Thanks for subscribing!"); }}
            className="flex gap-3 max-w-sm mx-auto">
            <input type="email" placeholder="Enter your email" required
              className="flex-1 px-5 py-3 rounded-full bg-white/5 border border-white/10 text-white text-sm placeholder:text-white/50 outline-none focus:border-white/30 transition-colors" />
            <Button type="submit" className="rounded-full px-6 font-semibold bg-white text-neutral-900 hover:bg-neutral-100">
              Subscribe
            </Button>
          </form>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-neutral-100 py-16 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-12">
            <div className="col-span-2 md:col-span-1">
              <h3 className="font-extrabold text-lg tracking-tight mb-3">{store.name}</h3>
              <p className="text-xs text-neutral-500 leading-relaxed max-w-xs">{store.tagline}</p>
            </div>
            {FOOTER_LINKS.map((group) => (
              <div key={group.title}>
                <h4 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-neutral-400 mb-4">{group.title}</h4>
                <ul className="space-y-2.5">
                  {group.links.map(([label, href]) => (
                    <li key={label}><a href={href} className="text-xs text-neutral-500 hover:text-neutral-900 transition-colors">{label}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-neutral-200 pt-6 flex items-center justify-between flex-wrap gap-4">
            <p className="text-[11px] text-neutral-400">&copy; {new Date().getFullYear()} {store.name}. All rights reserved.</p>
            <div className="flex gap-3">
              {SOCIAL_LINKS.map((name) => (
                <a key={name} href={`https://www.${name.toLowerCase()}.com/`} target="_blank" rel="noopener noreferrer" aria-label={name}
                  className="w-9 h-9 rounded-full bg-neutral-200/50 flex items-center justify-center hover:bg-neutral-200 transition-colors">
                  <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* ── Cart Slideout ── */}
      <AnimatePresence>
        {cartVisible && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setCartVisible(false)} />
            <m.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="relative w-full max-w-md bg-white p-6 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-bold text-lg flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5" /> Your Cart
                </h2>
                <button onClick={() => setCartVisible(false)} className="text-xs text-neutral-400 hover:text-neutral-900 transition-colors">Close</button>
              </div>
              {cartCount === 0 ? (
                <div className="text-center py-16 text-neutral-300">
                  <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm">Your cart is empty</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {products.filter((p) => cart[p.id]).map((p) => (
                    <div key={p.id} className="flex items-center justify-between bg-neutral-50 rounded-xl p-3">
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-neutral-400">Qty: {cart[p.id]}</p>
                        <button className="text-xs underline" onClick={() => remove(p.id)}>Retirer</button>
                      </div>
                      <span className="text-sm font-semibold">{formatPrice(priceLine(p.id, p.price, cart[p.id], offers, currency).total, currency)}</span>
                    </div>
                  ))}
                  <CartSuggestions products={products} cart={cart} offers={offers} currency={currency} add={addToCart}/>
                  <ShippingProgress total={cartTotal} currency={currency} />
                  <div className="border-t border-neutral-100 pt-4 mt-4">
                    <div className="flex justify-between text-lg font-bold mb-4">
                      <span>Total</span>
                      <span>{formatPrice(cartTotal, store.currency)}</span>
                    </div>
                    <Button className="w-full gap-2 rounded-xl" size="lg" onClick={goToCheckout}>
                      Checkout <ArrowRight className="w-4 h-4" />
                    </Button>
                    <p className="text-[10px] text-neutral-300 text-center mt-2">Secure checkout</p>
                  </div>
                </div>
              )}
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
