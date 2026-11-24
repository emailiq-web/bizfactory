/**
 * Liste d'attente et routes publiques d'achat.
 *
 * Un vendeur publie sa boutique, puis partage le lien de sa vitrine. L'acheteur
 * qui ouvre ce lien sur son téléphone n'a pas de compte : c'est un visiteur
 * anonyme. Si la liste d'attente intercepte la vitrine ou le paiement, la vente
 * est impossible. Ces routes doivent donc toujours rester joignables, que la
 * liste d'attente soit active ou non.
 *
 * Ces fonctions sont pures (aucune lecture de `window`) afin d'être testables
 * directement, y compris le scénario « deux sessions » :
 *   - session vendeur : connecté + bêta → accès au dashboard ;
 *   - session acheteur : anonyme → accès à la vitrine et au paiement.
 */

/** Routes d'achat public sur le domaine racine (voir `AnimatedRoutes`). */
const PUBLIC_STOREFRONT_PATTERNS: RegExp[] = [
  /^\/store\/[^/]+\/?$/, // vitrine publique
  /^\/store\/[^/]+\/products\/[^/]+\/?$/, // fiche produit publique
  /^\/checkout\/[^/]+\/?$/, // paiement de la boutique
];

/**
 * Vrai si la route sert la vitrine ou le paiement d'une boutique.
 * Sur un sous-domaine, `AppRouter` envoie toute route à la boutique
 * (`StoreBySubdomain`), donc toutes les routes y sont publiques par définition.
 */
export function isPublicStorefrontRoute(pathname: string, subdomain: string | null): boolean {
  if (subdomain) return true;
  return PUBLIC_STOREFRONT_PATTERNS.some((pattern) => pattern.test(pathname));
}

/**
 * Décision complète du gate de liste d'attente.
 * Les routes d'achat public ne sont jamais bloquées, quel que soit l'état de
 * la liste d'attente — c'est ce qui permet la première vente réelle.
 */
export function shouldBlockByWaitlist(options: {
  waitlistEnabled: boolean;
  betaBypass: boolean;
  earlyAccessBypass: boolean;
  pathname: string;
  subdomain: string | null;
}): boolean {
  if (!options.waitlistEnabled) return false;
  if (options.betaBypass) return false;
  if (options.earlyAccessBypass) return false;
  if (isPublicStorefrontRoute(options.pathname, options.subdomain)) return false;
  return true;
}
