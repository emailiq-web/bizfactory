import { supabaseAdmin } from "../config/database.js";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "../utils/errors.js";

/**
 * Contexte d'identité posé par `requireAuth` (middleware/auth.ts).
 * `userId` et `userRole` proviennent exclusivement du token vérifié puis de la
 * table `profiles` — jamais de `user_metadata` contrôlable par le client.
 */
export interface ActorContext {
  userId?: string;
  userRole?: string;
}

interface OwnershipOptions {
  /**
   * Autorise un admin à passer outre. Activé uniquement sur les routes où le
   * contournement est explicite et documenté (jamais par défaut).
   */
  allowAdmin?: boolean;
}

function isAdminBypass(actor: ActorContext, options: OwnershipOptions): boolean {
  return Boolean(options.allowAdmin && actor.userRole === "admin");
}

/**
 * Vérifie qu'une boutique appartient à l'acteur authentifié.
 *
 * `supabaseAdmin` utilise la clé service_role et contourne RLS : ce contrôle
 * DOIT être explicite avant toute lecture ou écriture. En l'absence d'acteur,
 * on refuse (fail-closed) plutôt que de laisser passer une requête anonyme.
 */
export async function assertStoreOwnership(
  actor: ActorContext,
  storeId: string,
  options: OwnershipOptions = {}
): Promise<void> {
  if (isAdminBypass(actor, options)) return;
  if (!actor.userId) throw new UnauthorizedError("Authentification requise");

  const { data, error } = await supabaseAdmin
    .from("stores")
    .select("user_id")
    .eq("id", storeId)
    .single();
  if (error || !data) throw new NotFoundError("Store", storeId);
  if ((data as any).user_id !== actor.userId) {
    throw new ForbiddenError("Boutique non autorisée");
  }
}

/** Liste des ids de boutiques possédées par l'utilisateur (filtre de liste). */
export async function ownedStoreIds(userId: string): Promise<string[]> {
  const { data } = await supabaseAdmin
    .from("stores")
    .select("id")
    .eq("user_id", userId);
  return ((data as any[]) || []).map((row) => row.id as string);
}

async function storeIdOf(table: "orders" | "products", id: string): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from(table)
    .select("store_id")
    .eq("id", id)
    .single();
  const storeId = (data as any)?.store_id as string | undefined;
  if (error || !storeId) throw new NotFoundError(table === "orders" ? "Order" : "Product", id);
  return storeId;
}

/** Vérifie la propriété d'une commande via la boutique à laquelle elle appartient. */
export async function assertOrderOwnership(
  actor: ActorContext,
  orderId: string,
  options: OwnershipOptions = {}
): Promise<void> {
  const storeId = await storeIdOf("orders", orderId);
  await assertStoreOwnership(actor, storeId, options);
}

/** Vérifie la propriété d'un produit via la boutique à laquelle il appartient. */
export async function assertProductOwnership(
  actor: ActorContext,
  productId: string,
  options: OwnershipOptions = {}
): Promise<void> {
  const storeId = await storeIdOf("products", productId);
  await assertStoreOwnership(actor, storeId, options);
}

/** Vérifie qu'un ticket appartient à l'acteur authentifié. */
export async function assertTicketOwnership(
  actor: ActorContext,
  ticketId: string,
  options: OwnershipOptions = {}
): Promise<void> {
  if (isAdminBypass(actor, options)) return;
  if (!actor.userId) throw new UnauthorizedError("Authentification requise");

  const { data, error } = await supabaseAdmin
    .from("tickets")
    .select("user_id")
    .eq("id", ticketId)
    .single();
  if (error || !data) throw new NotFoundError("Ticket", ticketId);
  if ((data as any).user_id !== actor.userId) {
    throw new ForbiddenError("Ticket non autorisé");
  }
}
