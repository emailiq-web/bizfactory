/**
 * Envoi d'e-mail transactionnel du serveur Node.
 *
 * Ce service suit exactement le modèle des Edge Functions durcies :
 * - seules les opérations de `NODE_EMAIL_OPERATIONS` sont acceptées ;
 * - le destinataire vient du JWT vérifié par `requireAuth` (jamais du corps
 *   de la requête) ou de `ADMIN_NOTIFICATION_EMAIL` pour l'alerte admin ;
 * - l'objet et le HTML sont figés côté serveur, avec échappement des seuls
 *   détails validés (référence de licence, libellé produit) ;
 * - aucune API publique n'accepte `to`, `subject`, `html` ou `from` libres ;
 * - la clé d'idempotence est déterministe (opération + utilisateur + jour) ;
 * - les journaux ne contiennent ni adresse, ni clé, ni corps de réponse.
 */
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export const NODE_EMAIL_OPERATIONS = [
  "license_activated",
  "license_expiring",
  "admin_license_alert",
  "sign_in_notice",
  "sign_up_welcome",
  "email_confirmed",
] as const;

export type NodeEmailOperation = (typeof NODE_EMAIL_OPERATIONS)[number];

export interface NodeEmailContext {
  /** Email authentifié, fourni par `requireAuth` depuis le JWT vérifié. */
  email: string | null;
  /** Identifiant du porteur du jeton : obligatoire pour l'idempotence. */
  userId: string;
  isAdmin?: boolean;
  emailConfirmed?: boolean;
  /** Détails serveur validés avant interpolation (jamais de texte client libre). */
  reference?: string;
  productLabel?: string;
}

export class EmailValidationError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "EmailValidationError";
  }
}

interface ResolvedEmail {
  to: string;
  subject: string;
  html: string;
}

