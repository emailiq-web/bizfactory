import { createClient } from "@supabase/supabase-js";

export interface ScrapedProduct {
  id: string;
  source_channel: string;
  source_message_id: number;
  source_url: string;
  scraped_at: string;
  brand: string;
  model: string;
  category: string;
  price: number;
  currency: string;
  best_offer: number | null;
  condition: string;
  authenticity: string;
  description: string;
  raw_text: string;
  images: string[];
  seller_username?: string;
  seller_name?: string;
  location?: string;
  size?: string;
  tags: string[];
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      // Clé de stockage dédiée : ce client ne doit pas partager le storage key
      // du singleton (src/lib/supabase.ts), sinon GoTrueClient avertit sur
      // plusieurs instances concurrentes dans le même contexte navigateur.
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "bf-scraper-auth",
      },
    })
  : null;

function mapScraped(row: any): ScrapedProduct {
  return {
    id: row.id,
    source_channel: row.source_channel,
    source_message_id: row.source_message_id,
    source_url: row.source_url,
    scraped_at: row.scraped_at,
    brand: row.brand,
    model: row.model || "",
    category: row.category || "",
    price: Number(row.price) || 0,
    currency: row.currency || "EUR",
    best_offer: row.best_offer ? Number(row.best_offer) : null,
    condition: row.condition || "",
    authenticity: row.authenticity || "incertain",
    description: row.description || "",
    raw_text: row.raw_text || "",
    images: row.images || [],
    seller_username: row.seller_username || undefined,
    seller_name: row.seller_name || undefined,
    location: row.location || undefined,
    size: row.size || undefined,
    tags: row.tags || [],
  };
}

const TABLE = "scraped_products";

export async function listScraped(options?: {
  authenticity?: string;
  brand?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  limit?: number;
}): Promise<ScrapedProduct[]> {
    if (!supabase) { return []; }

  try {
    let query = supabase.from(TABLE).select("*").order("scraped_at", { ascending: false });

    if (options?.authenticity) query = query.eq("authenticity", options.authenticity);
    if (options?.brand) query = query.ilike("brand", `%${options.brand}%`);
    if (options?.category) query = query.ilike("category", `%${options.category}%`);
    if (options?.minPrice) query = query.gte("price", options.minPrice);
    if (options?.maxPrice) query = query.lte("price", options.maxPrice);
    if (options?.search) query = query.or(
      `brand.ilike.%${options.search}%,model.ilike.%${options.search}%,description.ilike.%${options.search}%`
    );
    if (options?.limit) query = query.limit(options.limit);

    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(mapScraped);
  } catch (e) {
    console.warn("[scraper] list error:", e);
    return [];
  }
}

export interface ScrapedAlert {
  id: string;
  type: "opportunité" | "info" | "new_product";
  title: string;
  message: string;
  read: boolean;
  date: string;
  productId: string;
  source_url: string;
}

export async function getScrapedAlerts(): Promise<ScrapedAlert[]> {
  const products = await listScraped({ limit: 50 });
  const alerts: ScrapedAlert[] = [];

  for (const p of products) {
    if (p.authenticity === "authentique") {
      alerts.push({
        id: `alert_auth_${p.id}`,
        type: "opportunité",
        title: `${p.brand} ${p.model} - ${p.price}€`,
        message: `Produit authentique trouvé à ${p.price}€${p.size ? ` (taille ${p.size})` : ""}${p.location ? ` - ${p.location}` : ""}`,
        read: false, date: p.scraped_at, productId: p.id, source_url: p.source_url,
      });
    }
    if (p.authenticity === "best replica") {
      alerts.push({
        id: `alert_rep_${p.id}`,
        type: "info",
        title: `Best replica: ${p.brand} ${p.model}`,
        message: `Réplique 1:1 détectée à ${p.price}€ - qualité mirror${p.size ? ` (${p.size})` : ""}`,
        read: false, date: p.scraped_at, productId: p.id, source_url: p.source_url,
      });
    }
    alerts.push({
      id: `alert_new_${p.id}`,
      type: "new_product",
      title: `Nouveau: ${p.brand} ${p.model || ""}`.trim(),
      message: `${p.category} - ${p.price}€ - ${p.authenticity}`,
      read: false, date: p.scraped_at, productId: p.id, source_url: p.source_url,
    });
  }
  return alerts.slice(0, 30);
}

export async function getScrapedStats(): Promise<{
  total: number;
  authentique: number;
  best_replica: number;
  replica: number;
  faux: number;
  incertain: number;
  avgPrice: number;
  cheapest: number;
  mostExpensive: number;
}> {
  if (!supabase) {
    return { total: 0, authentique: 0, best_replica: 0, replica: 0, faux: 0, incertain: 0, avgPrice: 0, cheapest: 0, mostExpensive: 0 };
  }

  try {
    const { data, error } = await supabase.from(TABLE).select("*");
    if (error) throw error;
    const products = (data || []).map(mapScraped);
    return {
      total: products.length,
      authentique: products.filter(p => p.authenticity === "authentique").length,
      best_replica: products.filter(p => p.authenticity === "best replica").length,
      replica: products.filter(p => p.authenticity === "replica").length,
      faux: products.filter(p => p.authenticity === "faux").length,
      incertain: products.filter(p => p.authenticity === "incertain").length,
      avgPrice: products.length ? Math.round(products.reduce((s, p) => s + p.price, 0) / products.length) : 0,
      cheapest: products.length ? Math.min(...products.map(p => p.price)) : 0,
      mostExpensive: products.length ? Math.max(...products.map(p => p.price)) : 0,
    };
  } catch (e) {
    console.warn("[scraper] stats error:", e);
    return { total: 0, authentique: 0, best_replica: 0, replica: 0, faux: 0, incertain: 0, avgPrice: 0, cheapest: 0, mostExpensive: 0 };
  }
}
