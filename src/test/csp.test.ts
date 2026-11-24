import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildCsp, cspMetaTemplate, isValidSource, sanitizeSources } from "../../scripts/build-csp.mjs";

const root = (relative: string) => resolve(process.cwd(), relative);

describe("CSP env-driven", () => {
  it("n'intègre aucune origine de déploiement codée en dur", () => {
    const builder = readFileSync(root("scripts/build-csp.mjs"), "utf8");
    const html = readFileSync(root("index.html"), "utf8");
    for (const source of [builder, html]) {
      expect(source).not.toMatch(/supabase\.co|localhost|api\.openai\.com|cxjjvedlfalkrtmghiqr/i);
    }
  });

  it("n'autorise pas 'unsafe-inline' dans script-src", () => {
    const csp = buildCsp({ VITE_CSP_SCRIPT: "https://challenges.cloudflare.com" });
    const scriptSrc = csp.split(";").find((d) => d.trim().startsWith("script-src")) || "";
    expect(scriptSrc).not.toContain("unsafe-inline");
    // Les styles inline restent nécessaires aux bibliothèques UI (style="" ;).
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
  });

  it("construit connect-src uniquement depuis l'environnement", () => {
    const csp = buildCsp({
      VITE_CSP_CONNECT: "https://mon-ref.supabase.co wss://mon-ref.supabase.co https://api.stripe.com",
    });
    expect(csp).toContain(
      "connect-src 'self' https://mon-ref.supabase.co wss://mon-ref.supabase.co https://api.stripe.com",
    );
  });

  it("rejette les tentatives d'injection de directive via les variables d'env", () => {
    expect(sanitizeSources("https://ok.example.com; script-src 'unsafe-inline'"))
      .toEqual([]);
    expect(isValidSource("'unsafe-inline'; connect-src https://evil.example")).toBe(false);
    expect(isValidSource("javascript:alert(1)")).toBe(false);
  });

  it("le template HTML ne contient que des tokens d'environnement", () => {
    const template = cspMetaTemplate();
    expect(template).toMatch(/connect-src 'self' %VITE_CSP_CONNECT%/);
    expect(template).not.toContain("supabase.co");
  });

  it("index.html ne contient plus de script inline ni d'origine de développement", () => {
    const html = readFileSync(root("index.html"), "utf8");
    expect(html).toContain('/unregister-sw.js');
    expect(html).not.toContain("<script>");
    expect(html).not.toMatch(/ws:\/\/localhost|http:\/\/localhost/);
  });

  // Ces fichiers sont générés par scripts/generate-security-headers.mjs. S'ils
  // ne sont pas régénérés après un changement de VITE_CSP_*, un header CSP
  // périmé écrase la meta CSP de index.html et bloque Stripe.js en production.
  it("les en-têtes générés autorisent Stripe.js dans script-src ET frame-src", () => {
    const directive = (content: string, name: string) =>
      content
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${name} `)) || "";

    for (const file of ["vercel.json", "netlify.toml", "public/_headers"]) {
      const content = readFileSync(root(file), "utf8");
      expect(directive(content, "script-src"), file).toContain("https://js.stripe.com");
      expect(directive(content, "frame-src"), file).toContain("https://js.stripe.com");
    }
  });

  it("le .htaccess O2Switch gère le fallback SPA sans dupliquer la CSP", () => {
    const htaccess = readFileSync(root("public/.htaccess"), "utf8");
    expect(htaccess).toMatch(/RewriteRule \. \/index\.html \[L\]/);
    expect(htaccess).not.toMatch(/Content-Security-Policy/i);
  });
});
