import { supabase } from "./supabase";
import { invokeEdge, EdgeError } from "./edge";

/** Champs autorisés par la RPC `get_public_storefront` (allowlist serveur). */
export type StorefrontProduct = {
  id: string;
  store_id: string;
  name: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  category: string;
  image_url: string | null;
  stock: number;
  sku: string;
  is_physical: boolean;
  tags: string[];
};

export type StorefrontStore = {
  id: string;
  name: string;
  tagline: string;
  niche: string;
  description: string;
  logo_concept: string;
  primary_color: string;
  secondary_color: string;
  font_style: string;
  subdomain: string;
  cover_image_url: string | null;
  currency: string | null;
  target_audience: string;
  pricing_strategy: string;
};

export type Storefront = { store: StorefrontStore; products: StorefrontProduct[] };

const SUBDOMAIN = /^[a-z0-9][a-z0-9-]{1,62}$/i;

/**
 * Lit une vitrine via l'Edge Function publique.
 * Le repli RPC reste disponible uniquement si la fonction n'est pas
 * déployée (404/404-equivalent). Toute autre erreur — notamment 429 — est
 * propagée : elle doit être visible, pas confondue avec une boutique absente.
 */
export async function fetchStorefront(subdomain: string): Promise<Storefront> {
  if (!SUBDOMAIN.test(subdomain)) {
    throw new Error("Sous-domaine invalide");
  }

  let edgeError: unknown;
  try {
    return await invokeEdge<Storefront>("storefront", { subdomain });
  } catch (error) {
    edgeError = error;
    const code = error instanceof EdgeError ? error.code : (error as any)?.code;
    if (code !== 404 && code !== "not_found") throw error;
  }

  const { data, error } = await supabase.rpc("get_public_storefront", {
    p_subdomain: subdomain.toLowerCase(),
  });
  if (error || !data) {
    // Ne pas masquer une indisponibilité (429/5xx) en "boutique introuvable".
    const e = edgeError instanceof EdgeError ? edgeError : null;
    if (e && typeof e.status === "number" && e.status >= 400 && e.status !== 404) throw e;
    throw new Error(
      edgeError instanceof Error
        ? `Boutique introuvable (${edgeError.message})`
        : "Boutique introuvable",
    );
  }
  return data as Storefront;
}
