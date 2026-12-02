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
 * Envoie un email résolu côté serveur. Une configuration absente ou une réponse
 * du fournisseur sans identifiant est un échec, jamais une réussite simulée.
 */
export async function sendConfiguredEmail(
  operation: string,
  message: ResolvedEmail,
  idempotencyKey?: string,
): Promise<SendConfiguredEmailResult> {
  const apiKey = (Deno.env.get("RESEND_API_KEY") || "").trim();
  const from = (Deno.env.get("FROM_EMAIL") || "BizFactory <contact@bizfactory.fr>").trim();

  if (!apiKey) {
    console.error(`[${operation}] email provider unavailable`);
    throw new HttpError(503, "email_unavailable", "Envoi indisponible");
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
    signal: AbortSignal.timeout(10_000),
    headers,
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
    }),
  }).catch(() => {
    throw new HttpError(502, "email_unavailable", "Envoi indisponible");
  });

  if (!response.ok) {
    console.error(`[${operation}] Resend error`, response.status);
    throw new HttpError(502, "email_unavailable", "Envoi indisponible");
  }

  const acknowledgement = await response.json().catch(() => null);
  if (typeof acknowledgement?.id !== "string" || !acknowledgement.id.trim()) {
    console.error(`[${operation}] invalid email provider acknowledgement`);
    throw new HttpError(502, "email_unavailable", "Envoi indisponible");
  }

  return { mock: false };
}
