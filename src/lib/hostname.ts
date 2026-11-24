/**
 * Domaine racine des boutiques en sous-domaine.
 *
 * Source unique : VITE_ROOT_DOMAIN si fourni, sinon le domaine canonique
 * `bizfactory.fr`. Aucune autre occurrence du domaine ne doit etre codee
 * en dur dans le front (emails, textes CNAME, URL de deploiement inclus).
 */
const configuredRootDomain = import.meta.env.VITE_ROOT_DOMAIN as string | undefined;

export const ROOT_DOMAIN: string = (configuredRootDomain || "bizfactory.fr")
  .trim()
  .replace(/^https?:\/\//i, "")
  .replace(/:.*$/, "")
  .replace(/\/.*$/, "")
  .toLowerCase();

export const DEV_HOSTNAME = "localhost";

export function getSubdomain(): string | null {
  if (typeof window === "undefined") return null;
  const hostname = window.location.hostname.toLowerCase();
  if (hostname === DEV_HOSTNAME || hostname === "127.0.0.1") return null;

  // Ne correspond qu'a `*.ROOT_DOMAIN` : l'apex et `www` ne sont pas des boutiques.
  const suffix = `.${ROOT_DOMAIN}`;
  if (!hostname.endsWith(suffix)) return null;

  const sub = hostname.slice(0, -suffix.length);
  if (!sub || sub === "www" || sub.includes(".")) return null;
  return sub;
}

export function isSubdomainRequest(): boolean {
  return getSubdomain() !== null;
}
