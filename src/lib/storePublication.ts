import { supabase } from "./supabase";
import { fetchStorefront, type Storefront } from "./storefront";
import { EdgeError } from "./edge";

/**
 * Publication vérifiable d'un catalogue enregistré.
 *
 * Deux mécanismes distincts ne doivent jamais être confondus :
 *   - la vitrine BizFactory dépend de `stores.status = 'active'` et de
 *     `products.status = 'active'`, et se lit via `get_public_storefront` ;
 *   - le déploiement Vercel du builder écrit `deploy_status` / `deploy_url`
 *     et ne rend pas une boutique visible dans la vitrine.
 *
 * Aucun succès n'est renvoyé ici sans une lecture publique confirmée. Le
 * navigateur ne fait plus d'écriture directe dans `stores` ni dans `products`.
 */

const SUBDOMAIN = /^[a-z0-9][a-z0-9-]{1,62}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ERROR_MESSAGES: Record<string, string> = {
  auth_required: "Connectez-vous pour publier votre boutique",
  catalog_access_denied: "Cette boutique n'appartient pas à votre compte",
  invalid_subdomain: "L'adresse publique de la boutique est invalide",
  empty_catalog: "Ajoutez au moins un produit avant de publier",
  invalid_catalog: "Vérifiez les prix et les quantités avant de publier",
  publication_not_verified: "La publication n'a pas pu être vérifiée",
  verification_failed: "La boutique n'est pas encore visible publiquement, réessayez",
  publish_failed: "Publication impossible, réessayez",
  pause_failed: "Impossible de mettre la boutique en pause, réessayez",
};

export class PublicationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "PublicationError";
    this.code = code;
  }
}

function mapError(error: { message?: string } | null | undefined, fallback: string): PublicationError {
  const code = (error?.message || "").trim();
  if (code && /^[a-z_]+$/.test(code)) {
    return new PublicationError(code, ERROR_MESSAGES[code] ?? fallback);
  }
  return new PublicationError("publish_failed", fallback);
}

/** Lien public réel : la route `/store/:id`, sans domaine fabriqué. */
export function publicStoreUrl(storeId: string, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "http://localhost");
  return `${base.replace(/\/$/, "")}/store/${storeId}`;
}

/**
 * Une seule lecture publique, strictement contrôlée. `expectedIds`, quand il
 * est fourni, exige que chaque produit publié soit effectivement visible.
 */
async function readVerifiedStorefront(
  storeId: string,
  subdomain: string,
  expectedIds?: string[],
): Promise<Storefront> {
  if (!SUBDOMAIN.test(subdomain)) {
    throw new PublicationError("invalid_subdomain", ERROR_MESSAGES.invalid_subdomain);
  }

  let storefront: Storefront;
  try {
    storefront = await fetchStorefront(subdomain);
  } catch (error) {
    // Une erreur de service (429, 5xx, réseau…) n'est PAS une preuve que la
    // boutique est absente : on la remonte avec son code pour que l'UI affiche
    // « service indisponible / trop de requêtes », pas « boutique introuvable ».
    const edge = error instanceof EdgeError ? error : null;
    const code = edge?.code ?? (error as { code?: unknown } | null)?.code;
    const numeric = typeof code === "number" ? code : Number(code);
    if (edge || (Number.isInteger(numeric) && numeric >= 400)) {
      const detail = edge?.message || (error instanceof Error ? error.message : "");
      throw new PublicationError(
        edge?.code != null ? String(edge.code) : "verification_unavailable",
        detail || ERROR_MESSAGES.verification_failed,
      );
    }
    throw new PublicationError("verification_failed", ERROR_MESSAGES.verification_failed);
  }

  if (
    !storefront.store ||
    storefront.store.id !== storeId ||
    !Array.isArray(storefront.products) ||
    storefront.products.length === 0 ||
    (expectedIds && !expectedIds.every((id) => storefront.products.some((p) => p.id === id)))
  ) {
    throw new PublicationError("verification_failed", ERROR_MESSAGES.verification_failed);
  }

  return storefront;
}

/**
 * Vérifie en lecture seule qu'une boutique est réellement servie par la
 * vitrine publique. Utilisé au rechargement pour reprendre sans republier.
 */
export async function verifyPublicStore(storeId: string, subdomain: string): Promise<string> {
  await readVerifiedStorefront(storeId, subdomain);
  return publicStoreUrl(storeId);
}

type PublishRpcResult = {
  ok?: boolean;
  store?: { id?: string; name?: string; subdomain?: string; status?: string };
  products?: Array<{ id?: string; status?: string }>;
};

/**
 * Active le catalogue via la RPC serveur, puis confirme que le catalogue
 * publié est effectivement lisible par la vitrine publique. Tant que cette
 * lecture n'a pas réussi, aucun lien n'est renvoyé.
 */
export async function publishAndVerifyStore(storeId: string): Promise<string> {
  const { data, error } = await supabase.rpc("publish_store_catalog", {
    p_store_id: storeId,
  });

  if (error) throw mapError(error, ERROR_MESSAGES.publish_failed);

  const published = data as PublishRpcResult | null;
  if (
    !published ||
    published.ok !== true ||
    !UUID.test(published.store?.id ?? "") ||
    published.store?.id !== storeId ||
    !SUBDOMAIN.test(published.store?.subdomain ?? "") ||
    published.store?.status !== "active" ||
    !Array.isArray(published.products) ||
    published.products.length === 0 ||
    published.products.some((p) => !UUID.test(p.id ?? "") || p.status !== "active")
  ) {
    throw new PublicationError("publication_not_verified", ERROR_MESSAGES.publication_not_verified);
  }

  await readVerifiedStorefront(
    storeId,
    published.store.subdomain!,
    published.products.map((p) => p.id!),
  );

  return publicStoreUrl(storeId);
}

/** Retire la boutique de la vitrine via la RPC, sans écriture directe. */
export async function pauseStoreCatalog(storeId: string): Promise<void> {
  const { data, error } = await supabase.rpc("pause_store_catalog", {
    p_store_id: storeId,
  });

  if (error) throw mapError(error, ERROR_MESSAGES.pause_failed);

  const paused = data as { ok?: boolean; store?: { id?: string; status?: string } } | null;
  if (
    !paused ||
    paused.ok !== true ||
    paused.store?.id !== storeId ||
    paused.store?.status !== "paused"
  ) {
    throw new PublicationError("pause_failed", ERROR_MESSAGES.pause_failed);
  }
}
