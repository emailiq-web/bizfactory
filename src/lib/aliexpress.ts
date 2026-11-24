import { invokeEdge } from "./edge";

export interface AliExpressProduct {
  title: string;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  description: string;
  category: string;
  tags: string[];
  source?: string;
}

function extractProductId(url: string): string | null {
  const match = url.match(/(?:\/item\/|\/i\/|_)(\d{5,20})(?:\.html|\/|\?|$)/);
  return match ? match[1] : null;
}

/**
 * L'import passe exclusivement par l'Edge Function authentifiée : les clés
 * d'apis tierces (Affiliate API, ScrapingFish, ...) restent côté serveur.
 */
async function fetchFromEdgeFunction(url: string): Promise<AliExpressProduct | null> {
  try {
    const data = await invokeEdge<Record<string, unknown>>("aliexpress-fetch", { url });

    return {
      title: String(data.title || ""),
      price: typeof data.price === "number" ? data.price : parseFloat(String(data.price)) || 0,
      originalPrice: data.originalPrice ? parseFloat(String(data.originalPrice)) : undefined,
      imageUrl: String(data.imageUrl || ""),
      description: String(data.description || data.product_detail || ""),
      category: String(data.category || data.category_name || data.first_level_category_name || "General"),
      tags: Array.isArray(data.tags) ? data.tags.slice(0, 5).map(String) : [],
      source: String(data.source || "Edge Function"),
    };
  } catch {
    return null;
  }
}

function extractFromUrl(url: string): Partial<AliExpressProduct> {
  const titleMatch = url.match(/aliexpress\.com\/item\/[^/]*?-([^/]+?)\.html/);
  const titleFromUrl = titleMatch
    ? decodeURIComponent(titleMatch[1]).replace(/[_-]/g, " ")
    : "";

  return {
    title: titleFromUrl || "AliExpress Product",
    category: "General",
    tags: ["imported", "aliexpress"],
  };
}

function getMockProduct(url: string): AliExpressProduct {
  const id = extractProductId(url) || "unknown";
  const categories = ["Electronics", "Fashion", "Home & Garden", "Sports", "Beauty", "Automotive"];
  const category = categories[parseInt(id.slice(-1), 16) % categories.length];

  return {
    title: `Premium ${category} Product #${id.slice(0, 6)}`,
    price: 29.99,
    originalPrice: 49.99,
    imageUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&h=400&fit=crop",
    description: `High-quality premium ${category.toLowerCase()} product sourced from AliExpress. Features modern design and durable construction. Perfect for everyday use.`,
    category,
    tags: ["premium", "trending", "imported", category.toLowerCase().replace(/\s+/g, "-")],
    source: "Mock",
  };
}

export async function fetchAliExpressProduct(url: string, _signal?: AbortSignal): Promise<AliExpressProduct> {
  void _signal; // Signal conservé pour compatibilité d'appel ; invokeEdge ne le propage pas encore.
  const fromEdge = await fetchFromEdgeFunction(url);
  if (fromEdge) return fromEdge;

  return { ...getMockProduct(url), ...extractFromUrl(url) };
}
