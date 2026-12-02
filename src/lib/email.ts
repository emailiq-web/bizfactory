import { invokeEdge } from "./edge";

/**
 * Envoi d'e-mail transactionnel depuis le navigateur.
 *
 * Le client ne transmet qu'une opération de la liste blanche serveur : aucun
 * destinataire, objet ou HTML n'est accepté. L'Edge Function authentifiée
 * `send-email-secure` résout le destinataire depuis le JWT vérifié.
 *
 * `sign_up_welcome` et `sign_in_notice` restent disponibles côté serveur mais
 * ne figurent pas ici : sans session, aucun appel authentifié n'est possible
 * (et une bienvenue envoyée après confirmation ferait doublon avec
 * `email_confirmed`).
 */
export type ClientEmailOperation =
  | "license_activated"
  | "license_expiring"
  | "admin_license_alert"
  | "email_confirmed";

export interface SendEmailResult {
  success: boolean;
  error?: string;
}

export async function sendTransactionalEmail(
  operation: ClientEmailOperation,
): Promise<SendEmailResult> {
  try {
    const result = await invokeEdge<{ success: boolean; mock?: boolean }>("send-email-secure", { operation });
    if (result?.success !== true || result.mock === true) {
      throw new Error("Envoi indisponible");
    }
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Envoi indisponible",
    };
  }
}

/**
 * Déclenchement fire-and-forget : l'e-mail ne bloque jamais le parcours
 * utilisateur et aucune erreur n'est exposée à l'interface. Le destinataire
 * continue d'être résolu côté serveur depuis le JWT vérifié.
 */
export function requestTransactionalEmail(operation: ClientEmailOperation): void {
  void sendTransactionalEmail(operation);
}
