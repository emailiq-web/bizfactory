import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import {
  createServiceClient, enforceRateLimit, errorResponse, requireUser,
} from "../_shared/security.ts";
import { resolveAllowedRedirect, validateAliExpressUrl } from "../_shared/urlValidation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

interface ProductData {
  title: string;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  description: string;
  category: string;
  tags: string[];
  source: string;
}

function extractMetaContent(html: string, property: string): string | null {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${property}["']`, "i"),
    new RegExp(`<meta[^>]+name=["']${property}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${property}["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function extractJsonLd(html: string): Record<string, unknown> | null {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1].trim());
      if (data["@type"] === "Product" || data["@type"] === "ItemPage") {
        return data;
      }
    } catch {
      continue;
    }
  }
  return null;
}

function extractProductId(url: string): string | null {
  const match = url.match(/(?:\/item\/|\/i\/|_)(\d{5,20})(?:\.html|\/|$)/);
  return match ? match[1] : null;
}

function extractFromHtml(html: string, url: string): ProductData {
  const productId = extractProductId(url) || "unknown";

  let title = extractMetaContent(html, "og:title")
    || extractMetaContent(html, "twitter:title")
    || extractMetaContent(html, "title")
    || "";

  const priceStr = extractMetaContent(html, "product:price:amount")
    || extractMetaContent(html, "og:price:amount")
    || "";
  let price = parseFloat(priceStr) || 0;

  let imageUrl = extractMetaContent(html, "og:image")
    || extractMetaContent(html, "twitter:image")
    || "";

  const description = extractMetaContent(html, "og:description")
    || extractMetaContent(html, "twitter:description")
    || extractMetaContent(html, "description")
    || "";

  let category = extractMetaContent(html, "product:category")
    || extractMetaContent(html, "og:category")
    || "General";

  const jsonLd = extractJsonLd(html);
  if (jsonLd) {
    title = (jsonLd.name as string) || title;
    description = (jsonLd.description as string) || description;
    if (jsonLd.offers) {
      const offers = jsonLd.offers as Record<string, unknown>;
      if (offers.price) {
        price = parseFloat(offers.price as string) || price;
      }
    }
    if (jsonLd.image) {
      const img = jsonLd.image as string | string[];
      imageUrl = (Array.isArray(img) ? img[0] : img) || imageUrl;
    }
    if (jsonLd.category) {
      category = jsonLd.category as string;
    }
  }

  if (!title) {
    const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
    title = titleMatch ? titleMatch[1].replace(/ - AliExpress.*$/i, "").trim() : `AliExpress Product #${productId}`;
  }

  const images: string[] = [];
  const imgRegex = /<img[^>]+src=["'](https?:\/\/ae[^"']+(?:\.jpg|\.jpeg|\.png|\.webp))["']/gi;
  let imgMatch;
  while ((imgMatch = imgRegex.exec(html)) !== null) {
    if (!images.includes(imgMatch[1])) {
      images.push(imgMatch[1]);
    }
  }
  const finalImage = imageUrl || images[0] || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&h=400&fit=crop";

  return {
    title: title.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").trim(),
    price: price || 29.99,
    originalPrice: price ? undefined : undefined,
    imageUrl: finalImage,
    description: description.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").trim() || `Premium product from AliExpress. High-quality ${category.toLowerCase()} item.`,
    category: category.replace(/&amp;/g, "&").trim(),
    tags: [category.toLowerCase().replace(/\s+/g, "-"), "aliexpress", "imported", "dropshipping"],
    source: "scraping",
  };
}

// --- AliExpress Affiliate API ---
const ALIEXPRESS_API_URL = "https://api.aliexpress.com/rest";

async function hmacSha256Hex(secret: string, data: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function formatTimestamp(date: Date): string {
  return date.getFullYear() + "-" +
    String(date.getMonth() + 1).padStart(2, "0") + "-" +
    String(date.getDate()).padStart(2, "0") + " " +
    String(date.getHours()).padStart(2, "0") + ":" +
    String(date.getMinutes()).padStart(2, "0") + ":" +
    String(date.getSeconds()).padStart(2, "0");
}

interface AffiliateProduct {
  product_title?: string;
  product_main_image_url?: string;
  sale_price?: string;
  original_price?: string;
  product_detail_url?: string;
  second_level_category_name?: string;
  first_level_category_name?: string;
  product_description?: string;
}

async function fetchViaAffiliateApi(url: string): Promise<ProductData | null> {
  const appKey = Deno.env.get("ALIEXPRESS_AFFILIATE_APP_KEY");
  const appSecret = Deno.env.get("ALIEXPRESS_AFFILIATE_APP_SECRET");
  const accessToken = Deno.env.get("ALIEXPRESS_AFFILIATE_ACCESS_TOKEN");

  if (!appKey || !appSecret || !accessToken) return null;

  const productId = extractProductId(url);
  if (!productId) return null;

  const timestamp = formatTimestamp(new Date());
  const params: Record<string, string> = {
    app_key: appKey,
    format: "json",
    method: "aliexpress.affiliate.productdetail.get",
    product_ids: productId,
    session: accessToken,
    sign_method: "sha256",
    target_currency: "USD",
    target_language: "en",
    timestamp,
  };

  const sortedKeys = Object.keys(params).sort();
  const signStr = appSecret + sortedKeys.map((k) => k + params[k]).join("") + appSecret;
  const sign = await hmacSha256Hex(appSecret, signStr);

  try {
    const body = new URLSearchParams({ ...params, sign }).toString();
    const response = await fetch(ALIEXPRESS_API_URL, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    if (!response.ok) return null;

    const data = await response.json();
    const result = data?.aliexpress_affiliate_productdetail_get_response?.result;
    if (!result) return null;

    const products = result.products?.product;
    if (!products || products.length === 0) return null;

    const product: AffiliateProduct = Array.isArray(products) ? products[0] : products;

    return {
      title: product.product_title?.trim() || "",
      price: parseFloat(product.sale_price || "0") || 29.99,
      originalPrice: product.original_price ? parseFloat(product.original_price) : undefined,
      imageUrl: product.product_main_image_url || "",
      description: product.product_description?.trim() || "",
      category: product.first_level_category_name || product.second_level_category_name || "General",
      tags: ["aliexpress", "imported", "dropshipping"],
      source: "aliExpressAPI",
    };
  } catch {
    return null;
  }
}

// --- Self-hosted Playwright render server (Hostinger VPS) ---
async function fetchViaRenderServer(url: string): Promise<string | null> {
  const serverUrl = Deno.env.get("RENDER_SERVER_URL");
  const authToken = Deno.env.get("RENDER_SERVER_AUTH_TOKEN");
  if (!serverUrl) return null;

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

    const response = await fetch(`${serverUrl}/render`, {
      method: "POST",
      redirect: "error",
      headers,
      body: JSON.stringify({ url }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.html || null;
  } catch {
    return null;
  }
}

// --- ScrapingFish ---
const SCRAPINGFISH_API_URL = "https://api.scrapingfish.com/api/v1/";

async function fetchViaScrapingFish(url: string): Promise<string | null> {
  const apiKey = Deno.env.get("SCRAPINGFISH_API_KEY");
  if (!apiKey) return null;

  try {
    const params = new URLSearchParams({
      api_key: apiKey,
      url: url,
      render_js: "true",
    });
    const response = await fetch(`${SCRAPINGFISH_API_URL}?${params}`, {
      redirect: "error",
      headers: { "User-Agent": "ScrapingFish-Deno" },
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

// --- Direct fetch (fallback) ---
const MAX_REDIRECTS = 3;

/**
 * Les redirections sont désactivées dans `fetch` : chaque `Location` est
 * résolue et validée AVANT la requête suivante. Une destination interdite
 * n'est donc jamais contactée, même pendant une redirection intermédiaire.
 */
async function fetchDirect(url: string): Promise<string | null> {
  let currentUrl = validateAliExpressUrl(url);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let response: Response;
    try {
      response = await fetch(currentUrl, {
        redirect: "manual",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.5",
        },
      });
    } catch {
      return null;
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      try {
        currentUrl = resolveAllowedRedirect(location, currentUrl);
      } catch {
        return null;
      }
      continue;
    }

    if (!response.ok) return null;
    // Défense en profondeur : la réponse doit provenir de l'URL validée.
    validateAliExpressUrl(response.url || currentUrl);
    return await response.text();
  }

  return null;
}

// --- Main handler ---
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { userId } = await requireUser(req);
    await enforceRateLimit(createServiceClient(), userId, "aliexpress");

    const body = await req.json().catch(() => null);
    let url: string;
    try {
      url = validateAliExpressUrl(body?.url);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid AliExpress URL" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Tier 1: AliExpress Affiliate API (official, returns clean JSON)
    let product = await fetchViaAffiliateApi(url);
    if (product) {
      return new Response(JSON.stringify(product), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Tier 2: Self-hosted Playwright render server (Hostinger VPS)
    let html = await fetchViaRenderServer(url);
    if (html) {
      product = extractFromHtml(html, url);
      product.source = "renderServer";
      return new Response(JSON.stringify(product), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Tier 3: ScrapingFish (JS rendering + Cloudflare bypass)
    html = await fetchViaScrapingFish(url);
    if (html) {
      product = extractFromHtml(html, url);
      product.source = "scrapingFish";
      return new Response(JSON.stringify(product), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Tier 4: Direct fetch (last resort)
    html = await fetchDirect(url);
    if (html) {
      product = extractFromHtml(html, url);
      return new Response(JSON.stringify(product), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    throw new Error("Failed to fetch product page from all sources");
  } catch (err) {
    return errorResponse(err);
  }
});
