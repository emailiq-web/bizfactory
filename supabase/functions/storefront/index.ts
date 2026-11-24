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
const RATE_LIMIT_MAX = 120; // par IP, pour une fenêtre d'1 minute

async function hashIp(ip: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

serve(async (req) => {
  const origin = req.headers.get("origin");
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, "POST");
    const { subdomain } = await parseBody(req, bodySchema);
    const supabase = createServiceClient();
    const key = await hashIp(`${RATE_LIMIT_NAMESPACE}:${getClientIp(req)}`);

    const { data: rate, error: rateError } = await supabase.rpc("consume_public_rate_limit", {
      p_client_key: key,
      p_limit: RATE_LIMIT_MAX,
    });
    if (rateError) {
      console.error("storefront rate-limit error", rateError.message);
      throw new HttpError(500, "rate_limit_unavailable", "Vérification du débit indisponible");
    }
    if (!rate?.allowed) {
      throw new HttpError(429, "rate_limited", "Trop de demandes, réessayez plus tard");
    }

    const { data, error } = await supabase.rpc("get_public_storefront", {
      p_subdomain: subdomain.toLowerCase(),
    });
    if (error) {
      console.error("storefront rpc error", error.message);
      throw new HttpError(500, "storefront_unavailable", "Vitrine indisponible");
    }
    if (!data) {
      throw new HttpError(404, "not_found", "Boutique introuvable");
    }

    return jsonResponse(data, 200, origin);
  } catch (error) {
    return errorResponse(error, origin);
  }
});
