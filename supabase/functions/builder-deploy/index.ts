/**
 * Edge Function — déploiement Vercel des boutiques générées.
 *
 * Le token Vercel ne quitte jamais le serveur. JWT vérifié, plan payant
 * (statut + période validés par resolvePlan), limite de débit, plafond 10 Mo,
 * variables d'environnement en liste blanche et nom de déploiement lié à
 * l'utilisateur : aucun appelant ne peut déployer pour un autre compte ni
 * injecter un secret dans l'environnement Vercel.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient, enforceRateLimit, errorResponse, handleOptions,
  HttpError, isPaidPlan, jsonResponse, parseBody, requireMethod,
  requireUser, resolvePlan,
} from "../_shared/security.ts";

const fileSchema = z.object({
  path: z.string().min(1).max(500),
  content: z.string().max(2_000_000),
});

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("deploy"),
    name: z.string().min(1).max(100),
    files: z.array(fileSchema).min(1).max(200),
    env: z.record(z.string(), z.string()).optional(),
  }),
  z.object({ action: z.literal("status"), id: z.string().min(1).max(200) }),
]);

const MAX_TOTAL_BYTES = 10_000_000;

/**
 * Seules des valeurs publiques peuvent être transmises à Vercel.
 * Aucune clé API, token, secret, mot de passe, chemin système ou URL privée
 * n'est accepté : toute autre clé fait échouer le déploiement (fail-closed).
 */
const ALLOWED_ENV_KEYS = new Set([
  "NEXT_PUBLIC_APP_NAME",
  "NEXT_PUBLIC_STORE_NAME",
  "NEXT_PUBLIC_CURRENCY",
  "NEXT_PUBLIC_LOCALE",
  "NEXT_PUBLIC_THEME",
  "NEXT_PUBLIC_SUPPORT_EMAIL",
]);

function vercelHeaders(token: string) {
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

function validateEnv(raw: Record<string, string> | undefined): Record<string, string> {
  const env = raw ?? {};
  for (const [key, value] of Object.entries(env)) {
    if (!ALLOWED_ENV_KEYS.has(key)) {
      throw new HttpError(400, "invalid_env", "Variable d'environnement non autorisée");
    }
    if (value.length === 0 || value.length > 200 || /[\r\n\0]/.test(value)) {
      throw new HttpError(400, "invalid_env", "Valeur d'environnement invalide");
    }
  }
  return env;
}

/** Préfixe immuable dérivé du JWT : le nom ne peut pas être choisi librement. */
function ownerPrefix(userId: string): string {
  return `bf-${userId.replace(/[^a-f0-9]/gi, "").slice(0, 8) || "unknown"}-`;
}

function deploymentName(rawName: string, userId: string): string {
  const prefix = ownerPrefix(userId);
  const slug = rawName
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, Math.max(1, 100 - prefix.length)) || "store";
  return `${prefix}${slug}`;
}

function isOwnedDeployment(name: unknown, userId: string): boolean {
  return typeof name === "string" && name.startsWith(ownerPrefix(userId));
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, supabase } = await requireUser(req);
    const payload = await parseBody(req, bodySchema);
    await enforceRateLimit(createServiceClient(), userId, "vercel");

    const token = Deno.env.get("VERCEL_TOKEN") || "";
    if (!token) {
      return jsonResponse({ error: { code: "not_configured", message: "Déploiement indisponible" } }, 503);
    }

    if (payload.action === "status") {
      // Interroge Vercel par identifiant de déploiement : aucune inférence
      // à partir d'une URL et aucun statut déduit d'un timer local.
      const response = await fetch(
        `https://api.vercel.com/v13/deployments/${encodeURIComponent(payload.id)}`,
        { headers: vercelHeaders(token) },
      );
      if (!response.ok) return jsonResponse({ status: "error" });
      const data = await response.json();
      // On ne renvoie un statut que pour les déploiements portant le préfixe
      // du compte appelant : un identifiant deviné ne révèle rien sur autrui.
      if (!isOwnedDeployment(data.name, userId)) {
        return jsonResponse({ status: "error" });
      }
      const state = data.readyState;
      const status =
        state === "READY" ? "ready"
        : state === "BUILDING" || state === "QUEUED" || state === "INITIALIZING" ? "building"
        : "error";
      return jsonResponse({ status });
    }

    // Le déploiement (action qui consomme des ressources Vercel) exige un
    // abonnement payant en cours, relu en base et non fourni par le client.
    const plan = await resolvePlan(supabase, userId);
    if (!isPaidPlan(plan)) {
      throw new HttpError(403, "plan_required", "Abonnement payant requis");
    }

    const env = validateEnv(payload.env);
    const totalBytes = payload.files.reduce((sum, f) => sum + f.content.length, 0);
    if (totalBytes > MAX_TOTAL_BYTES) {
      return jsonResponse({ error: { code: "payload_too_large", message: "Projet trop volumineux" } }, 413);
    }

    const files = payload.files.map((f) => {
      const bytes = new TextEncoder().encode(f.content);
      let binary = "";
      bytes.forEach((b) => { binary += String.fromCharCode(b); });
      return { file: f.path, data: btoa(binary), encoding: "base64" };
    });

    const name = deploymentName(payload.name, userId);
    files.push({
      file: "vercel.json",
      data: btoa(JSON.stringify({
        framework: "nextjs",
        buildCommand: "next build",
        outputDirectory: ".next",
      })),
      encoding: "base64",
    });

    const body: Record<string, unknown> = {
      name,
      files,
      projectSettings: { framework: "nextjs", buildCommand: "next build", outputDirectory: ".next" },
    };
    if (Object.keys(env).length > 0) {
      body.env = Object.entries(env).map(([key, value]) => ({ key, value }));
    }

    const response = await fetch("https://api.vercel.com/v13/deployments", {
      method: "POST",
      headers: vercelHeaders(token),
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      console.error("[builder-deploy] Vercel error", response.status);
      return jsonResponse({ error: { code: "deploy_failed", message: "Déploiement échoué" } }, 502);
    }

    const result = await response.json();
    // Vercel renvoie l'hôte dans `url` (sans schéma) et l'identifiant dans
    // `id`. Sans ces deux valeurs, le déploiement est un échec : on ne
    // fabrique ni URL ni identifiant de repli.
    const host = typeof result.url === "string" ? result.url : "";
    const id = typeof result.id === "string" ? result.id : "";
    if (!host || !id) {
      console.error("[builder-deploy] réponse Vercel incomplète");
      return jsonResponse({ error: { code: "deploy_failed", message: "Déploiement échoué" } }, 502);
    }
    return jsonResponse({ url: `https://${host}`, id });
  } catch (error) {
    return errorResponse(error);
  }
});
