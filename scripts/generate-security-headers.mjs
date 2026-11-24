#!/usr/bin/env node
/**
 * Génère les en-têtes de sécurité pour Vercel, Netlify et les hébergeurs
 * statiques (`public/_headers`) à partir des variables VITE_CSP_*.
 *
 * Par défaut : dry-run (affichage seulement).
 *   node scripts/generate-security-headers.mjs
 * Pour écrire les fichiers (après accord, car ils sont préexistants) :
 *   node scripts/generate-security-headers.mjs --write
 *
 * En mode --write, le CSP du bundle `dist/index.html` est aussi remplacé.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { buildCsp, sanitizeSources } from "./build-csp.mjs";

/** Lit uniquement les variables VITE_CSP_* de .env.local/.env (jamais de secret). */
function loadCspEnv() {
  const env = { ...process.env };
  for (const file of [".env", ".env.local"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*(VITE_CSP_[A-Z_]+)\s*=\s*(.*?)\s*$/);
      if (!match || match[1] in process.env) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      env[match[1]] = value;
    }
  }
  return env;
}

const env = loadCspEnv();
const csp = buildCsp(env);

const commonHeaders = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-XSS-Protection": "0",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(self)",
  "Content-Security-Policy": csp,
};

const vercel = {
  headers: [
    {
      source: "/(.*)",
      headers: Object.entries(commonHeaders).map(([key, value]) => ({ key, value })),
    },
  ],
};

const netlify = `[[headers]]
  for = "/*"
  [headers.values]
${Object.entries(commonHeaders)
  .map(([key, value]) => `    ${key} = ${JSON.stringify(value)}`)
  .join("\n")}
`;

const staticHeaders = `/*
${Object.entries(commonHeaders)
  .map(([key, value]) => `  ${key}: ${value}`)
  .join("\n")}
`;

const outputs = {
  "vercel.json": JSON.stringify(vercel, null, 2) + "\n",
  "netlify.toml": netlify,
  "public/_headers": staticHeaders,
};

const write = process.argv.includes("--write");

if (!write) {
  console.log("--- CSP générée ---\n" + csp + "\n");
  console.log("--- Fichiers (dry-run, rien n'est écrit) ---");
  for (const [name, content] of Object.entries(outputs)) {
    console.log(`\n### ${name}\n${content}`);
  }
  process.exit(0);
}

for (const [name, content] of Object.entries(outputs)) {
  writeFileSync(resolve(name), content, "utf8");
  console.log(`écrit: ${name}`);
}

const distIndex = resolve("dist/index.html");
if (existsSync(distIndex)) {
  const html = readFileSync(distIndex, "utf8");
  const updated = html.replace(
    /(<meta\s+http-equiv=["']Content-Security-Policy["']\s+content=")[^"]*(")/i,
    (_match, before, after) => `${before}${csp}${after}`,
  );
  if (updated !== html) {
    writeFileSync(distIndex, updated, "utf8");
    console.log("écrit: dist/index.html (CSP)");
  }
}

// Garder un contrôle visible : aucune origine de déploiement ne doit apparaître
// littéralement dans le générateur (tout vient de l'environnement).
console.log("Connect src retenu :", sanitizeSources(env.VITE_CSP_CONNECT).join(" ") || "(self uniquement)");
