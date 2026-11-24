import { supabase } from "./supabase";

/**
 * Publie (ou archive) un article Ressel dans le catalogue PUBLIC de la boutique.
 *
 * `ressel_products` reste privé (RLS authentifiée). Le seul moyen honnête
 * d'obtenir un lien public réellement ouvrable est de dupliquer volontairement
 * l'article dans `public.products`, dont les lignes `status='active'` sont
 * lisibles par n'importe quel visiteur et commandables via le checkout existant.
 *
 * L'uuid de la fiche publique est mémorisé dans `ressel_products.public_product_id`
 * (migration 07) : republier met à jour la même fiche, sans doublon.
 */
export type ResselPublishInput = {
  id: string;
  name: string;
  description?: string | null;
  sell_price?: number | string | null;
  cost_price?: number | string | null;
  category?: string | null;
  image?: string | null;
  images?: string[] | null;
  stock?: number | string | null;
  public_product_id?: string | null;
};

function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : parseFloat(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

export async function setResselProductPublication(
  product: ResselPublishInput,
  storeId: string,
  status: "actif" | "archivé",
): Promise<string | null> {
  if (!storeId) throw new Error("Créez une boutique avant de publier un article.");

  const sell = toNumber(product.sell_price) ?? 0;
  const rawCost = toNumber(product.cost_price);
  const cost = rawCost != null && rawCost > 0 ? rawCost : null;
  const stock = Math.max(0, Math.trunc(toNumber(product.stock) ?? 0));

  const images: string[] = Array.isArray(product.images)
    ? product.images
    : String(product.image || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
  const imageUrl = images.find((s) => /^https?:\/\//i.test(s)) || null;

  const publicData = {
    name: product.name || "Article sans titre",
    description: String(product.description || ""),
    price: sell,
    cost_price: cost,
    category: String(product.category || ""),
    image_url: imageUrl,
    stock,
    status: status === "actif" ? "active" : "archived",
  };

  let publicId: string | null = product.public_product_id || null;

  if (publicId) {
    const { data, error } = await supabase
      .from("products")
      .update(publicData)
      .eq("id", publicId)
      .select("id");
    if (error) throw error;
    // La fiche publique a pu être supprimée entre-temps : on la recrée.
    if (!data || data.length === 0) publicId = null;
  }

  if (!publicId && status === "actif") {
    const { data, error } = await supabase
      .from("products")
      .insert({ store_id: storeId, ...publicData })
      .select("id")
      .single();
    if (error) throw error;
    publicId = data.id as string;
  }

  const { error: resselError } = await supabase
    .from("ressel_products")
    .update({
      status,
      ...(publicId ? { public_product_id: publicId } : {}),
    })
    .eq("id", product.id);
  if (resselError) throw resselError;

  return publicId;
}

export function publicProductLink(storeId: string, publicProductId: string): string {
  return `${window.location.origin}/store/${storeId}/products/${publicProductId}`;
}
