import { EdgeError } from "./edge";

/**
 * Erreurs de confirmation de commande : un 429 ou une panne de service ne doit
 * jamais être présenté comme une boutique absente ou un panier vide.
 * Les statuts sont propagés par `invokeEdge` via `EdgeError.status`.
 */
export function checkoutErrorMessage(error: unknown, fallback: string): string {
  const status = error instanceof EdgeError
    ? error.status
    : typeof (error as { status?: unknown } | null)?.status === "number"
      ? ((error as { status: number }).status)
      : undefined;
  if (status === 429) return "Trop de requêtes. Réessayez dans quelques instants.";
  if (typeof status === "number" && status >= 500) return "Le service est temporairement indisponible. Réessayez.";
  if (error instanceof EdgeError && error.message) return error.message;
  const message = error instanceof Error ? error.message : "";
  if (/rate.?limit|too many|429/i.test(message)) return "Trop de requêtes. Réessayez dans quelques instants.";
  if (/fetch|network|timeout|temporar|unavailable|5\d\d/i.test(message)) return "Le service est temporairement indisponible. Réessayez.";
  return fallback;
}
