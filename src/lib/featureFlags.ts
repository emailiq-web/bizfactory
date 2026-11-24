/**
 * Feature flags serveurs partagés (Phase 2 — focalisation).
 *
 * Aucune migration SQL : comme `waitlist.ts`, la configuration vit dans la
 * colonne JSON existante `site_settings.global_feature_flags`. Un cache
 * localStorage applique l'état dès le premier rendu, avant la réponse Supabase.
 *
 * Deux responsabilités :
 *  1. statut global de toute fonctionnalité (onglet admin « Feature Flags ») ;
 *  2. visibilité des modules secondaires, regroupés hors du parcours principal
 *     « idée → boutique générée → produits → paiement → mise en ligne ».
 *
 * Un module secondaire n'est masqué ni par suppression de route ni par code en
 * dur dans la navigation : il est simply déplacé dans une section repliable et
 * conditionné à un statut serveur + un plan minimum.
 */
import { supabase } from "./supabase";
import type { FeatureFlag, FeatureStatus, GlobalFeatureFlags, PlanId } from "./types";

export { type FeatureStatus, type GlobalFeatureFlags } from "./types";

/** Clé v1 : cache des flags globaux, distinct du cache waitlist (v2). */
export const FEATURE_FLAGS_CACHE_KEY = "bf_global_feature_flags_v1";

/** Ordre des plans, partagé avec la navigation du dashboard. */
export const PLAN_LEVEL: Record<PlanId, number> = {
  free: 0,
  starter: 1,
  pro: 2,
  enterprise: 3,
  ressel: 4,
  admin: 99,
};

const VALID_STATUSES: FeatureStatus[] = ["active", "blocked", "maintenance", "new", "beta"];

export interface SecondaryModule {
  key: string;
  label: string;
  description: string;
  /** Plan minimum à partir duquel le module est disponible. */
  minPlan: PlanId;
}

/**
 * Modules hors du parcours principal. Les routes restent intactes : seuls leur
 * regroupement et leur conditions d'affichage changent.
 */
export const SECONDARY_MODULES: SecondaryModule[] = [
  { key: "ai_builder", label: "AI Builder", description: "Constructeur avancé, au-delà de la génération en 5 minutes.", minPlan: "free" },
  { key: "ai_image_gen", label: "Génération d'images IA", description: "Création de visuels produits par IA.", minPlan: "starter" },
  { key: "aliexpress_import", label: "Import AliExpress", description: "Import de produits depuis AliExpress.", minPlan: "free" },
  { key: "telegram_scraper", label: "Scraper Telegram", description: "Veille produits via Telegram.", minPlan: "free" },
  { key: "analytics_advanced", label: "Analytics avancés", description: "Statistiques poussées au-delà du suivi de base.", minPlan: "starter" },
  { key: "marketing", label: "Marketing", description: "Campagnes et routage marketing.", minPlan: "starter" },
  { key: "payouts", label: "Paiements", description: "Suivi des reversements.", minPlan: "starter" },
  { key: "pack_access", label: "Packs", description: "Packs lifetime et comparateur.", minPlan: "starter" },
  { key: "team_members", label: "Équipe", description: "Gestion des membres de l'équipe.", minPlan: "pro" },
  { key: "affiliate_program", label: "Affiliation", description: "Programme d'affiliation.", minPlan: "pro" },
  { key: "ressel", label: "Ressel", description: "Suite de revente avancée.", minPlan: "ressel" },
];

export function isSecondaryKey(key: string | undefined): boolean {
  if (!key) return false;
  return SECONDARY_MODULES.some((m) => m.key === key);
}

/** Normalise un flag partiel (Supabase, localStorage ou ancienne donnée). */
export function normalizeFeatureFlag(key: string, value: unknown): FeatureFlag | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Partial<FeatureFlag>;
  const status: FeatureStatus = VALID_STATUSES.includes(raw.status as FeatureStatus)
    ? (raw.status as FeatureStatus)
    : "active";
  return {
    featureKey: typeof raw.featureKey === "string" ? raw.featureKey : key,
    status,
    label: typeof raw.label === "string" ? raw.label : key,
    ...(typeof raw.description === "string" ? { description: raw.description } : {}),
    ...(typeof raw.updatedAt === "string" ? { updatedAt: raw.updatedAt } : {}),
    ...(typeof raw.updatedBy === "string" ? { updatedBy: raw.updatedBy } : {}),
  };
}

