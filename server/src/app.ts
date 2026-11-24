import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { supabaseAdmin } from "./config/database.js";
import routes from "./routes/index.js";

const app = express();

const corsOrigins = env.CORS_ORIGIN.split(",").map((s) => s.trim());

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(cookieParser());
app.use(morgan("dev"));
// Le webhook Stripe doit recevoir le corps BRUT pour vérifier la signature.
// Ancien chemin conservé pour compatibilité ; chemin réel monté par payments.routes.
app.use("/api/webhook", express.raw({ type: "application/json" }));
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));
app.use("/api", express.json({ limit: "10mb" }));
app.use("/api", apiLimiter);

app.use("/shops", express.static(path.resolve(env.SHOPS_DIR)));

app.use(async (req, res, next) => {
  const hostname = req.hostname;
  const hostnameLower = hostname.toLowerCase();
  const rootDomain = env.ROOT_DOMAIN.toLowerCase().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");

  // Wildcard subdomain *.ROOT_DOMAIN
  if (hostnameLower.endsWith(`.${rootDomain}`)) {
    const sub = hostname.slice(0, -(rootDomain.length + 1));
    if (sub && sub !== "www") {
      const shopPath = path.resolve(env.SHOPS_DIR, sub, "index.html");
      if (fs.existsSync(shopPath)) {
        return res.sendFile(shopPath);
      }
    }
  }

  // Custom domain lookup
  if (!hostname.startsWith("www.") && !hostnameLower.endsWith(rootDomain)) {
    try {
      const { data } = await supabaseAdmin
        .from("stores")
        .select("subdomain")
        .eq("custom_domain", hostname)
        .eq("deploy_status", "deployed")
        .single();
      if (data) {
        const shopPath = path.resolve(env.SHOPS_DIR, (data as any).subdomain, "index.html");
        if (fs.existsSync(shopPath)) {
          return res.sendFile(shopPath);
        }
      }
    } catch {
      // No custom domain match, continue
    }
  }

  next();
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

app.get("/sitemap.xml", async (_req, res) => {
  try {
    const { data } = await supabaseAdmin
      .from("stores")
      .select("subdomain, custom_domain, updated_at, name")
      .eq("deploy_status", "deployed");
    const stores = (data as any[]) || [];
    const urls = stores.map((s) => {
      const loc = s.custom_domain
        ? `https://${s.custom_domain}`
        : `https://${s.subdomain}.${env.ROOT_DOMAIN.replace(/^https?:\/\//i, "").replace(/\/.*$/, "")}`;
      return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${s.updated_at || new Date().toISOString()}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`;
    }).join("\n");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
    res.header("Content-Type", "application/xml");
    res.send(xml);
  } catch {
    res.status(500).send("Error generating sitemap");
  }
});

app.use("/api", routes);

app.use(errorHandler);

export default app;
