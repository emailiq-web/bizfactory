import { supabase } from "./supabase";

/**
 * Enregistrement du catalogue via une RPC serveur atomique.
 * Le navigateur n'écrit jamais dans `stores` ni dans `products` :
 * il transmet un brief, reçoit le catalogue réellement sauvegardé,
 * et toute erreur serveur est propagée sans être déguisée en succès.
 */

export interface CatalogStoreInput {
  name: string;
  tagline?: string;
  niche?: string;
  description?: string;
  logo_concept?: string;
  primary_color?: string;
  secondary_color?: string;
  font_style?: string;
  pricing_strategy?: string;
  target_audience?: string;
}

export interface CatalogProductInput {
  name: string;
  description?: string;
  price: number;
  compare_at_price?: number | null;
  category?: string;
  image_url?: string | null;
  stock?: number;
  sku?: string;
  status?: string;
  ai_generated?: boolean;
  is_physical?: boolean;
  weight?: number | null;
  tags?: string[];
}

export interface SavedCatalogProduct extends CatalogProductInput {
  id: string;
  store_id: string;
  status: string;
}

export interface SavedCatalogStore extends CatalogStoreInput {
  id: string;
  user_id: string;
  subdomain: string;
  status: string;
}

export interface SavedCatalog {
  ok: boolean;
  reused: boolean;
  store: SavedCatalogStore;
  products: SavedCatalogProduct[];
}

const ERROR_MESSAGES: Record<string, string> = {
  auth_required: "Connectez-vous pour enregistrer votre boutique",
  invalid_idempotency_key: "Impossible de reprendre cet enregistrement, réessayez",
  invalid_catalog: "Les informations de la boutique ou des produits sont incomplètes",
  catalog_access_denied: "Cette boutique n'appartient pas à votre compte",
  product_not_found: "Produit introuvable ou déjà publié",
};

export class CatalogError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "CatalogError";
    this.code = code;
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return Object.fromEntries(entries.map(([k, v]) => [k, canonicalize(v)]));
  }
  return value;
}

/** Clé stable pour un même brief : les reprises ne créent pas de doublon. */
export function stableIdempotencyKey(
  store: CatalogStoreInput,
  products: CatalogProductInput[],
): string {
  const payload = JSON.stringify(canonicalize({ store, products }));
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `cat_${hash.toString(16).padStart(8, "0")}${payload.length.toString(16)}`;
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function mapError(error: { message?: string } | null | undefined): CatalogError {
  const code = (error?.message || "").trim();
  if (code && /^[a-z_]+$/.test(code)) {
    return new CatalogError(code, ERROR_MESSAGES[code] ?? "Enregistrement impossible");
  }
  return new CatalogError("save_failed", "Enregistrement impossible, réessayez");
}

export async function saveStoreCatalog(
  store: CatalogStoreInput,
  products: CatalogProductInput[],
): Promise<SavedCatalog> {
  const { data, error } = await supabase.rpc("save_store_catalog", {
    p_idempotency_key: stableIdempotencyKey(store, products),
    p_store: store,
    p_products: products,
  });

  if (error) throw mapError(error);

  const saved = data as SavedCatalog | null;
  if (
    !saved ||
    saved.ok !== true ||
    !isUuid(saved.store?.id) ||
    !isUuid(saved.store?.user_id) ||
    !Array.isArray(saved.products) ||
    saved.products.length !== products.length
  ) {
    throw new CatalogError("save_failed", "Le catalogue n'a pas pu être enregistré, réessayez");
  }

  if (
    saved.products.some(
      (p) => !isUuid(p.id) || p.store_id !== saved.store.id || /^gen_/.test(p.id),
    )
  ) {
    throw new CatalogError("save_failed", "Le catalogue renvoyé est incomplet, réessayez");
  }

  return saved;
}

export async function updateCatalogProductDraft(
  productId: string,
  price: number,
  stock: number,
): Promise<SavedCatalogProduct> {
  const { data, error } = await supabase.rpc("update_catalog_product_draft", {
    p_product_id: productId,
    p_price: price,
    p_stock: stock,
  });

  if (error) throw mapError(error);

  const result = data as { ok?: boolean; product?: SavedCatalogProduct } | null;
  if (!result?.ok || !isUuid(result.product?.id) || result.product.status !== "draft") {
    throw new CatalogError("save_failed", "La mise à jour du produit a échoué, réessayez");
  }

  return result.product;
}
