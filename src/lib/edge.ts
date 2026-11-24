import { supabase } from "./supabase";

/** Erreur renvoyée par une Edge Function, sans détail serveur sensible. */
export class EdgeError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "EdgeError";
    this.code = code;
  }
}

/**
 * Appelle une Edge Function avec le JWT de la session courante.
 * `supabase.functions.invoke` ajoute automatiquement Authorization + apikey.
 */
export async function invokeEdge<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });

  if (error) {
    const response = (error as Error & { context?: Response }).context;
    let detail: { error?: { code?: string; message?: string } } | null = null;
    if (response && typeof response.json === "function") {
      try {
        detail = await response.json();
      } catch {
        // réponse non-JSON : onerror conserve le message générique
      }
    }
    throw new EdgeError(
      detail?.error?.code || "edge_error",
      detail?.error?.message || error.message || "Erreur serveur",
    );
  }

  if (data && typeof data === "object" && "error" in data) {
    const err = (data as { error: { code?: string; message?: string } }).error;
    throw new EdgeError(err?.code || "edge_error", err?.message || "Erreur serveur");
  }

  return data as T;
}

/** En développement local, les modules peuvent rester en mode démonstration. */
export function isMockMode(): boolean {
  return import.meta.env.VITE_MOCK_MODE !== "false";
}