type EmailTemplate = {
  subject: string;
  recipient: "self" | "admin";
  render: (context: NodeEmailContext) => string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(title: string, paragraphs: string[]): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;">${p}</p>`).join("");
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">${title}</h2>
    ${body}
    <p style="font-size:12px;color:#888888;">BizFactory — Une boutique prête à vendre en 5 minutes</p>
    <p style="font-size:12px;color:#888888;">Une question ? <a href="mailto:contact@bizfactory.fr" style="color:#a5b4fc;">contact@bizfactory.fr</a></p>
  </div>
</body></html>`;
}

function validatedDetail(
  value: string | undefined,
  label: string,
  pattern: RegExp,
  max: number,
): string | null {
  if (value === undefined) return null;
  if (value.length > max || !pattern.test(value)) {
    throw new EmailValidationError("invalid_email_context", `Détail ${label} invalide`);
  }
  return escapeHtml(value);
}

const TEMPLATES: Record<NodeEmailOperation, EmailTemplate> = {
  license_activated: {
    subject: "BizFactory — licence activée",
    recipient: "self",
    render: (context) => {
      const reference = validatedDetail(context.reference, "référence", /^[A-Za-z0-9_-]{1,96}$/, 96);
      const product = validatedDetail(
        context.productLabel,
        "produit",
        /^[\p{L}\p{N} .'’_-]{1,80}$/u,
        80,
      );
      return layout("Votre licence est active", [
        `Bonjour ${escapeHtml(context.email || "")},`,
        "Votre licence BizFactory est activée. Vous pouvez accéder à votre tableau de bord et créer votre boutique.",
        ...(reference ? [`Référence : ${reference}.`] : []),
        ...(product ? [`Pack : ${product}.`] : []),
        "Si vous n'êtes pas à l'origine de cette activation, contactez le support.",
      ]);
    },
  },
  license_expiring: {
    subject: "BizFactory — licence arrivant à échéance",
    recipient: "self",
    render: (context) => layout("Votre licence expire bientôt", [
      `Bonjour ${escapeHtml(context.email || "")},`,
      "Votre licence BizFactory arrive à échéance. Renouvelez-la pour conserver l'accès à toutes les fonctionnalités.",
      "Aucune action n'est nécessaire si votre renouvellement est déjà en cours.",
    ]),
  },
  admin_license_alert: {
    subject: "BizFactory — alerte licence",
    recipient: "admin",
    render: (context) => layout("Alerte licence à traiter", [
      "Une licence nécessite l'attention de l'équipe BizFactory.",
      `Compte concerné : ${escapeHtml(context.email || "")} (${escapeHtml(context.userId)}).`,
      "Connectez-vous au tableau de bord admin pour examiner le dossier.",
    ]),
  },
  sign_in_notice: {
    subject: "BizFactory — nouvelle connexion",
    recipient: "self",
    render: (context) => layout("Une connexion à votre compte a eu lieu", [
      `Bonjour ${escapeHtml(context.email || "")},`,
      "Votre compte BizFactory vient d'être utilisé pour une connexion.",
      "Si vous n'êtes pas à l'origine de cette connexion, changez votre mot de passe et contactez le support.",
    ]),
  },
  sign_up_welcome: {
    subject: "Bienvenue sur BizFactory",
    recipient: "self",
    render: (context) => layout("Bienvenue sur BizFactory", [
      `Bonjour ${escapeHtml(context.email || "")},`,
      "Votre compte BizFactory est prêt. Vous pouvez créer une boutique prête à vendre en 5 minutes.",
      "Vous souhaitez commencer maintenant ? L'accès anticipé est de 35 € une fois, puis vous bénéficiez de -60 % sur les abonnements mensuels suivants : <a href=\"https://bizfactory.fr/acces-anticipe\" style=\"color:#a5b4fc;\">https://bizfactory.fr/acces-anticipe</a>",
    ]),
  },
  email_confirmed: {
    subject: "BizFactory — adresse e-mail confirmée",
    recipient: "self",
    render: (context) => layout("Votre adresse e-mail est confirmée", [
      `Bonjour ${escapeHtml(context.email || "")},`,
      "Votre adresse e-mail BizFactory est confirmée. Votre compte est prêt à être utilisé.",
      "Si vous n'êtes pas à l'origine de cette confirmation, contactez le support.",
    ]),
  },
};

function isEmailLike(value: string): boolean {
  return value.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function fromAddress(value: string | undefined): string | null {
  if (!value || /[\r\n]/.test(value)) return null;
  const trimmed = value.trim();
  const bracketed = trimmed.match(/<([^<>]+)>/)?.[1]?.trim() || trimmed;
  return isEmailLike(bracketed) ? trimmed : null;
}

function resolveMessage(operation: string, context: NodeEmailContext): ResolvedEmail {
  if (
    !NODE_EMAIL_OPERATIONS.includes(operation as NodeEmailOperation) ||
    !Object.prototype.hasOwnProperty.call(TEMPLATES, operation)
  ) {
    throw new EmailValidationError("invalid_operation", "Opération email inconnue");
  }

  if (!context.userId || typeof context.userId !== "string") {
    throw new EmailValidationError("identity_missing", "Identité utilisateur indisponible");
  }
  if (!context.email || !isEmailLike(context.email)) {
    throw new EmailValidationError("email_missing", "Email authentifié indisponible");
  }
  if (
    (operation === "sign_up_welcome" || operation === "email_confirmed") &&
    context.emailConfirmed !== true
  ) {
    throw new EmailValidationError(
      "email_not_verified",
      "Adresse e-mail non confirmée par Supabase Auth",
    );
  }

  const template = TEMPLATES[operation as NodeEmailOperation];
  let to = context.email;
  if (template.recipient === "admin") {
    if (context.isAdmin !== true) {
      throw new EmailValidationError("forbidden", "Accès réservé aux administrateurs");
    }
    const adminEmail = (env.ADMIN_NOTIFICATION_EMAIL || "").trim();
    if (!isEmailLike(adminEmail)) {
      throw new EmailValidationError("server_config", "Destinataire admin non configuré");
    }
    to = adminEmail;
  }

  return { to, subject: template.subject, html: template.render(context) };
}

export const emailService = {
  /**
   * Envoie une opération figée. Aucun appelant ne peut choisir le destinataire,
   * l'objet, le HTML ou l'expéditeur.
   */
  async send(operation: string, context: NodeEmailContext) {
    const message = resolveMessage(operation, context);
    const from = fromAddress(env.FROM_EMAIL);
    const apiKey = (env.RESEND_API_KEY || "").trim();

    if (!apiKey) {
      logger.warn(`[email:${operation}] envoi simulé (clé Resend absente)`);
      return { id: "mock", mock: true };
    }
    if (!from) {
      throw new EmailValidationError("email_unavailable", "Expéditeur non configuré");
    }

    const idempotencyKey = `bf-node-${operation}-${context.userId}-${new Date().toISOString().slice(0, 10)}`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, html: message.html }),
    });

    if (!response.ok) {
      // Ni le corps de réponse ni le destinataire ne sont journalisés.
      logger.error(`[email:${operation}] Resend error ${response.status}`);
      throw new Error("Envoi indisponible");
    }

    logger.info(`[email:${operation}] envoyé (${response.status})`);
    return response.json();
  },
};
