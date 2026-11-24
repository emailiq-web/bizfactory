import { env } from "../config/env.js";
import { UnauthorizedError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

const SUPABASE_URL = env.SUPABASE_URL;
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;

export const aliexpressService = {
  /**
   * `userId` est fourni par requireAuth (JWT vérifié + profil), jamais deviné
   * depuis la première ligne de la table profiles.
   */
  async importProduct(userId: string | undefined, data: {
    url: string; title: string; price: number; image: string;
    description: string; sku: string; seller: string;
    specs: Record<string, string>; scraped_at: string;
  }) {
    if (!userId) throw new UnauthorizedError("Authentification requise");
    const uid = userId;
    const category = Object.values(data.specs).join(", ").slice(0, 100) || "Non catégorisé";

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/rpc/import_aliexpress_product`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SERVICE_KEY,
          "Authorization": `Bearer ${SERVICE_KEY}`,
        },
        body: JSON.stringify({
          p_user_id: uid,
          p_name: data.title,
          p_image: data.image || "",
          p_cost_price: Math.round(data.price * 0.6 * 100) / 100,
          p_sell_price: data.price,
          p_stock: 0,
          p_platform: "aliexpress",
          p_category: category,
          p_status: "actif",
          p_margin: 40,
          p_added_date: new Date().toISOString().split("T")[0],
        }),
      }
    );

    if (!res.ok) {
      const err = await res.text();
      logger.error("RPC error:", err);
      throw new Error(`Erreur import: ${err.slice(0, 200)}`);
    }

    const result = await res.json();
    logger.info(`AliExpress product imported: ${data.title}`);
    return result;
  },
};
