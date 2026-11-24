import { promises as fs } from "fs";
import path from "path";
import { supabaseAdmin } from "../config/database.js";
import { env } from "../config/env.js";
import type { ActorContext } from "../middleware/ownership.js";
import { assertStoreOwnership } from "../middleware/ownership.js";
import { NotFoundError } from "../utils/errors.js";
import { mapStore, mapProduct } from "../utils/helpers.js";

function generateShopHTML(store: any, products: any[]): string {
  const s = store;
  const prods = products.filter((p: any) => p.status === "active");

  const navLinks = ["Shop", "New Arrivals", "Collections", "About"];
  const year = new Date().getFullYear();

  const productsHTML = prods
    .map(
      (p: any, i: number) => `
      <div class="product-card" style="animation-delay:${i * 0.08}s">
        <div class="product-image">
          ${p.image_url ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" />` : `<div class="product-placeholder"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></div>`}
          ${p.stock <= 3 && p.stock > 0 ? '<span class="product-badge badge-low">Low Stock</span>' : ""}
          ${i === 0 ? '<span class="product-badge badge-featured">Featured</span>' : ""}
        </div>
        <div class="product-info">
          <div class="product-category">${escapeHtml(p.category || s.niche || "General")}</div>
          <h3>${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml((p.description || "").slice(0, 120))}</p>
          <div class="product-footer">
            <span class="product-price">${formatPriceStatic(Number(p.price), s.currency)}</span>
            <span class="product-stock ${p.stock > 0 ? "in-stock" : "out-of-stock"}">${p.stock > 0 ? "Shop Now" : "Sold Out"}</span>
          </div>
        </div>
      </div>`
    )
    .join("\n");

  const heroSubtitle = escapeHtml(s.tagline || s.description || "Discover our latest collection");
  const heroTitle = escapeHtml(s.name);
  const targetAud = escapeHtml(s.target_audience || "Everyone");
  const pricingStr = escapeHtml(s.pricing_strategy || "Premium Quality");
  const niche = escapeHtml(s.niche || "Lifestyle");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(s.name)} — Official Website</title>
  <meta name="description" content="${escapeHtml(s.description || s.tagline)}" />
  <meta property="og:title" content="${escapeHtml(s.name)}" />
  <meta property="og:description" content="${escapeHtml(s.tagline)}" />
  <meta property="og:type" content="website" />
  <meta name="theme-color" content="${escapeHtml(s.primary_color || "#000")}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #fafafa;
      color: #111;
      min-height: 100vh;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    img { max-width: 100%; display: block; }
    a { text-decoration: none; color: inherit; }

    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(30px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes slideDown {
      from { opacity: 0; transform: translateY(-20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }

    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border-width: 0; }

    /* ── Navigation ── */
    .nav {
      position: fixed;
      top: 0; left: 0; right: 0;
      z-index: 100;
      background: rgba(255,255,255,0.85);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border-bottom: 1px solid rgba(0,0,0,0.06);
      animation: slideDown 0.6s ease-out;
    }
    .nav-inner {
      max-width: 1280px;
      margin: 0 auto;
      padding: 0 24px;
      height: 72px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .nav-logo {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 20px;
      letter-spacing: -0.03em;
    }
    .nav-logo-mark {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: ${s.primary_color};
      color: #fff;
      font-size: 16px;
      font-weight: 700;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 32px;
      list-style: none;
    }
    .nav-links a {
      font-size: 13px;
      font-weight: 500;
      color: rgba(0,0,0,0.6);
      transition: color 0.2s;
      letter-spacing: 0.02em;
      text-transform: uppercase;
    }
    .nav-links a:hover { color: #111; }
    .nav-icons {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .nav-icon-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: none;
      background: transparent;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s;
    }
    .nav-icon-btn:hover { background: rgba(0,0,0,0.05); }
    .nav-icon-btn svg { width: 20px; height: 20px; stroke: rgba(0,0,0,0.7); }
    .nav-mobile-toggle { display: none; }

    /* ── Hero ── */
    .hero {
      margin-top: 72px;
      position: relative;
      overflow: hidden;
      min-height: 85vh;
      display: flex;
      align-items: center;
      background: linear-gradient(160deg, ${s.primary_color || "#000"} 0%, ${s.secondary_color || s.primary_color || "#333"} 100%);
    }
    .hero::after {
      content: '';
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle at 30% 40%, rgba(255,255,255,0.12) 0%, transparent 50%),
                        radial-gradient(circle at 70% 60%, rgba(255,255,255,0.08) 0%, transparent 50%);
      pointer-events: none;
    }
    .hero-pattern {
      position: absolute;
      inset: 0;
      opacity: 0.08;
      background-image:
        radial-gradient(circle at 25% 25%, #fff 1px, transparent 1px),
        radial-gradient(circle at 75% 75%, #fff 1px, transparent 1px);
      background-size: 40px 40px;
    }
    .hero-content {
      position: relative;
      z-index: 2;
      max-width: 1280px;
      margin: 0 auto;
      padding: 80px 24px;
      width: 100%;
    }
    .hero-label {
      display: inline-block;
      padding: 6px 16px;
      border-radius: 999px;
      background: rgba(255,255,255,0.15);
      backdrop-filter: blur(8px);
      font-size: 12px;
      font-weight: 600;
      color: rgba(255,255,255,0.9);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 24px;
      animation: fadeUp 0.8s ease-out;
    }
    .hero-title {
      font-size: clamp(52px, 10vw, 120px);
      font-weight: 900;
      letter-spacing: -0.04em;
      line-height: 0.95;
      color: #fff;
      max-width: 800px;
      animation: fadeUp 0.8s ease-out 0.15s both;
    }
    .hero-subtitle {
      font-size: clamp(16px, 2vw, 22px);
      font-weight: 400;
      color: rgba(255,255,255,0.75);
      margin-top: 24px;
      max-width: 520px;
      line-height: 1.6;
      animation: fadeUp 0.8s ease-out 0.3s both;
    }
    .hero-actions {
      display: flex;
      gap: 16px;
      margin-top: 40px;
      flex-wrap: wrap;
      animation: fadeUp 0.8s ease-out 0.45s both;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 14px 32px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 600;
      border: none;
      cursor: pointer;
      transition: all 0.3s ease;
      letter-spacing: 0.01em;
    }
    .btn-primary {
      background: #fff;
      color: #111;
    }
    .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(0,0,0,0.3); }
    .btn-outline {
      background: transparent;
      color: #fff;
      border: 2px solid rgba(255,255,255,0.3);
    }
    .btn-outline:hover { border-color: #fff; transform: translateY(-2px); }
    .hero-stats {
      display: flex;
      gap: 48px;
      margin-top: 64px;
      animation: fadeUp 0.8s ease-out 0.6s both;
    }
    .hero-stat h3 {
      font-size: 28px;
      font-weight: 800;
      color: #fff;
    }
    .hero-stat p {
      font-size: 13px;
      color: rgba(255,255,255,0.5);
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin-top: 2px;
    }
    .hero-featured-img {
      position: absolute;
      right: -5%;
      bottom: -10%;
      width: 45%;
      height: 80%;
      opacity: 0.15;
      z-index: 1;
      pointer-events: none;
    }
    .hero-featured-img svg { width: 100%; height: 100%; }

    /* ── Sections ── */
    .section {
      padding: 100px 24px;
    }
    .section-alt {
      background: #fff;
    }
    .section-inner {
      max-width: 1280px;
      margin: 0 auto;
    }
    .section-label {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: ${s.primary_color};
      margin-bottom: 12px;
    }
    .section-title {
      font-size: clamp(28px, 4vw, 44px);
      font-weight: 800;
      letter-spacing: -0.03em;
      margin-bottom: 16px;
    }
    .section-desc {
      font-size: 16px;
      color: rgba(0,0,0,0.5);
      max-width: 600px;
      line-height: 1.7;
    }
    .section-header-group {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      margin-bottom: 48px;
      gap: 24px;
      flex-wrap: wrap;
    }
    .section-link {
      font-size: 13px;
      font-weight: 600;
      color: ${s.primary_color};
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      transition: gap 0.2s;
    }
    .section-link:hover { gap: 10px; }

    /* ── Products Grid ── */
    .products-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 24px;
    }
    .product-card {
      background: #fff;
      border-radius: 16px;
      overflow: hidden;
      border: 1px solid rgba(0,0,0,0.06);
      transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      animation: fadeUp 0.6s ease-out both;
    }
    .product-card:hover {
      transform: translateY(-6px);
      box-shadow: 0 20px 60px rgba(0,0,0,0.1);
    }
    .product-image {
      aspect-ratio: 1;
      background: #f5f5f5;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
    }
    .product-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .product-card:hover .product-image img { transform: scale(1.08); }
    .product-placeholder svg {
      opacity: 0.2;
      width: 80px;
      height: 80px;
    }
    .product-badge {
      position: absolute;
      top: 12px;
      left: 12px;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .badge-featured { background: ${s.primary_color}; color: #fff; }
    .badge-low { background: #f59e0b; color: #fff; }
    .product-info {
      padding: 20px;
    }
    .product-category {
      font-size: 11px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: rgba(0,0,0,0.35);
      margin-bottom: 6px;
    }
    .product-info h3 {
      font-size: 17px;
      font-weight: 600;
      letter-spacing: -0.01em;
      margin-bottom: 6px;
    }
    .product-desc {
      font-size: 13px;
      color: rgba(0,0,0,0.45);
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      margin-bottom: 16px;
    }
    .product-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .product-price {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .product-stock {
      font-size: 12px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: 999px;
      transition: all 0.2s;
    }
    .in-stock { background: rgba(0,0,0,0.05); color: rgba(0,0,0,0.6); }
    .in-stock:hover { background: ${s.primary_color}; color: #fff; }
    .out-of-stock { background: rgba(0,0,0,0.03); color: rgba(0,0,0,0.25); }

    /* ── About / Story ── */
    .story-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 80px;
      align-items: center;
    }
    .story-visual {
      aspect-ratio: 4/5;
      border-radius: 24px;
      background: linear-gradient(135deg, ${s.primary_color}22, ${s.secondary_color || s.primary_color}22);
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
    }
    .story-visual::before {
      content: '';
      position: absolute;
      width: 200%;
      height: 200%;
      background: radial-gradient(circle at 50% 50%, ${s.primary_color}11 0%, transparent 50%);
      animation: shimmer 8s linear infinite;
    }
    .story-visual-content {
      position: relative;
      z-index: 1;
      text-align: center;
      padding: 40px;
    }
    .story-visual-content svg { width: 80px; height: 80px; opacity: 0.3; }
    .story-text h3 {
      font-size: 32px;
      font-weight: 800;
      letter-spacing: -0.03em;
      margin-bottom: 20px;
    }
    .story-text p {
      font-size: 15px;
      line-height: 1.8;
      color: rgba(0,0,0,0.55);
      margin-bottom: 16px;
    }

    /* ── Newsletter ── */
    .newsletter {
      background: #111;
      color: #fff;
      padding: 100px 24px;
      text-align: center;
    }
    .newsletter h2 {
      font-size: clamp(28px, 4vw, 44px);
      font-weight: 800;
      letter-spacing: -0.03em;
      margin-bottom: 12px;
    }
    .newsletter p {
      color: rgba(255,255,255,0.5);
      max-width: 500px;
      margin: 0 auto 32px;
      font-size: 15px;
      line-height: 1.7;
    }
    .newsletter-form {
      display: flex;
      gap: 12px;
      max-width: 440px;
      margin: 0 auto;
    }
    .newsletter-form input {
      flex: 1;
      padding: 14px 20px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.15);
      background: rgba(255,255,255,0.05);
      color: #fff;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s;
    }
    .newsletter-form input:focus { border-color: rgba(255,255,255,0.4); }
    .newsletter-form input::placeholder { color: rgba(255,255,255,0.3); }
    .newsletter-form button {
      padding: 14px 28px;
      border-radius: 999px;
      border: none;
      background: #fff;
      color: #111;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
      transition: all 0.3s;
      white-space: nowrap;
    }
    .newsletter-form button:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.3); }

    /* ── Footer ── */
    .footer {
      background: #f5f5f5;
      padding: 64px 24px 32px;
    }
    .footer-inner {
      max-width: 1280px;
      margin: 0 auto;
    }
    .footer-grid {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr 1fr;
      gap: 48px;
      margin-bottom: 48px;
    }
    .footer-brand h3 {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 12px;
    }
    .footer-brand p {
      font-size: 13px;
      color: rgba(0,0,0,0.45);
      line-height: 1.7;
      max-width: 300px;
    }
    .footer-col h4 {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: rgba(0,0,0,0.35);
      margin-bottom: 16px;
    }
    .footer-col ul { list-style: none; }
    .footer-col li { margin-bottom: 10px; }
    .footer-col a {
      font-size: 13px;
      color: rgba(0,0,0,0.55);
      transition: color 0.2s;
    }
    .footer-col a:hover { color: #111; }
    .footer-bottom {
      border-top: 1px solid rgba(0,0,0,0.06);
      padding-top: 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    .footer-bottom p {
      font-size: 12px;
      color: rgba(0,0,0,0.35);
    }
    .footer-social {
      display: flex;
      gap: 16px;
    }
    .footer-social a {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: rgba(0,0,0,0.05);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s;
    }
    .footer-social a:hover { background: rgba(0,0,0,0.1); }
    .footer-social svg { width: 16px; height: 16px; opacity: 0.5; }

    /* ── Responsive ── */
    @media (max-width: 1024px) {
      .footer-grid { grid-template-columns: 1fr 1fr; }
      .story-grid { grid-template-columns: 1fr; gap: 40px; }
    }
    @media (max-width: 768px) {
      .nav-links, .nav-icons { display: none; }
      .nav-mobile-toggle { display: flex; }
      .hero { min-height: 70vh; }
      .hero-stats { flex-wrap: wrap; gap: 24px; }
      .hero-stats { margin-top: 40px; }
      .section { padding: 60px 20px; }
      .products-grid { grid-template-columns: repeat(2, 1fr); gap: 16px; }
      .newsletter-form { flex-direction: column; }
      .footer-grid { grid-template-columns: 1fr; gap: 32px; }
      .footer-bottom { flex-direction: column; text-align: center; }
    }
    @media (max-width: 480px) {
      .products-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <!-- Navigation -->
  <nav class="nav">
    <div class="nav-inner">
      <div class="nav-logo">
        <div class="nav-logo-mark">${(s.name || "S")[0].toUpperCase()}</div>
        <span>${escapeHtml(s.name)}</span>
      </div>
      <ul class="nav-links">
        ${navLinks.map((link) => `<li><a href="#">${link}</a></li>`).join("")}
      </ul>
      <div class="nav-icons">
        <button class="nav-icon-btn" aria-label="Search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
        </button>
        <button class="nav-icon-btn" aria-label="Cart">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="21" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
        </button>
        <button class="nav-icon-btn nav-mobile-toggle" aria-label="Menu">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg>
        </button>
      </div>
    </div>
  </nav>

  <!-- Hero -->
  <section class="hero">
    <div class="hero-pattern"></div>
    <div class="hero-featured-img">
      <svg viewBox="0 0 200 200" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="0.5">
        <rect x="10" y="10" width="180" height="180" rx="20"/>
        <circle cx="100" cy="80" r="40"/>
        <path d="M60 140 Q100 120 140 140"/>
      </svg>
    </div>
    <div class="hero-content">
      <div class="hero-label">${niche}</div>
      <h1 class="hero-title">${heroTitle}</h1>
      <p class="hero-subtitle">${heroSubtitle}</p>
      <div class="hero-actions">
        <button class="btn btn-primary" onclick="document.getElementById('products').scrollIntoView({behavior:'smooth'})">
          Shop Collection
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </button>
        <button class="btn btn-outline" onclick="document.getElementById('story').scrollIntoView({behavior:'smooth'})">Our Story</button>
      </div>
      <div class="hero-stats">
        <div class="hero-stat">
          <h3>${prods.length}</h3>
          <p>Products</p>
        </div>
        <div class="hero-stat">
          <h3>${targetAud}</h3>
          <p>For</p>
        </div>
        <div class="hero-stat">
          <h3>${pricingStr}</h3>
          <p>Pricing</p>
        </div>
      </div>
    </div>
  </section>

  <!-- Products -->
  <section id="products" class="section">
    <div class="section-inner">
      <div class="section-header-group">
        <div>
          <div class="section-label">Collection</div>
          <h2 class="section-title">Featured Products</h2>
          <p class="section-desc">Curated just for you — explore our latest drops.</p>
        </div>
        <a href="#" class="section-link">
          View All
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </a>
      </div>
      <div class="products-grid">
        ${productsHTML}
      </div>
    </div>
  </section>

  <!-- Story -->
  <section id="story" class="section section-alt">
    <div class="section-inner">
      <div class="story-grid">
        <div class="story-visual">
          <div class="story-visual-content">
            <svg viewBox="0 0 24 24" fill="none" stroke="${s.primary_color}" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
          </div>
        </div>
        <div class="story-text">
          <div class="section-label">Our Story</div>
          <h3>Born from passion, built for ${targetAud}</h3>
          <p>${escapeHtml(s.description || `Welcome to ${s.name}. We believe in quality, design, and purpose. Every product in our collection is carefully selected to bring you the best experience.`)}</p>
          <p>Our mission is simple: deliver exceptional ${niche.toLowerCase()} products that inspire and empower. Join thousands of satisfied customers worldwide.</p>
          <a href="#" class="section-link" style="margin-top:16px;display:inline-flex">
            Learn more
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </a>
        </div>
      </div>
    </div>
  </section>

  <!-- Newsletter -->
  <section class="newsletter">
    <h2>Stay in the loop</h2>
    <p>Be the first to know about new drops, exclusive offers, and behind-the-scenes content.</p>
    <form class="newsletter-form" onsubmit="event.preventDefault();alert('Thanks for subscribing!')">
      <input type="email" placeholder="Enter your email" required />
      <button type="submit">Subscribe</button>
    </form>
  </section>

  <!-- Footer -->
  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-grid">
        <div class="footer-brand">
          <h3>${escapeHtml(s.name)}</h3>
          <p>${escapeHtml(s.tagline)}</p>
        </div>
        <div class="footer-col">
          <h4>Shop</h4>
          <ul>
            <li><a href="#">All Products</a></li>
            <li><a href="#">New Arrivals</a></li>
            <li><a href="#">Best Sellers</a></li>
            <li><a href="#">Sale</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Support</h4>
          <ul>
            <li><a href="#">FAQ</a></li>
            <li><a href="#">Shipping</a></li>
            <li><a href="#">Returns</a></li>
            <li><a href="#">Contact</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Company</h4>
          <ul>
            <li><a href="#">About</a></li>
            <li><a href="#">Careers</a></li>
            <li><a href="#">Press</a></li>
            <li><a href="#">Privacy</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <p>&copy; ${year} ${escapeHtml(s.name)}. All rights reserved.</p>
        <div class="footer-social">
          <a href="#" aria-label="Instagram">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/></svg>
          </a>
          <a href="#" aria-label="Twitter">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 9.5a11 11 0 0 0 8-3.2c-2.8-.5-4.5-2-5-5a4 4 0 0 0 2-1c-2.3-1-3.5-3-3-5a9 9 0 0 0 6 3c1.5-1.4 3.5-2 5.5-2C16 3.5 18 4 20 3z"/></svg>
          </a>
          <a href="#" aria-label="YouTube">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.94 2C5.12 20 12 20 12 20s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/><path d="M9.75 15.02l5.75-3.27-5.75-3.27v6.54z"/></svg>
          </a>
        </div>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function formatPriceStatic(amount: number, currency?: string): string {
  const currencies: Record<string, { symbol: string; code: string }> = {
    USD: { symbol: "$", code: "USD" },
    EUR: { symbol: "€", code: "EUR" },
    GBP: { symbol: "£", code: "GBP" },
    XOF: { symbol: "CFA", code: "XOF" },
    XAF: { symbol: "FCFA", code: "XAF" },
    MAD: { symbol: "DH", code: "MAD" },
    CAD: { symbol: "CA$", code: "CAD" },
    AUD: { symbol: "A$", code: "AUD" },
    JPY: { symbol: "¥", code: "JPY" },
    CNY: { symbol: "¥", code: "CNY" },
  };
  const c = currencies[currency || "USD"] || { symbol: "$", code: "USD" };
  const formatted = amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${c.symbol}${formatted}`;
}

