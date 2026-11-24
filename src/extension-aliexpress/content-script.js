(function () {
  "use strict";

  const RETRY_LIMIT = 3;
  let mo = null;
  let currentUrl = location.href;

  // ── Sélecteurs multi-fallbacks ──
  const SELECTORS = {
    title: [
      ".product-title", "[class*=\"product-title\"]", "[class*=\"title\"]",
      "h1", "[data-pl=\"product-title\"]", ".title--container",
      ".product-name", ".sku-name", "[class*=\"name\"] h1",
    ],
    price: [
      ".product-price-current", "[class*=\"price\"]", "[class*=\"Price\"]",
      "[data-pl=\"product-price\"]", ".pdp-price", ".price--container",
      "[class*=\"current-price\"]", ".uniform-banner-box-price",
    ],
    images: [
      ".product-img img", ".gallery img", "[class*=\"image\"] img",
      ".pdp-image img", "[class*=\"gallery\"] img", "[class*=\"preview\"] img",
      ".magnifier-image", "[class*=\"main-image\"] img",
    ],
    description: [
      ".product-description", "[class*=\"desc\"]", "[class*=\"Description\"]",
      "[class*=\"detail\"]", ".product-property-list",
    ],
    sku: [
      "[data-product-id]", "[data-sku]", "[class*=\"sku\"]",
      "[data-item-id]", "[data-id]",
    ],
    seller: [
      ".store-name", "[class*=\"store\"] a", "[class*=\"shop\"] a",
      "[class*=\"seller\"]", "[class*=\"Supplier\"]",
    ],
    variants: {
      container: [
        ".sku-prop", "[class*=\"sku-prop\"]", "[class*=\"SKU\"]",
        "[class*=\"variant\"]", "[class*=\"option\"]", ".product-prop",
      ],
      label: [".sku-name", "[class*=\"prop-name\"]", "[class*=\"name\"]"],
      values: [
        ".sku-item", "[class*=\"sku-item\"]", "[class*=\"value\"]",
        "[class*=\"option\"]:not(a)", "span[class*=\"prop\"]",
      ],
    },
    specs: [
      ".specs-table tr", "[class*=\"spec\"] tr", ".product-prop li",
      "[class*=\"parameter\"] tr", "[class*=\"attribute\"] li",
    ],
  };

  function queryFirst(selectors, context = document) {
    for (const sel of selectors) {
      const el = context.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function getText(selectors, context = document) {
    const el = queryFirst(selectors, context);
    return el ? el.textContent.trim() : "";
  }

  function getAttr(selectors, attr, context = document) {
    const el = queryFirst(selectors, context);
    if (!el) return "";
    return el.getAttribute(attr) || el.src || "";
  }

  function getAllImages() {
    const imgs = [];
    const seen = new Set();
    for (const sel of SELECTORS.images) {
      document.querySelectorAll(sel).forEach((el) => {
        const src = el.getAttribute("src") || el.getAttribute("data-src") || "";
        if (src && !seen.has(src) && src.startsWith("http")) {
          seen.add(src);
          imgs.push(src);
        }
      });
    }
    return imgs;
  }

  function scrapeVariants() {
    const container = queryFirst(SELECTORS.variants.container);
    if (!container) return [];

    const groups = container.querySelectorAll("[class*=\"prop\"]:not([class*=\"item\"])");
    const variants = [];

    groups.forEach((group) => {
      const name = getText(SELECTORS.variants.label, group);
      const values = group.querySelectorAll(SELECTORS.variants.values.join(","));
      const options = [];
      values.forEach((v) => {
        const text = v.textContent.trim();
        const img = v.querySelector("img");
        const image = img ? (img.src || img.getAttribute("data-src") || "") : "";
        if (text) options.push({ value: text, image });
      });
      if (name && options.length > 0) {
        variants.push({ name, options });
      }
    });

    return variants;
  }

  function scrapeSpecs() {
    const specs = {};
    for (const sel of SELECTORS.specs) {
      const rows = document.querySelectorAll(sel);
      if (rows.length > 0) {
        rows.forEach((row) => {
          const cells = row.querySelectorAll("td, th, span, dt, dd");
          if (cells.length >= 2) {
            const key = cells[0].textContent.trim();
            const val = cells[1].textContent.trim();
            if (key && val) specs[key] = val;
          }
        });
        if (Object.keys(specs).length > 0) break;
      }
    }
    return specs;
  }

  function scrapeProduct() {
    const url = window.location.href;
    const isProductPage = url.includes("/item/") || url.includes("/product/") ||
      document.querySelector('[data-product-id]') ||
      queryFirst(SELECTORS.title);
    if (!isProductPage) return null;

    const title = getText(SELECTORS.title);
    if (!title) return null;

    const priceText = getText(SELECTORS.price);
    const price = parseFloat(priceText.replace(/[^0-9.,]/g, "").replace(",", ".")) || 0;

    const images = getAllImages();
    const mainImage = images[0] || "";

    const description = getText(SELECTORS.description);
    const sku = getAttr(SELECTORS.sku, "data-product-id") ||
      getAttr(SELECTORS.sku, "data-sku") ||
      getText(SELECTORS.sku);
    const seller = getText(SELECTORS.seller);

    const variants = scrapeVariants();
    const specs = scrapeSpecs();

    return {
      url,
      title,
      price,
      images,
      image: mainImage,
      description,
      sku,
      seller,
      variants,
      specs,
      scraped_at: new Date().toISOString(),
    };
  }

  function createMiniPreview(data) {
    const preview = document.createElement("div");
    preview.id = "bf-preview";
    Object.assign(preview.style, {
      position: "fixed", bottom: "90px", right: "20px", zIndex: "2147483646",
      background: "#1a1a2e", border: "1px solid rgba(255,255,255,0.1)",
      borderRadius: "12px", padding: "12px", maxWidth: "280px",
      boxShadow: "0 8px 32px rgba(0,0,0,0.5)", display: "none",
      color: "#fff", fontSize: "12px",
    });

    if (data.image) {
      const img = document.createElement("img");
      img.src = data.image;
      img.style.cssText = "width:100%;max-height:120px;object-fit:cover;border-radius:8px;margin-bottom:8px;";
      preview.appendChild(img);
    }
    const titleDiv = document.createElement("div");
    titleDiv.style.cssText = "font-weight:600;margin-bottom:4px;";
    titleDiv.textContent = data.title || "Sans titre";
    preview.appendChild(titleDiv);
    if (data.price > 0) {
      const priceDiv = document.createElement("div");
      priceDiv.style.cssText = "color:#6366f1;font-weight:600;";
      priceDiv.textContent = `${data.price.toFixed(2)} USD`;
      preview.appendChild(priceDiv);
    }
    return preview;
  }

  function injectImportButton() {
    const id = "bf-import-btn";
    if (document.getElementById(id)) return;

    const container = document.createElement("div");
    container.id = id;
    Object.assign(container.style, {
      position: "fixed", bottom: "20px", right: "20px", zIndex: "2147483647",
    });

    const btn = document.createElement("button");
    btn.textContent = "\uD83D\uDCE6 Importer dans BizFactory";
    Object.assign(btn.style, {
      padding: "12px 20px", borderRadius: "12px", border: "none",
      background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
      color: "white", fontSize: "14px", fontWeight: "600", cursor: "pointer",
      boxShadow: "0 4px 20px rgba(99,102,241,0.4)",
      transition: "all 0.2s",
    });
    btn.onmouseenter = () => { btn.style.transform = "scale(1.05)"; };
    btn.onmouseleave = () => { btn.style.transform = "scale(1)"; };

    const preview = document.createElement("div");

    btn.onclick = async () => {
      const data = scrapeProduct();
      if (!data) {
        setBtnText(btn, "Produit non d\u00e9tect\u00e9", "\u274C");
        return;
      }

      preview.replaceWith(createMiniPreview(data));
      preview.style.display = "block";

      setBtnText(btn, "Import en cours...", "\u23F3");
      btn.disabled = true;

      let lastError = "";
      for (let attempt = 1; attempt <= RETRY_LIMIT; attempt++) {
        try {
          const res = await chrome.runtime.sendMessage({ type: "ALIEXPRESS_IMPORT", data });
          if (res?.ok) {
            setBtnText(btn, "Import\u00e9 !", "\u2705");
            preview.style.display = "none";
            break;
          }
          lastError = res?.error || "Erreur";
        } catch (e) {
          lastError = e.message;
        }
        if (attempt < RETRY_LIMIT) {
          setBtnText(btn, `Tentative ${attempt + 1}/${RETRY_LIMIT}...`, "\u23F3");
          await new Promise((r) => setTimeout(r, 1000 * attempt));
        } else {
          setBtnText(btn, lastError || "Erreur", "\u274C");
        }
      }

      setTimeout(() => {
        btn.textContent = "\uD83D\uDCE6 Importer dans BizFactory";
        btn.disabled = false;
        preview.style.display = "none";
      }, 4000);
    };

    container.appendChild(btn);
    container.appendChild(preview);
    document.body.appendChild(container);
  }

  function setBtnText(btn, text, icon) {
    btn.textContent = `${icon || ""} ${text}`.trim();
  }

  // ── Message handler ──
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "TRIGGER_SCRAPE") {
      const data = scrapeProduct();
      if (!data) {
        sendResponse({ ok: false, error: "Produit non d\u00e9tect\u00e9" });
        return true;
      }
      chrome.runtime.sendMessage({ type: "ALIEXPRESS_IMPORT", data })
        .then((res) => sendResponse(res))
        .catch((e) => sendResponse({ ok: false, error: e.message }));
      return true;
    }
  });

  // ── Init ──
  function init() {
    injectImportButton();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // ── Smart MutationObserver ──
  mo = new MutationObserver(() => {
    const url = location.href;
    if (url !== currentUrl) {
      currentUrl = url;
      mo.disconnect();
      setTimeout(() => {
        injectImportButton();
        mo.observe(document, { subtree: true, childList: true });
      }, 1000);
    }
  });
  mo.observe(document, { subtree: true, childList: true });
})();