/** Statut d'une fonctionnalité. Par défaut active : le plan fait le reste. */
export function getFeatureStatus(
  flags: GlobalFeatureFlags | null | undefined,
  key: string,
  fallback: FeatureStatus = "active",
): FeatureStatus {
  return normalizeFeatureFlag(key, flags?.[key])?.status ?? fallback;
}

/** Écrit un seul flag en conservant toutes les autres clés, dont `waitlist`. */
export function withFeatureStatus(
  flags: GlobalFeatureFlags | null | undefined,
  key: string,
  status: FeatureStatus,
  meta?: Partial<Pick<FeatureFlag, "description" | "updatedAt" | "updatedBy">>,
): GlobalFeatureFlags {
  const current = normalizeFeatureFlag(key, flags?.[key]);
  const next: FeatureFlag = {
    featureKey: key,
    status,
    label: current?.label ?? key,
    ...(current?.description ? { description: current.description } : {}),
    ...(current?.updatedAt ? { updatedAt: current.updatedAt } : {}),
    ...(current?.updatedBy ? { updatedBy: current.updatedBy } : {}),
    ...(meta?.description !== undefined ? { description: meta.description } : {}),
    ...(meta?.updatedAt !== undefined ? { updatedAt: meta.updatedAt } : {}),
    ...(meta?.updatedBy !== undefined ? { updatedBy: meta.updatedBy } : {}),
  };
  return { ...(flags ?? {}), [key]: next };
}

/** Lecture synchrone du cache : évite un flash de navigation au premier rendu. */
export function readCachedFlags(): GlobalFeatureFlags {
  try {
    const raw = localStorage.getItem(FEATURE_FLAGS_CACHE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as GlobalFeatureFlags;
  } catch {
    return {};
  }
}

export function writeCachedFlags(flags: GlobalFeatureFlags): void {
  try {
    localStorage.setItem(FEATURE_FLAGS_CACHE_KEY, JSON.stringify(flags));
  } catch {
    // stockage indisponible (navigation privée)
  }
}

/** Lecture distante ; conserve le cache local si Supabase n'est pas disponible. */
export async function fetchFlags(): Promise<GlobalFeatureFlags> {
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("global_feature_flags")
      .single();
    if (error) return readCachedFlags();
    const flags = data?.global_feature_flags as GlobalFeatureFlags | null | undefined;
    if (!flags || typeof flags !== "object" || Array.isArray(flags)) return readCachedFlags();
    writeCachedFlags(flags);
    return flags;
  } catch {
    return readCachedFlags();
  }
}

/** Écriture admin : cache immédiat + persistance Supabase. */
export async function saveFeatureFlag(
  key: string,
  status: FeatureStatus,
  currentFlags?: GlobalFeatureFlags | null,
  meta?: Partial<Pick<FeatureFlag, "description" | "updatedAt" | "updatedBy">>,
): Promise<{ error?: string }> {
  const next = withFeatureStatus(currentFlags, key, status, meta);
  writeCachedFlags(next);
  try {
    const { error } = await supabase
      .from("site_settings")
      .update({ global_feature_flags: next as never })
      .eq("id", 1);
    return error ? { error: error.message } : {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Enregistrement impossible" };
  }
}

/**
 * Visibilité d'une fonctionnalité : un statut serveur bloqué/maintenance la
 * masque partout ; un module secondaire doit en plus être couvert par le plan.
 * Les clés inconnues restent visibles (aucun changement de comportement).
 */
export function isFeatureVisible(
  key: string | undefined,
  plan: PlanId,
  flags?: GlobalFeatureFlags | null,
): boolean {
  if (!key) return true;
  const status = getFeatureStatus(flags, key);
  if (status === "blocked" || status === "maintenance") return false;
  const module = SECONDARY_MODULES.find((m) => m.key === key);
  if (!module) return true;
  return (PLAN_LEVEL[plan] ?? 0) >= PLAN_LEVEL[module.minPlan];
}
