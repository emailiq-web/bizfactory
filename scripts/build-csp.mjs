/**
 * Constructeur de CSP 100 % env-driven.
 *
 * Aucun domaine de déploiement n'est codé en dur : toutes les origines
 * proviennent de variables d'environnement publiques (VITE_CSP_*).
 * Ce fichier est volontairement en JavaScript pur : il est utilisé à la fois
 * par les tests Vitest et par scripts/generate-security-headers.mjs.
 */

const DIRECTIVES = [
  ["default-src", "VITE_CSP_DEFAULT", "'self'"],
  ["script-src", "VITE_CSP_SCRIPT", "'self'"],
  ["style-src", "VITE_CSP_STYLE", "'self'"],
  ["style-src-attr", "VITE_CSP_STYLE_ATTR", "'unsafe-inline'"],
  ["img-src", "VITE_CSP_IMG", "'self' data:"],
  ["media-src", "VITE_CSP_MEDIA", "'self' https:"],
  ["font-src", "VITE_CSP_FONT", "'self' data:"],
  ["connect-src", "VITE_CSP_CONNECT", "'self'"],
  ["frame-src", "VITE_CSP_FRAME", "'self'"],
  ["frame-ancestors", "VITE_CSP_ANCESTORS", "'self'"],
  ["object-src", "VITE_CSP_OBJECT", "'none'"],
  ["base-uri", "VITE_CSP_BASE", "'self'"],
  ["form-action", "VITE_CSP_FORM", "'self'"],
];

/**
 * Une source est soit un mot-clé CSP entre guillemets, soit une origine
 * valide (avec wildcard de sous-domaine autorisé uniquement en préfixe
 * d'hôte). Cela empêche l'injection d'une directive supplémentaire via ';'.
 */
const DANGEROUS_KEYWORDS = new Set(["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'", "*"]);

export function isValidSource(token, allowDangerous = false) {
  if (!token || /[;\r\n]/.test(token)) return false;
  if (/^'[^']+'$/.test(token)) {
    return allowDangerous || !DANGEROUS_KEYWORDS.has(token.toLowerCase());
  }
  if (token === "data:" || token === "blob:" || token === "filesystem:") return true;
  // Sources purement de schéma (ex. `https:` pour les images distantes).
  if (/^[a-z][a-z0-9+.-]*:$/i.test(token)) {
    return ["http:", "https:", "ws:", "wss:"].includes(token.toLowerCase());
  }

  let candidate = token;
  if (candidate.startsWith("*.")) candidate = "https://" + candidate.slice(2);
  try {
    const url = new URL(candidate);
    if (!["http:", "https:", "ws:", "wss:"].includes(url.protocol)) return false;
    return Boolean(url.hostname) && url.pathname === "/" && url.search === "" && url.hash === "";
  } catch {
    return false;
  }
}

export function sanitizeSources(value, allowDangerous = false) {
  if (!value) return [];
  return String(value)
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => isValidSource(token, allowDangerous));
}

/** Construit la politique CSP à partir des variables VITE_CSP_*. */
export function buildCsp(env = {}) {
  return DIRECTIVES
    .map(([directive, envName, fallback]) => {
      const raw = env[envName];
      // La base est toujours incluse ; seuls les fallback internes peuvent
      // contenir 'unsafe-inline' (attribut style), jamais une variable d'env.
      const sources = [
        ...new Set([
          ...sanitizeSources(fallback, true),
          ...sanitizeSources(raw),
        ]),
      ];
      return `${directive} ${sources.join(" ")}`;
    })
    .join("; ") + ";";
}

/** Le fichier index.html utilise les mêmes tokens, remplacés par Vite au build. */
export function cspMetaTemplate() {
  return DIRECTIVES
    .map(([directive, envName, fallback]) => {
      const sources = sanitizeSources(fallback, true);
      return `${directive} ${sources.join(" ")} %${envName}%`;
    })
    .join("; ") + ";";
}

export const CSP_ENV_NAMES = DIRECTIVES.map(([, envName]) => envName);
