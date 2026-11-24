/**
 * Envoi Resend centralisé pour les Edge Functions.
 *
 * Le contenu est toujours issu d'un template figé côté serveur. Cette couche
 * n'accepte aucun destinataire arbitraire : elle reçoit le message déjà résolu
 * par `selectEmailTemplate`. Elle ajoute une clé d'idempotence quand l'appelant
 * fournit une référence déterministe (paiement, inscription).
 */
import { HttpError } from "./security.ts";

export interface ResolvedEmail {
  to: string;
  subject: string;
  html: string;
}

export interface SendConfiguredEmailResult {
  mock: boolean;
}

/**
 * Envoie un email résolu côté serveur. Sans `RESEND_API_KEY`, on journalise
 * uniquement l'opération : jamais le destinataire ni la clé d'idempotence.
 */
export async function sendConfiguredEmail(
  operation: string,
  message: ResolvedEmail,
  idempotencyKey?: string,
): Promise<SendConfiguredEmailResult> {
  const apiKey = (Deno.env.get("RESEND_API_KEY") || "").trim();
  const from = (Deno.env.get("FROM_EMAIL") || "BizFactory <contact@bizfactory.fr>").trim();

  if (!apiKey) {
    console.log(`[${operation}] mock send (email non envoye)`);
    return { mock: true };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers,
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
    }),
  });

  if (!response.ok) {
    console.error(`[${operation}] Resend error`, response.status);
    throw new HttpError(502, "email_unavailable", "Envoi indisponible");
  }

  return { mock: false };
}
