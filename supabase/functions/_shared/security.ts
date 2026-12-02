/**
 * Utilitaires de sécurité partagés par les Edge Functions.
 *
 * Règles fortes :
 * - toute fonction facturée ou sensible exige un JWT Supabase vérifié (auth.uid()) ;
 * - les entrées sont validées avec zod (pas de confiance dans le client) ;
 * - le plafond absolu de 20 requêtes/minute est appliqué avant tout appel à un
 *   service tiers ; le crédit mensuel n'est débité qu'après une réponse valide,
 *   pour ne jamais facturer un échec du fournisseur ;
 * - les erreurs serveur ne sont jamais renvoyées brutes au client.
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0";
import { z } from "npm:zod@4.4.3";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** Plafond absolu, quel que soit le plan. */
export const ABSOLUTE_RATE_LIMIT_PER_MINUTE = 20;

/** Crédits IA inclus par plan (0 = pas d'accès). */
export const AI_CREDITS_BY_PLAN: Record<string, number> = {
  free: 3,
  starter: 10,
  pro: 50,
  enterprise: Number.POSITIVE_INFINITY,
};

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Erreurs publiques génériques : aucun détail serveur ne fuit. */
export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return jsonResponse({ error: { code: error.code, message: error.message } }, error.status);
  }
  console.error("[edge-function] unexpected error", error);
  return jsonResponse(
    { error: { code: "internal_error", message: "Erreur interne" } },
    500,
  );
}

export function handleOptions(req: Request): Response | null {
  return req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders }) : null;
}

export function requireMethod(req: Request, method = "POST"): void {
  if (req.method !== method) {
    throw new HttpError(405, "method_not_allowed", "Méthode non autorisée");
  }
}

/**
 * Valide le JWT transmis et retourne un client Supabase lié à l'utilisateur.
 * `auth.getUser()` vérifie la signature auprès de Supabase : un token forgé
 * côté client est donc rejeté. Le service_role n'est jamais utilisé ici.
 */
export async function requireUser(req: Request): Promise<{
  userId: string;
  email: string | null;
  /** Horodatage de confirmation fourni par Supabase Auth, jamais par le client. */
  emailConfirmedAt: string | null;
  supabase: SupabaseClient;
}> {
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    throw new HttpError(401, "unauthorized", "Authentification requise");
  }

  const url = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!url || !anonKey) {
    throw new HttpError(500, "server_config", "Configuration serveur incomplète");
  }

  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    throw new HttpError(401, "unauthorized", "Session invalide");
  }
  // L'email et sa date de confirmation sont fournis par Supabase Auth (jeton
  // vérifié) : jamais par le corps de la requête. Les fonctions d'envoi d'email
  // s'en servent comme destinataire et comme preuve d'identité.
  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    emailConfirmedAt: data.user.email_confirmed_at ?? null,
    supabase,
  };
}

/**
 * Seuls les abonnements payants connus donnent accès aux actions facturées
 * (les lifetime packs ne créent pas de ligne `subscriptions`). Liste fermée :
 * toute valeur inattendue est refusée.
 */
const PAID_PLANS = new Set(["starter", "pro", "enterprise"]);

export function isPaidPlan(plan: string): boolean {
  return PAID_PLANS.has(String(plan || "").toLowerCase());
}

/** Rôle lu dans profiles (source de vérité), jamais dans user_metadata. */
export async function isAdminProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new HttpError(500, "server_config", "Impossible de lire le profil");
  }
  return String(data?.role || "").toLowerCase() === "admin";
}

/**
 * Lit le plan depuis la table des abonnements — source de vérité serveur.
 *
 * Un plan n'est considéré comme payant que si le statut est 'active' ou
 * 'trialing' ET que la période courante n'est pas terminée. Les colonnes
 * exactes (`status`, `current_period_end`) sont celles des migrations
 * 00001_initial_schema.sql / 00_schema_complete.sql / 13_webhook_events.sql.
 * En cas de doute (statut inconnu, date absente ou invalide), on refuse fermé
 * en renvoyant 'free'.
 */
export async function resolvePlan(
  supabase: SupabaseClient,
  userId: string,
): Promise<string> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("plan, status, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new HttpError(500, "server_config", "Impossible de lire l'abonnement");
  }

  const status = String(data?.status || "").toLowerCase();
  if (status !== "active" && status !== "trialing") return "free";

  const periodEnd = data?.current_period_end;
  const periodEndMs = typeof periodEnd === "string" || typeof periodEnd === "number"
    ? new Date(periodEnd).getTime()
    : Number.NaN;
  if (!Number.isFinite(periodEndMs) || periodEndMs <= Date.now()) return "free";

  return String(data?.plan || "free").toLowerCase();
}

