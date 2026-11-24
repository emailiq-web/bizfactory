import { supabase } from "./supabase";
import { invokeEdge } from "./edge";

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
 * Lit une vitrine via l'Edge Function publique (rate limitée).
 * Repli direct sur la RPC Supabase si la fonction n'est pas encore déployée :
 * le contrôle d'accès reste côté serveur (RLS + allowlist de colonnes).
 */
export async function fetchStorefront(subdomain: string): Promise<Storefront> {
  if (!SUBDOMAIN.test(subdomain)) {
    throw new Error("Sous-domaine invalide");
  }

  try {
    return await invokeEdge<Storefront>("storefront", { subdomain });
  } catch {
    const { data, error } = await supabase.rpc("get_public_storefront", {
      p_subdomain: subdomain.toLowerCase(),
    });
    if (error || !data) {
      throw new Error("Boutique introuvable");
    }
    return data as Storefront;
  }
}