export const deployService = {
  async deploy(actor: ActorContext, storeId: string): Promise<{ url: string; filePath: string }> {
    await assertStoreOwnership(actor, storeId);
    await supabaseAdmin
      .from("stores")
      .update({ deploy_status: "deploying" })
      .eq("id", storeId);

    try {
      const { data: storeData, error: storeError } = await supabaseAdmin
        .from("stores")
        .select("*")
        .eq("id", storeId)
        .single();
      if (storeError || !storeData) throw new NotFoundError("Store", storeId);

      const store = mapStore(storeData as any);
      if (!store.subdomain) throw new Error("Ce store n'a pas de sous-domaine");

      const { data: productData } = await supabaseAdmin
        .from("products")
        .select("*")
        .eq("store_id", storeId);
      const products = ((productData as any[]) || []).map(mapProduct);

      const html = generateShopHTML(store, products);

      const dir = path.join(env.SHOPS_DIR, (store as any).subdomain as string);
      const filePath = path.join(dir, "index.html");

      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(filePath, html, "utf-8");

      const url = `https://${store.subdomain}.${env.ROOT_DOMAIN}`;

      await supabaseAdmin
        .from("stores")
        .update({
          deploy_status: "deployed",
          deploy_url: url,
          deployed_at: new Date().toISOString(),
        })
        .eq("id", storeId);

      return { url, filePath };
    } catch (err) {
      await supabaseAdmin
        .from("stores")
        .update({ deploy_status: "error" })
        .eq("id", storeId);
      throw err;
    }
  },

  async getDeployStatus(actor: ActorContext, storeId: string): Promise<{ deployed: boolean; url?: string }> {
    await assertStoreOwnership(actor, storeId);
    const { data: storeData } = await supabaseAdmin
      .from("stores")
      .select("subdomain, deploy_status, deploy_url")
      .eq("id", storeId)
      .single();
    if (!storeData) throw new NotFoundError("Store", storeId);
    const s = storeData as any;
    if (s.deploy_status === "deployed" && s.deploy_url) {
      return { deployed: true, url: s.deploy_url };
    }
    return { deployed: false };
  },

  async setCustomDomain(actor: ActorContext, storeId: string, domain: string): Promise<void> {
    await assertStoreOwnership(actor, storeId);
    const cleanDomain = domain.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").trim();
    await supabaseAdmin
      .from("stores")
      .update({ custom_domain: cleanDomain })
      .eq("id", storeId);
  },

  async verifyCustomDomain(actor: ActorContext, storeId: string): Promise<{ verified: boolean; message: string }> {
    await assertStoreOwnership(actor, storeId);
    const { data: storeData } = await supabaseAdmin
      .from("stores")
      .select("custom_domain, subdomain")
      .eq("id", storeId)
      .single();
    if (!storeData) throw new NotFoundError("Store", storeId);
    const s = storeData as any;
    const domain = s.custom_domain;
    if (!domain) return { verified: false, message: "Aucun domaine configuré" };

    try {
      const { resolveTxt } = await import("node:dns/promises");
      const records = await resolveTxt(domain);
      const expected = `bizfactory-verify=${s.subdomain}`;
      const hasRecord = records.some((r) => r.join(" ").includes(expected));
      if (hasRecord) {
        await supabaseAdmin.from("stores").update({ custom_domain_verified: true }).eq("id", storeId);
        return { verified: true, message: "Domaine vérifié !" };
      }
      return { verified: false, message: `Ajoutez un enregistrement TXT: ${expected}` };
    } catch {
      return { verified: false, message: "Impossible de résoudre le domaine. Vérifiez que le DNS pointe bien vers nous." };
    }
  },
};
