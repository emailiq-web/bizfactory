import express from "express";
import net from "node:net";
import dns from "node:dns/promises";
import { chromium } from "playwright";

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "127.0.0.1";
// Fail-closed : aucun jeton => le service refuse de démarrer (au lieu d'être public).
const AUTH_TOKEN = process.env.AUTH_TOKEN || "";
if (!AUTH_TOKEN) {
  console.error("AUTH_TOKEN manquant : refusal de démarrer le render-server (fail-closed)");
  process.exit(1);
}

/** Seules les fiches produit AliExpress en HTTPS sont rendues. */
const ALLOWED_HOST = /^(?:(?:[a-z]{2}|www)\.)?aliexpress\.(?:com|us)$/;
const ALLOWED_PATH = /^\/(?:item|i)\/\d{5,20}\.html\/?$/;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] >= 224) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

function validateTarget(input) {
  if (typeof input !== "string" || input.length === 0 || input.length > 2000) {
    throw new Error("Invalid url");
  }
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error("Invalid url");
  }
  if (
    url.protocol !== "https:" ||
    !ALLOWED_HOST.test(url.hostname) ||
    url.username || url.password || url.port ||
    !ALLOWED_PATH.test(url.pathname)
  ) {
    throw new Error("Invalid url");
  }
  return `${url.origin}${url.pathname}`;
}

async function assertPublicHost(target) {
  // `validateTarget` renvoie une URL sérialisée : on relit le hostname ici
  // (accepter indifféremment une chaîne ou un URL évite dns.lookup(undefined)).
  let hostname;
  try {
    hostname = new URL(target).hostname;
  } catch {
    throw new Error("Invalid url");
  }
  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error("Invalid url");
  }
  if (!addresses.length || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Error("Invalid url");
  }
}

function assertFinalUrl(finalUrl, expected) {
  let url;
  try {
    url = new URL(finalUrl);
  } catch {
    throw new Error("Invalid redirect");
  }
  if (url.origin + url.pathname !== expected) throw new Error("Invalid redirect");
}

const app = express();
app.use(express.json({ limit: "1mb" }));

function requireAuth(req, res, next) {
  if (req.headers.authorization !== `Bearer ${AUTH_TOKEN}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

app.get("/health", (req, res) => {
  res.json({ status: "ok", browser: "playwright" });
});

app.post("/render", requireAuth, async (req, res) => {
  let target;
  try {
    target = validateTarget(req.body?.url);
    await assertPublicHost(target);
  } catch {
    return res.status(400).json({ error: "Invalid url" });
  }

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      locale: "en-US",
      // Aucune ressource tierce ne doit être chargée pendant le rendu.
      serviceWorkers: "block",
    });

    const page = await context.newPage();
    const blockedTypes = new Set(["image", "media", "font"]);
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (blockedTypes.has(request.resourceType())) return route.abort();
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        try {
          assertFinalUrl(request.url(), target);
        } catch {
          return route.abort();
        }
      }
      const requestUrl = request.url();
      if (!requestUrl.startsWith("https://") && !requestUrl.startsWith("data:")) {
        return route.abort();
      }
      try {
        const host = new URL(requestUrl).hostname;
        if (!ALLOWED_HOST.test(host) && !requestUrl.startsWith("data:")) return route.abort();
      } catch {
        return route.abort();
      }
      return route.continue();
    });

    await page.goto(target, { waitUntil: "domcontentloaded", timeout: 30000 });
    assertFinalUrl(page.url(), target);
    await page.waitForTimeout(1500);
    const html = await page.content();
    res.json({ html });
  } catch {
    res.status(400).json({ error: "Render failed" });
  } finally {
    await browser.close();
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Render server listening on ${HOST}:${PORT}`);
});
