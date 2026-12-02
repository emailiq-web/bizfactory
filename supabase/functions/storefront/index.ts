/**
 * Vitrine publique d'une boutique, sans JWT (visitante anonyme).
 *
 * - entrée validée avec zod (sous-domaine strict) ;
 * - limite de fréquence par IP (hash SHA-256, IP brute jamais persistée) ;
 * - lecture via une RPC `security definer` qui filtre les colonnes :
 *   aucun mot de passe de boutique, coût/marge produit ou métrique financière
 *   ne sort du serveur ;
 * - le service_role n'est utilisé que côté serveur, pour la limite et la RPC.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient,
  errorResponse,
  handleOptions,
  HttpError,
  jsonResponse,
  parseBody,
  requireMethod,
} from "../_shared/security.ts";

const bodySchema = z.object({
  subdomain: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/i),
});

// La clé de débit est préfixée par le nom de la fonction : la RPC ne stocke
// qu'un compteur par clé, donc sans préfixe la vitrine, la waitlist et la
// newsletter partageaient le même quota.
const RATE_LIMIT_NAMESPACE = "storefront";
const RATE_LIMIT_PER_MINUTE = 60;

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip") || "unknown";
}

serve(async (req) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, "POST");
    const { subdomain } = await parseBody(req, bodySchema);
    const db = createServiceClient();

    const clientKey = await sha256(`${RATE_LIMIT_NAMESPACE}:${clientIp(req)}`);
    const { data: rate, error: rateError } = await db.rpc("consume_public_rate_limit", {
      p_client_key: clientKey,
      p_limit: RATE_LIMIT_PER_MINUTE,
    });
    if (rateError) {
      throw new HttpError(500, "server_config", "Limite de fréquence indisponible");
    }
    const rateResult = Array.isArray(rate) ? rate[0] : rate;
    if (!rateResult?.allowed) {
      throw new HttpError(429, "rate_limited", "Trop de requêtes, réessayez dans une minute");
    }

    const { data, error } = await db.rpc("get_public_storefront", {
      p_subdomain: subdomain.toLowerCase(),
    });
    if (error) {
      throw new HttpError(500, "server_config", "Impossible de lire la boutique");
    }
    if (!data) {
      throw new HttpError(404, "store_not_found", "Boutique introuvable");
    }

    return jsonResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
});
