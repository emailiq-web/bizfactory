/**
 * Règles d'accès et de cloisonnement du module Ressel.
 *
 * Source d'autorité : `profiles.role`, chargé par AuthContext depuis Supabase.
 * Le profil n'expose pas de champ `subscription` : l'accès au module est un
 * rôle produit (« admin » ou « ressel »), pas le plan marketing affiché ailleurs.
 * La validité de la licence globale est, elle, vérifiée par LicenseGuard.
 */

export type ResselActor = { id?: string | null; role?: string | null } | null | undefined;

export function canAccessRessel(actor: ResselActor): boolean {
  if (!actor) return false;
  return actor.role === "admin" || actor.role === "ressel";
}

/**
 * Espace de noms du cache par marchand. Sans le user id, deux comptes qui
 * se succèdent dans le même onglet partagent les chiffres du précédent pendant
 * toute la durée du `staleTime` — et les données périmées sont affichées avant
 * même le refetch. Le role n'est pas utilisé ici : un admin et un revendeur
 * sont deux acteurs distincts avec des données distinctes.
 */
export function resselCacheKey(
  userId: string | null | undefined,
  key: readonly (string | number)[],
): string[] {
  const prefix = key[0] == null ? "ressel" : String(key[0]);
  return [prefix, userId || "anonymous", ...key.slice(1).map(String)];
}