/**
 * Vérifie, sans rien débiter, que le plan autorise encore un crédit IA.
 * Utilisé avant l'appel au fournisseur ; le débit réel a lieu après succès
 * via `consumeQuota`, afin qu'un échec fournisseur ne consomme pas de crédit.
 */
export async function assertQuotaAvailable(
  serviceSupabase: SupabaseClient,
  userId: string,
  plan: string,
  bucket = "ai",
): Promise<void> {
  const monthlyLimit = AI_CREDITS_BY_PLAN[plan] ?? 0;
  if (bucket === "ai" && monthlyLimit === 0) {
    throw new HttpError(403, "quota_exceeded", "Crédits IA épuisés pour ce plan");
  }
  if (!Number.isFinite(monthlyLimit)) return;

  const { data, error } = await serviceSupabase
    .from("quotas_usage")
    .select("month_bucket, month_count")
    .eq("user_id", userId)
    .eq("bucket", bucket)
    .maybeSingle();
  if (error) {
    console.error("[edge-function] quota read failed", error);
    throw new HttpError(500, "server_config", "Quota indisponible");
  }

  // `month_bucket` est `date_trunc('month', now())` en base (UTC).
  const now = new Date();
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const bucketMs = data?.month_bucket ? new Date(data.month_bucket).getTime() : Number.NaN;
  const used = Number.isFinite(bucketMs) && bucketMs === monthStart
    ? Number(data?.month_count || 0)
    : 0;

  if (used >= monthlyLimit) {
    throw new HttpError(429, "quota_exceeded", "Crédits mensuels épuisés pour ce plan");
  }
}

/**
 * Quota mensuel + limite absolue par minute, atomiques via la fonction SQL
 * `public.consume_quota_credit(...)` (voir migration 09). Elle verrouille la
 * ligne, incrémente l'usage et refuse si une limite est atteinte.
 * `bucket` isole les compteurs (ia, email, aliexpress, vercel, e2b).
 */
export async function consumeQuota(
  serviceSupabase: SupabaseClient,
  userId: string,
  plan: string,
  bucket = "ai",
): Promise<void> {
  const monthlyLimit = AI_CREDITS_BY_PLAN[plan] ?? 0;
  if (bucket === "ai" && monthlyLimit === 0) {
    throw new HttpError(403, "quota_exceeded", "Crédits IA épuisés pour ce plan");
  }

  const result = await callQuotaRpc(serviceSupabase, userId, bucket,
    bucket === "ai" && Number.isFinite(monthlyLimit) ? monthlyLimit : null);
  if (!result.allowed) {
    const message = result.reason === "monthly_quota"
      ? "Crédits mensuels épuisés pour ce plan"
      : "Trop de requêtes, réessayez dans une minute";
    throw new HttpError(429, "quota_exceeded", message);
  }
}

/** Limite absolue uniquement (pas de quota mensuel) pour les actions non-IA. */
export async function enforceRateLimit(
  serviceSupabase: SupabaseClient,
  userId: string,
  bucket: string,
): Promise<void> {
  const result = await callQuotaRpc(serviceSupabase, userId, bucket, null);
  if (!result.allowed) {
    throw new HttpError(429, "rate_limited", "Trop de requêtes, réessayez dans une minute");
  }
}

async function callQuotaRpc(
  serviceSupabase: SupabaseClient,
  userId: string,
  bucket: string,
  monthlyLimit: number | null,
): Promise<{ allowed: boolean; reason?: string }> {
  const { data, error } = await serviceSupabase.rpc("consume_quota_credit", {
    p_user_id: userId,
    p_bucket: bucket,
    p_monthly_limit: monthlyLimit,
    p_rate_limit: ABSOLUTE_RATE_LIMIT_PER_MINUTE,
  });
  if (error) {
    console.error("[edge-function] quota rpc failed", error);
    throw new HttpError(500, "server_config", "Quota indisponible");
  }
  const raw = Array.isArray(data) ? data[0] : data;
  return { allowed: Boolean(raw?.allowed), reason: raw?.reason };
}

export async function parseBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "invalid_json", "Corps JSON invalide");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new HttpError(400, "validation_error", "Données invalides");
  }
  return result.data;
}

/** Client service_role, réservé aux écritures administratives serveur. */
export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !key) {
    throw new HttpError(500, "server_config", "Configuration serveur incomplète");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}
