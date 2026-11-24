/**
 * Validation stricte d'URL AliExpress (anti-SSRF), partagée entre les Edge
 * Functions et testable sans runtime Deno.
 *
 * Une recherche `includes("aliexpress.com")` accepte à tort
 * `https://evil.tld/?x=aliexpress.com` ou un sous-domaine arbitraire. On exige :
 * HTTPS, hôte AliExpress exact, aucun credential ni port, et un chemin de
 * fiche produit. L'URL normalisée est la seule qui doit quitter le serveur.
 */
export const ALLOWED_ALIEXPRESS_HOST = /^(?:(?:[a-z]{2}|www)\.)?aliexpress\.(?:com|us)$/;
export const ALLOWED_PRODUCT_PATH = /^\/(?:item|i)\/\d{5,20}\.html\/?$/;

export function validateAliExpressUrl(input: unknown): string {
  if (typeof input !== "string" || input.length === 0 || input.length > 2000) {
    throw new Error("Invalid AliExpress URL");
  }
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error("Invalid AliExpress URL");
  }
  if (
    parsed.protocol !== "https:" ||
    !ALLOWED_ALIEXPRESS_HOST.test(parsed.hostname) ||
    parsed.username ||
    parsed.password ||
    parsed.port ||
    !ALLOWED_PRODUCT_PATH.test(parsed.pathname)
  ) {
    throw new Error("Invalid AliExpress URL");
  }
  // Query/fragment supprimés : aucune donnée non validée ne quitte le serveur.
  return `${parsed.origin}${parsed.pathname}`;
}

/**
 * Résout l'en-tête `Location` d'une redirection SANS l'avoir suivie.
 *
 * Le fetch doit être appelé avec `redirect: "manual"` : la cible est validée
 * ici, avant la requête suivante. Une redirection relative est résolue contre
 * l'URL courante, puis passe exactement les mêmes contrôles anti-SSRF que
 * l'URL d'entrée (HTTPS, hôte AliExpress exact, chemin de fiche produit).
 */
export function resolveAllowedRedirect(location: unknown, currentUrl: string): string {
  if (typeof location !== "string" || location.length === 0 || location.length > 2000) {
    throw new Error("Invalid AliExpress redirect");
  }
  let target: URL;
  try {
    target = new URL(location, currentUrl);
    return validateAliExpressUrl(target.toString());
  } catch {
    throw new Error("Invalid AliExpress redirect");
  }
}
