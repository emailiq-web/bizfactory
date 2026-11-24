import { env } from "../config/env.js";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function formatPriceStatic(amount: number, currency?: string): string {
  const currencies: Record<string, { symbol: string; code: string }> = {
    USD: { symbol: "$", code: "USD" }, EUR: { symbol: "€", code: "EUR" },
    GBP: { symbol: "£", code: "GBP" }, XOF: { symbol: "CFA", code: "XOF" },
    XAF: { symbol: "FCFA", code: "XAF" }, MAD: { symbol: "DH", code: "MAD" },
    CAD: { symbol: "CA$", code: "CAD" }, AUD: { symbol: "A$", code: "AUD" },
    JPY: { symbol: "¥", code: "JPY" }, CNY: { symbol: "¥", code: "CNY" },
  };
  const c = currencies[currency || "USD"] || { symbol: "$", code: "USD" };
  const formatted = amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${c.symbol}${formatted}`;
}

function generateProductsHTML(prods: any[], s: any, theme: string): string {
  if (theme === "minimal") {
    return prods.map((p: any, i: number) => `
      <div class="product-card" style="animation-delay:${i * 0.06}s">
        <div class="product-img">${p.image_url ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" />` : `<div class="product-placeholder"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></div>`}</div>
        <div class="product-body">
          <span class="product-cat">${escapeHtml(p.category || "")}</span>
          <h3>${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml((p.description || "").slice(0, 100))}</p>
          <div class="product-foot">
            <span class="product-price">${formatPriceStatic(Number(p.price), s.currency)}</span>
            <span class="product-buy">${p.stock > 0 ? "Shop" : "Sold"}</span>
          </div>
        </div>
      </div>`).join("\n");
  }
  if (theme === "bold") {
    return prods.map((p: any, i: number) => `
      <div class="product-card" style="animation-delay:${i * 0.08}s">
        <div class="product-img">${p.image_url ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" />` : `<div class="product-placeholder"><svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#444" stroke-width="1"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></div>`}
          ${i === 0 ? '<span class="product-badge">NEW</span>' : ""}</div>
        <div class="product-body">
          <h3>${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml((p.description || "").slice(0, 90))}</p>
          <div class="product-foot">
            <span class="product-price">${formatPriceStatic(Number(p.price), s.currency)}</span>
            <span class="product-buy">${p.stock > 0 ? "→" : "✕"}</span>
          </div>
        </div>
      </div>`).join("\n");
  }
  return prods.map((p: any, i: number) => `
    <div class="product-card" style="animation-delay:${i * 0.08}s">
      <div class="product-img">
        ${p.image_url ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" />` : `<div class="product-placeholder"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#999" stroke-width="1"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></div>`}
        ${p.stock <= 3 && p.stock > 0 ? '<span class="product-badge badge-low">Low Stock</span>' : ""}
        ${i === 0 ? '<span class="product-badge badge-feat">Featured</span>' : ""}
      </div>
      <div class="product-body">
        <span class="product-cat">${escapeHtml(p.category || s.niche || "General")}</span>
        <h3>${escapeHtml(p.name)}</h3>
        <p class="product-desc">${escapeHtml((p.description || "").slice(0, 120))}</p>
        <div class="product-foot">
          <span class="product-price">${formatPriceStatic(Number(p.price), s.currency)}</span>
          <span class="product-buy">${p.stock > 0 ? "Shop Now" : "Sold Out"}</span>
        </div>
      </div>
    </div>`).join("\n");
}

export function generateShopHTML(store: any, products: any[], theme: string = "brand"): string {
  const s = store;
  const prods = products.filter((p: any) => p.status === "active");
  const year = new Date().getFullYear();
  const niche = escapeHtml(s.niche || "Lifestyle");
  const targetAud = escapeHtml(s.target_audience || "Everyone");
  const productsHTML = generateProductsHTML(prods, s, theme);

  const rootDomain = env.ROOT_DOMAIN.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  const shopUrl = s.custom_domain ? `https://${s.custom_domain}` : `https://${s.subdomain}.${rootDomain}`;
  const ogImage = s.cover_image_url || `https://og.${rootDomain}/api/og?title=${encodeURIComponent(s.name)}&color=${encodeURIComponent(s.primary_color || "#000")}`;

  const sharedMeta = `
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(s.name)} — Official Website</title>
    <meta name="description" content="${escapeHtml(s.description || s.tagline)}" />
    <meta name="keywords" content="${escapeHtml(s.niche)}, ${escapeHtml(s.name)}, online shop, ${escapeHtml(s.target_audience || "store")}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${shopUrl}" />
    <meta property="og:title" content="${escapeHtml(s.name)} — Official Store" />
    <meta property="og:description" content="${escapeHtml(s.tagline || s.description || "Discover our collection")}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${shopUrl}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:site_name" content="${escapeHtml(s.name)}" />
    <meta property="og:locale" content="en_US" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(s.name)}" />
    <meta name="twitter:description" content="${escapeHtml(s.tagline || s.description || "Discover our collection")}" />
    <meta name="twitter:image" content="${ogImage}" />
    <meta name="theme-color" content="${escapeHtml(s.primary_color || "#000")}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />`;

  const sharedAnim = `
    @keyframes fadeUp { from { opacity:0; transform:translateY(24px); } to { opacity:1; transform:translateY(0); } }
    @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
    @keyframes slideDown { from { opacity:0; transform:translateY(-16px); } to { opacity:1; transform:translateY(0); } }
    html { scroll-behavior: smooth; }
    img { max-width:100%; display:block; }
    a { text-decoration:none; color:inherit; }
    .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border-width:0; }`;

  const sharedFooter = `
  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-grid">
        <div class="footer-brand">
          <h3>${escapeHtml(s.name)}</h3>
          <p>${escapeHtml(s.tagline)}</p>
        </div>
        <div class="footer-col"><h4>Shop</h4><ul><li><a href="#">All Products</a></li><li><a href="#">New Arrivals</a></li><li><a href="#">Best Sellers</a></li><li><a href="#">Sale</a></li></ul></div>
        <div class="footer-col"><h4>Support</h4><ul><li><a href="#">FAQ</a></li><li><a href="#">Shipping</a></li><li><a href="#">Returns</a></li><li><a href="#">Contact</a></li></ul></div>
        <div class="footer-col"><h4>Company</h4><ul><li><a href="#">About</a></li><li><a href="#">Careers</a></li><li><a href="#">Press</a></li><li><a href="#">Privacy</a></li></ul></div>
      </div>
      <div class="footer-bottom">
        <p>&copy; ${year} ${escapeHtml(s.name)}. All rights reserved. Powered by BizFactory.ai</p>
      </div>
    </div>
  </footer>`;

  if (theme === "minimal") {
    return `<!DOCTYPE html><html lang="en"><head>${sharedMeta}<style>
      *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
      body{font-family:'Inter',sans-serif;background:#fff;color:#111;min-height:100vh;-webkit-font-smoothing:antialiased}
      ${sharedAnim}
      .nav{position:fixed;top:0;left:0;right:0;z-index:100;background:#fff;border-bottom:1px solid #eee;animation:slideDown .4s ease-out}
      .nav-inner{max-width:1120px;margin:0 auto;padding:0 24px;height:64px;display:flex;align-items:center;justify-content:space-between}
      .nav-logo{font-weight:700;font-size:18px;letter-spacing:-0.02em;display:flex;align-items:center;gap:8px}
      .nav-logo-mark{width:28px;height:28px;border-radius:6px;display:flex;align-items:center;justify-content:center;background:${s.primary_color};color:#fff;font-size:14px;font-weight:700}
      .nav-links{display:flex;gap:24px;list-style:none}
      .nav-links a{font-size:12px;font-weight:500;color:#888;text-transform:uppercase;letter-spacing:.05em}
      .nav-links a:hover{color:#111}
      .hero{max-width:1120px;margin:96px auto 0;padding:0 24px 80px;animation:fadeUp .6s ease-out}
      .hero h1{font-size:clamp(40px,6vw,72px);font-weight:900;letter-spacing:-0.04em;line-height:.95;max-width:700px}
      .hero p{font-size:18px;color:#666;margin-top:16px;max-width:500px;line-height:1.6}
      .hero-meta{display:flex;gap:32px;margin-top:32px;font-size:13px;color:#999}
      .section{padding:80px 24px}
      .section-inner{max-width:1120px;margin:0 auto}
      .section-label{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.1em;color:${s.primary_color};margin-bottom:8px}
      .section-title{font-size:clamp(24px,3vw,36px);font-weight:800;letter-spacing:-0.03em;margin-bottom:8px}
      .section-desc{color:#999;font-size:14px;max-width:480px;line-height:1.7}
      .section-header{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:40px;flex-wrap:wrap;gap:16px}
      .products-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:20px}
      .product-card{background:#fafafa;border-radius:12px;overflow:hidden;transition:all .3s;animation:fadeUp .5s ease-out both}
      .product-card:hover{background:#f0f0f0}
      .product-img{aspect-ratio:1;background:#f5f5f5;display:flex;align-items:center;justify-content:center;overflow:hidden}
      .product-img img{width:100%;height:100%;object-fit:cover;transition:transform .4s}
      .product-card:hover .product-img img{transform:scale(1.05)}
      .product-placeholder svg{opacity:.3}
      .product-body{padding:16px}
      .product-cat{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:#aaa}
      .product-body h3{font-size:16px;font-weight:600;margin:4px 0;letter-spacing:-0.01em}
      .product-desc{font-size:12px;color:#999;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:4px 0 12px}
      .product-foot{display:flex;align-items:center;justify-content:space-between}
      .product-price{font-size:18px;font-weight:700}
      .product-buy{font-size:11px;font-weight:600;padding:4px 12px;border-radius:999px;background:#111;color:#fff}
      .about{padding:80px 24px;background:#fafafa}
      .about-inner{max-width:1120px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center}
      .about-text h2{font-size:clamp(24px,3vw,36px);font-weight:800;letter-spacing:-0.03em;margin-bottom:16px}
      .about-text p{color:#666;line-height:1.8;margin-bottom:12px}
      .about-visual{aspect-ratio:4/3;border-radius:16px;background:${s.primary_color}11;display:flex;align-items:center;justify-content:center}
      .news{background:#111;color:#fff;padding:80px 24px;text-align:center}
      .news h2{font-size:clamp(24px,3vw,36px);font-weight:800;letter-spacing:-0.03em;margin-bottom:8px}
      .news p{color:rgba(255,255,255,.5);font-size:14px;margin-bottom:24px}
      .news-form{display:flex;gap:8px;max-width:400px;margin:0 auto}
      .news-form input{flex:1;padding:12px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.05);color:#fff;font-size:13px;outline:none}
      .news-form input:focus{border-color:rgba(255,255,255,.3)}
      .news-form button{padding:12px 24px;border-radius:999px;border:none;background:#fff;color:#111;font-weight:600;font-size:13px;cursor:pointer}
      .footer{background:#fafafa;padding:48px 24px 24px}
      .footer-inner{max-width:1120px;margin:0 auto}
      .footer-grid{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:40px;margin-bottom:32px}
      .footer-brand h3{font-size:16px;font-weight:700;margin-bottom:8px}
      .footer-brand p{font-size:12px;color:#999;max-width:260px;line-height:1.6}
      .footer-col h4{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.1em;color:#aaa;margin-bottom:12px}
      .footer-col ul{list-style:none}
      .footer-col li{margin-bottom:8px}
      .footer-col a{font-size:12px;color:#888}
      .footer-col a:hover{color:#111}
      .footer-bottom{border-top:1px solid #eee;padding-top:16px;font-size:11px;color:#aaa;text-align:center}
      @media(max-width:768px){.nav-links{display:none}.about-inner{grid-template-columns:1fr}.footer-grid{grid-template-columns:1fr 1fr}.products-grid{grid-template-columns:repeat(2,1fr)}}
      @media(max-width:480px){.products-grid{grid-template-columns:1fr}.footer-grid{grid-template-columns:1fr}}
    </style></head><body>
    <nav class="nav"><div class="nav-inner">
      <div class="nav-logo"><div class="nav-logo-mark">${(s.name || "S")[0].toUpperCase()}</div><span>${escapeHtml(s.name)}</span></div>
      <ul class="nav-links"><li><a href="#">Shop</a></li><li><a href="#">New</a></li><li><a href="#">About</a></li></ul>
    </div></nav>
    <section class="hero">
      <span style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.1em;color:${s.primary_color}">${niche}</span>
      <h1>${escapeHtml(s.name)}</h1>
      <p>${escapeHtml(s.tagline || "Discover our latest collection")}</p>
      <div class="hero-meta"><span>${prods.length} Products</span><span>${targetAud}</span></div>
    </section>
    <section class="section"><div class="section-inner">
      <div class="section-header">
        <div><div class="section-label">Collection</div><h2 class="section-title">Products</h2></div>
      </div>
      <div class="products-grid">${productsHTML}</div>
    </div></section>
    <section class="about"><div class="about-inner">
      <div class="about-text">
        <h2>${escapeHtml(s.name)}</h2>
        <p>${escapeHtml(s.description || `${s.name} is built for ${targetAud}. Every product is carefully curated.`)}</p>
        <p>Our mission: deliver exceptional ${niche.toLowerCase()} products that inspire.</p>
      </div>
      <div class="about-visual">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="${s.primary_color}" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
      </div>
    </div></section>
    <section class="news"><div class="news-inner">
      <h2>Stay in touch</h2>
      <p>Get the latest drops and exclusive offers.</p>
      <form class="news-form" onsubmit="event.preventDefault();alert('Thanks!')">
        <input type="email" placeholder="your@email.com" required/>
        <button type="submit">Subscribe</button>
      </form>
    </div></section>
    ${sharedFooter}
    </body></html>`;
  }

  if (theme === "bold") {
    return `<!DOCTYPE html><html lang="en"><head>${sharedMeta}<style>
      *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
      body{font-family:'Inter',sans-serif;background:#0a0a0a;color:#fff;min-height:100vh;-webkit-font-smoothing:antialiased}
      ${sharedAnim}
      .nav{position:fixed;top:0;left:0;right:0;z-index:100;background:rgba(10,10,10,.85);backdrop-filter:blur(20px);border-bottom:1px solid rgba(255,255,255,.06);animation:slideDown .4s ease-out}
      .nav-inner{max-width:1280px;margin:0 auto;padding:0 24px;height:72px;display:flex;align-items:center;justify-content:space-between}
      .nav-logo{font-weight:800;font-size:20px;letter-spacing:-0.02em}
      .nav-links{display:flex;gap:32px;list-style:none}
      .nav-links a{font-size:12px;font-weight:500;color:rgba(255,255,255,.5);text-transform:uppercase;letter-spacing:.1em}
      .nav-links a:hover{color:#fff}
      .hero{min-height:90vh;display:flex;align-items:center;position:relative;overflow:hidden;background:${s.primary_color};margin-top:72px}
      .hero::after{content:'';position:absolute;inset:0;background:radial-gradient(circle at 30% 40%,rgba(255,255,255,.1) 0%,transparent 50%)}
      .hero-content{position:relative;z-index:2;max-width:1280px;margin:0 auto;padding:80px 24px;width:100%}
      .hero h1{font-size:clamp(56px,12vw,140px);font-weight:900;letter-spacing:-0.05em;line-height:.9;color:#fff;animation:fadeUp .6s ease-out}
      .hero p{font-size:clamp(16px,2vw,20px);color:rgba(255,255,255,.7);margin-top:16px;max-width:480px;line-height:1.6;animation:fadeUp .6s ease-out .15s both}
      .hero-btn{display:inline-flex;align-items:center;gap:8px;margin-top:32px;padding:14px 32px;border-radius:999px;background:#fff;color:#111;font-weight:600;border:none;cursor:pointer;transition:all .3s;animation:fadeUp .6s ease-out .3s both}
      .hero-btn:hover{transform:translateY(-3px);box-shadow:0 16px 40px rgba(0,0,0,.3)}
      .section{padding:100px 24px}
      .section-inner{max-width:1280px;margin:0 auto}
      .section-title{font-size:clamp(20px,2vw,28px);font-weight:700;letter-spacing:-0.02em;color:rgba(255,255,255,.3);text-transform:uppercase;margin-bottom:40px}
      .products-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:2px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.06);border-radius:16px;overflow:hidden}
      .product-card{background:#0a0a0a;padding:20px;transition:all .3s;animation:fadeUp .5s ease-out both}
      .product-card:hover{background:${s.primary_color}22}
      .product-img{aspect-ratio:1;background:rgba(255,255,255,.03);border-radius:8px;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;margin-bottom:12px}
      .product-img img{width:100%;height:100%;object-fit:cover;transition:transform .5s}
      .product-card:hover .product-img img{transform:scale(1.06)}
      .product-placeholder svg{opacity:.2}
      .product-badge{position:absolute;top:8px;left:8px;padding:4px 10px;border-radius:4px;font-size:10px;font-weight:700;background:#fff;color:#111}
      .product-body h3{font-size:16px;font-weight:600;letter-spacing:-0.01em}
      .product-desc{font-size:12px;color:rgba(255,255,255,.4);margin:4px 0 12px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .product-foot{display:flex;align-items:center;justify-content:space-between}
      .product-price{font-size:22px;font-weight:700;letter-spacing:-0.02em}
      .product-buy{font-size:18px;font-weight:300;color:rgba(255,255,255,.3)}
      .news{background:#111;padding:80px 24px;text-align:center;border-top:1px solid rgba(255,255,255,.06)}
      .news h2{font-size:24px;font-weight:700;color:#fff;margin-bottom:8px}
      .news p{color:rgba(255,255,255,.4);font-size:14px;margin-bottom:24px}
      .news-form{display:flex;gap:8px;max-width:360px;margin:0 auto}
      .news-form input{flex:1;padding:12px 16px;border-radius:4px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#fff;font-size:13px;outline:none}
      .news-form input:focus{border-color:rgba(255,255,255,.3)}
      .news-form button{padding:12px 24px;border:none;background:#fff;color:#111;font-weight:600;font-size:13px;cursor:pointer}
      .footer{padding:48px 24px 24px;border-top:1px solid rgba(255,255,255,.06)}
      .footer-inner{max-width:1280px;margin:0 auto}
      .footer-grid{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:40px;margin-bottom:32px}
      .footer-brand h3{font-size:16px;font-weight:700;margin-bottom:8px;color:#fff}
      .footer-brand p{font-size:12px;color:rgba(255,255,255,.35);max-width:260px;line-height:1.6}
      .footer-col h4{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.1em;color:rgba(255,255,255,.25);margin-bottom:12px}
      .footer-col ul{list-style:none}
      .footer-col li{margin-bottom:8px}
      .footer-col a{font-size:12px;color:rgba(255,255,255,.4)}
      .footer-col a:hover{color:#fff}
      .footer-bottom{border-top:1px solid rgba(255,255,255,.06);padding-top:16px;font-size:11px;color:rgba(255,255,255,.2);text-align:center}
      @media(max-width:768px){.nav-links{display:none}.products-grid{grid-template-columns:1fr}.footer-grid{grid-template-columns:1fr 1fr}}
    </style></head><body>
    <nav class="nav"><div class="nav-inner">
      <div class="nav-logo">${escapeHtml(s.name)}</div>
      <ul class="nav-links"><li><a href="#">Shop</a></li><li><a href="#">Lookbook</a></li><li><a href="#">About</a></li></ul>
    </div></nav>
    <section class="hero">
      <div class="hero-content">
        <h1>${escapeHtml(s.name)}</h1>
        <p>${escapeHtml(s.tagline || "Discover the new collection")}</p>
        <button class="hero-btn" onclick="document.getElementById('products').scrollIntoView({behavior:'smooth'})">
          Explore <span style="font-size:20px">→</span>
        </button>
      </div>
    </section>
    <section id="products" class="section"><div class="section-inner">
      <h2 class="section-title">/${prods.length} Products</h2>
      <div class="products-grid">${productsHTML}</div>
    </div></section>
    <section class="news"><div>
      <h2>Join the movement</h2>
      <p>Subscribe for early access and exclusive drops.</p>
      <form class="news-form" onsubmit="event.preventDefault();alert('Thanks!')">
        <input type="email" placeholder="Enter email" required/>
        <button type="submit">Subscribe</button>
      </form>
    </div></section>
    ${sharedFooter}
    </body></html>`;
  }

  return `<!DOCTYPE html><html lang="en"><head>${sharedMeta}<style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',sans-serif;background:#fafafa;color:#111;min-height:100vh;-webkit-font-smoothing:antialiased}
    ${sharedAnim}
    .nav{position:fixed;top:0;left:0;right:0;z-index:100;background:rgba(255,255,255,.85);backdrop-filter:blur(20px);border-bottom:1px solid rgba(0,0,0,.06);animation:slideDown .4s ease-out}
    .nav-inner{max-width:1280px;margin:0 auto;padding:0 24px;height:72px;display:flex;align-items:center;justify-content:space-between}
    .nav-logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;letter-spacing:-0.03em}
    .nav-logo-mark{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:${s.primary_color};color:#fff;font-size:16px;font-weight:700}
    .nav-links{display:flex;align-items:center;gap:32px;list-style:none}
    .nav-links a{font-size:12px;font-weight:500;color:rgba(0,0,0,.5);text-transform:uppercase;letter-spacing:.06em;transition:color .2s}
    .nav-links a:hover{color:#111}
    .hero{margin-top:72px;position:relative;overflow:hidden;min-height:80vh;display:flex;align-items:center;background:linear-gradient(160deg,${s.primary_color||"#000"} 0%,${s.secondary_color||s.primary_color||"#333"} 100%)}
    .hero::after{content:'';position:absolute;inset:0;background-image:radial-gradient(circle at 30% 40%,rgba(255,255,255,.12) 0%,transparent 50%),radial-gradient(circle at 70% 60%,rgba(255,255,255,.08) 0%,transparent 50%);pointer-events:none}
    .hero-pattern{position:absolute;inset:0;opacity:.06;background-image:radial-gradient(circle at 25% 25%,#fff 1px,transparent 1px),radial-gradient(circle at 75% 75%,#fff 1px,transparent 1px);background-size:40px 40px}
    .hero-content{position:relative;z-index:2;max-width:1280px;margin:0 auto;padding:80px 24px;width:100%}
    .hero-label{display:inline-block;padding:6px 16px;border-radius:999px;background:rgba(255,255,255,.15);backdrop-filter:blur(8px);font-size:11px;font-weight:600;color:rgba(255,255,255,.9);letter-spacing:.08em;text-transform:uppercase;margin-bottom:20px;animation:fadeUp .6s ease-out}
    .hero h1{font-size:clamp(48px,10vw,110px);font-weight:900;letter-spacing:-0.04em;line-height:.92;color:#fff;max-width:800px;animation:fadeUp .6s ease-out .1s both}
    .hero p{font-size:clamp(16px,2vw,20px);color:rgba(255,255,255,.7);margin-top:16px;max-width:480px;line-height:1.6;animation:fadeUp .6s ease-out .2s both}
    .hero-actions{display:flex;gap:12px;margin-top:32px;flex-wrap:wrap;animation:fadeUp .6s ease-out .3s both}
    .btn{display:inline-flex;align-items:center;gap:8px;padding:14px 28px;border-radius:999px;font-size:13px;font-weight:600;border:none;cursor:pointer;transition:all .3s}
    .btn-primary{background:#fff;color:#111}
    .btn-primary:hover{transform:translateY(-2px);box-shadow:0 12px 32px rgba(0,0,0,.2)}
    .btn-outline{background:transparent;color:#fff;border:2px solid rgba(255,255,255,.3)}
    .btn-outline:hover{border-color:#fff;transform:translateY(-2px)}
    .hero-stats{display:flex;gap:40px;margin-top:48px;animation:fadeUp .6s ease-out .4s both}
    .hero-stat h3{font-size:24px;font-weight:800;color:#fff}
    .hero-stat p{font-size:11px;color:rgba(255,255,255,.5);text-transform:uppercase;letter-spacing:.08em;margin-top:2px}
    .section{padding:100px 24px}
    .section-inner{max-width:1280px;margin:0 auto}
    .section-alt{background:#fff}
    .section-label{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.12em;color:${s.primary_color};margin-bottom:10px}
    .section-title{font-size:clamp(28px,4vw,44px);font-weight:800;letter-spacing:-0.03em;margin-bottom:8px}
    .section-desc{font-size:14px;color:rgba(0,0,0,.45);max-width:520px;line-height:1.7}
    .section-header{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:48px;flex-wrap:wrap;gap:16px}
    .section-link{font-size:12px;font-weight:600;color:${s.primary_color};display:flex;align-items:center;gap:4px;white-space:nowrap}
    .products-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:24px}
    .product-card{background:#fff;border-radius:16px;overflow:hidden;border:1px solid rgba(0,0,0,.06);transition:all .4s cubic-bezier(.16,1,.3,1);animation:fadeUp .5s ease-out both}
    .product-card:hover{transform:translateY(-6px);box-shadow:0 20px 60px rgba(0,0,0,.08)}
    .product-img{aspect-ratio:1;background:#f5f5f5;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative}
    .product-img img{width:100%;height:100%;object-fit:cover;transition:transform .6s cubic-bezier(.16,1,.3,1)}
    .product-card:hover .product-img img{transform:scale(1.08)}
    .product-placeholder svg{opacity:.2;width:80px;height:80px}
    .product-badge{position:absolute;top:12px;left:12px;padding:4px 12px;border-radius:999px;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.06em}
    .badge-feat{background:${s.primary_color};color:#fff}
    .badge-low{background:#f59e0b;color:#fff}
    .product-body{padding:20px}
    .product-cat{font-size:10px;font-weight:500;text-transform:uppercase;letter-spacing:.1em;color:rgba(0,0,0,.3);margin-bottom:4px}
    .product-body h3{font-size:17px;font-weight:600;letter-spacing:-0.01em;margin-bottom:4px}
    .product-desc{font-size:12px;color:rgba(0,0,0,.4);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:16px}
    .product-foot{display:flex;align-items:center;justify-content:space-between}
    .product-price{font-size:20px;font-weight:700;letter-spacing:-0.02em}
    .product-buy{font-size:11px;font-weight:600;padding:6px 14px;border-radius:999px;background:rgba(0,0,0,.05);color:rgba(0,0,0,.6);transition:all .2s}
    .product-buy:hover{background:${s.primary_color};color:#fff}
    .story-grid{display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:center}
    .story-visual{aspect-ratio:4/5;border-radius:24px;background:linear-gradient(135deg,${s.primary_color}11,${s.secondary_color||s.primary_color}11);display:flex;align-items:center;justify-content:center;overflow:hidden}
    .story-text h2{font-size:clamp(28px,4vw,44px);font-weight:800;letter-spacing:-0.03em;margin-bottom:16px}
    .story-text p{color:rgba(0,0,0,.5);line-height:1.8;margin-bottom:12px}
    .newsletter{background:#111;color:#fff;padding:100px 24px;text-align:center}
    .newsletter h2{font-size:clamp(28px,4vw,44px);font-weight:800;letter-spacing:-0.03em;margin-bottom:8px}
    .newsletter p{color:rgba(255,255,255,.5);font-size:14px;max-width:440px;margin:0 auto 24px;line-height:1.7}
    .newsletter-form{display:flex;gap:8px;max-width:400px;margin:0 auto}
    .newsletter-form input{flex:1;padding:12px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.05);color:#fff;font-size:13px;outline:none}
    .newsletter-form input:focus{border-color:rgba(255,255,255,.4)}
    .newsletter-form input::placeholder{color:rgba(255,255,255,.3)}
    .newsletter-form button{padding:12px 24px;border-radius:999px;border:none;background:#fff;color:#111;font-weight:600;font-size:13px;cursor:pointer;transition:all .3s}
    .newsletter-form button:hover{transform:translateY(-2px)}
    .footer{background:#f5f5f5;padding:64px 24px 32px}
    .footer-inner{max-width:1280px;margin:0 auto}
    .footer-grid{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:48px;margin-bottom:48px}
    .footer-brand h3{font-size:18px;font-weight:800;letter-spacing:-0.02em;margin-bottom:8px}
    .footer-brand p{font-size:12px;color:rgba(0,0,0,.4);max-width:280px;line-height:1.6}
    .footer-col h4{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.1em;color:rgba(0,0,0,.3);margin-bottom:12px}
    .footer-col ul{list-style:none}
    .footer-col li{margin-bottom:8px}
    .footer-col a{font-size:12px;color:rgba(0,0,0,.45)}
    .footer-col a:hover{color:#111}
    .footer-bottom{border-top:1px solid rgba(0,0,0,.06);padding-top:20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
    .footer-bottom p{font-size:11px;color:rgba(0,0,0,.3)}
    @media(max-width:1024px){.story-grid{grid-template-columns:1fr;gap:40px}.footer-grid{grid-template-columns:1fr 1fr}}
    @media(max-width:768px){.nav-links{display:none}.hero{min-height:60vh}.hero-stats{flex-wrap:wrap;gap:20px;margin-top:24px}.section{padding:60px 20px}.products-grid{grid-template-columns:repeat(2,1fr);gap:16px}.newsletter-form{flex-direction:column}.footer-grid{grid-template-columns:1fr;gap:24px}}
    @media(max-width:480px){.products-grid{grid-template-columns:1fr}}
  </style></head><body>
  <nav class="nav"><div class="nav-inner">
    <div class="nav-logo"><div class="nav-logo-mark">${(s.name||"S")[0].toUpperCase()}</div><span>${escapeHtml(s.name)}</span></div>
    <ul class="nav-links"><li><a href="#">Shop</a></li><li><a href="#">New Arrivals</a></li><li><a href="#">Collections</a></li><li><a href="#">About</a></li></ul>
  </div></nav>
  <section class="hero"><div class="hero-pattern"></div>
    <div class="hero-content">
      <div class="hero-label">${niche}</div>
      <h1>${escapeHtml(s.name)}</h1>
      <p>${escapeHtml(s.tagline||"Discover our latest collection")}</p>
      <div class="hero-actions">
        <button class="btn btn-primary" onclick="document.getElementById('products').scrollIntoView({behavior:'smooth'})">Shop Collection →</button>
        <button class="btn btn-outline" onclick="document.getElementById('story').scrollIntoView({behavior:'smooth'})">Our Story</button>
      </div>
      <div class="hero-stats">
        <div class="hero-stat"><h3>${prods.length}</h3><p>Products</p></div>
        <div class="hero-stat"><h3>${targetAud}</h3><p>For</p></div>
        <div class="hero-stat"><h3>${escapeHtml(s.pricing_strategy||"Premium")}</h3><p>Pricing</p></div>
      </div>
    </div>
  </section>
  <section id="products" class="section"><div class="section-inner">
    <div class="section-header">
      <div><div class="section-label">Collection</div><h2 class="section-title">Featured Products</h2><p class="section-desc">Curated just for you.</p></div>
    </div>
    <div class="products-grid">${productsHTML}</div>
  </div></section>
  <section id="story" class="section section-alt"><div class="section-inner">
    <div class="story-grid">
      <div class="story-visual">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="${s.primary_color}" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
      </div>
      <div class="story-text">
        <div class="section-label">Our Story</div>
        <h2>Born from passion, built for ${targetAud}</h2>
        <p>${escapeHtml(s.description||`${s.name} delivers quality ${niche.toLowerCase()} products. Every piece is carefully selected.`)}</p>
        <p>Join thousands of satisfied customers worldwide.</p>
      </div>
    </div>
  </div></section>
  <section class="newsletter"><div>
    <h2>Stay in the loop</h2>
    <p>Be the first to know about new drops and exclusive offers.</p>
    <form class="newsletter-form" onsubmit="event.preventDefault();alert('Thanks for subscribing!')">
      <input type="email" placeholder="Enter your email" required/>
      <button type="submit">Subscribe</button>
    </form>
  </div></section>
  ${sharedFooter}
  </body></html>`;
}
