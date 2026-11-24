/**
 * Templates d'email canoniques, rendus exclusivement côté serveur.
 *
 * Le navigateur ne choisit qu'une `operation` dans la liste blanche client :
 * il ne fournit NI destinataire, NI objet, NI HTML. Le destinataire est soit
 * l'email vérifié du porteur du jeton (Supabase Auth), soit une adresse admin
 * configurée par l'opérateur (ADMIN_NOTIFICATION_EMAIL), soit une adresse lue
 * dans une source serveur vérifiée (commande Stripe confirmée).
 *
 * Les opérations internes (reçu de paiement) ne sont PAS acceptées par les
 * fonctions `send-email*` : elles sont appelées uniquement depuis un webhook
 * Stripe signé et vérifié.
 */
import { HttpError } from "./security.ts";

/** Opérations qu'un client authentifié peut demander, sans aucun champ libre. */
export const EMAIL_OPERATIONS = [
  "license_activated",
  "license_expiring",
  "admin_license_alert",
  "sign_in_notice",
  "sign_up_welcome",
  "email_confirmed",
] as const;

/** Opérations réservées au serveur : jamais exposées au navigateur. */
export const INTERNAL_EMAIL_OPERATIONS = [
  "payment_receipt",
] as const;

export type ClientEmailOperation = (typeof EMAIL_OPERATIONS)[number];
export type InternalEmailOperation = (typeof INTERNAL_EMAIL_OPERATIONS)[number];
export type EmailOperation = ClientEmailOperation | InternalEmailOperation;

const CLIENT_OPERATIONS = new Set<string>(EMAIL_OPERATIONS);
const INTERNAL_OPERATIONS = new Set<string>(INTERNAL_EMAIL_OPERATIONS);

/** Détails validés, fournis uniquement par une source serveur vérifiée. */
export interface EmailDetails {
  reference?: string;
  amountLabel?: string;
  productLabel?: string;
}

type EmailTemplate = {
  subject: string;
  recipient: "self" | "admin" | "verified";
  render: (email: string, userId: string, details?: EmailDetails) => string;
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

function validatedDetail(value: string | undefined, label: string, pattern: RegExp, max: number): string {
  if (!value || value.length > max || !pattern.test(value)) {
    throw new HttpError(400, "invalid_email_context", `Détail ${label} invalide`);
  }
  return escapeHtml(value);
}

/** Contenu figé : aucune interpolation de texte venant du client. */
const TEMPLATES: Record<EmailOperation, EmailTemplate> = {
  license_activated: {
    subject: "BizFactory — licence activée",
    recipient: "self",
    render: (email) => layout("Votre licence est active", [
      `Bonjour ${escapeHtml(email)},`,
      "Votre licence BizFactory est activée. Vous pouvez accéder à votre tableau de bord et créer votre boutique.",
      "Si vous n'êtes pas à l'origine de cette activation, contactez le support.",
    ]),
  },
  license_expiring: {
    subject: "BizFactory — licence arrivant à échéance",
    recipient: "self",
    render: (email) => layout("Votre licence expire bientôt", [
      `Bonjour ${escapeHtml(email)},`,
      "Votre licence BizFactory arrive à échéance. Renouvelez-la pour conserver l'accès à toutes les fonctionnalités.",
      "Aucune action n'est nécessaire si votre renouvellement est déjà en cours.",
    ]),
  },
  admin_license_alert: {
    subject: "BizFactory — alerte licence",
    recipient: "admin",
    render: (email, userId) => layout("Alerte licence à traiter", [
      "Une licence nécessite l'attention de l'équipe BizFactory.",
      `Compte concerné : ${escapeHtml(email)} (${escapeHtml(userId)}).`,
      "Connectez-vous au tableau de bord admin pour examiner le dossier.",
    ]),
  },
  sign_in_notice: {
    subject: "BizFactory — nouvelle connexion",
    recipient: "self",
    render: (email) => layout("Une connexion à votre compte a eu lieu", [
      `Bonjour ${escapeHtml(email)},`,
      "Votre compte BizFactory vient d'être utilisé pour une connexion.",
      "Si vous n'êtes pas à l'origine de cette connexion, changez votre mot de passe et contactez le support.",
    ]),
  },
  sign_up_welcome: {
    subject: "Bienvenue sur BizFactory",
    recipient: "self",
    render: (email) => layout("Bienvenue sur BizFactory", [
      `Bonjour ${escapeHtml(email)},`,
      "Votre compte BizFactory est prêt. Vous pouvez créer une boutique prête à vendre en 5 minutes.",
      "Vous souhaitez commencer maintenant ? L'accès anticipé est de 35 € une fois, puis vous bénéficiez de -60 % sur les abonnements mensuels suivants : <a href=\"https://bizfactory.fr/acces-anticipe\" style=\"color:#a5b4fc;\">https://bizfactory.fr/acces-anticipe</a>",
    ]),
  },
  email_confirmed: {
    subject: "BizFactory — adresse e-mail confirmée",
    recipient: "self",
    render: (email) => layout("Votre adresse e-mail est confirmée", [
      `Bonjour ${escapeHtml(email)},`,
      "Votre adresse e-mail BizFactory est confirmée. Votre compte est prêt à être utilisé.",
      "Si vous n'êtes pas à l'origine de cette confirmation, contactez le support.",
    ]),
  },
  payment_receipt: {
    subject: "BizFactory — confirmation de paiement",
    recipient: "verified",
    render: (email, _userId, details) => {
      const reference = validatedDetail(details?.reference, "référence", /^[A-Za-z0-9_-]{1,96}$/, 96);
      const amount = validatedDetail(
        details?.amountLabel,
        "montant",
        /^\d{1,7}(?:[.,]\d{1,2})?\s?(?:€|EUR|USD|JPY)$/,
        32,
      );
      const product = details?.productLabel
        ? validatedDetail(details.productLabel, "produit", /^[\p{L}\p{N} .'’_-]{1,80}$/u, 80)
        : null;
      return layout("Votre paiement est confirmé", [
        `Bonjour ${escapeHtml(email)},`,
        "Votre paiement BizFactory a été confirmé.",
        product ? `Produit : ${product}.` : "Votre achat est activé sur votre compte.",
        `Montant : ${amount}.`,
        `Référence : ${reference}.`,
        "Retrouvez vos informations dans votre tableau de bord.",
      ]);
    },
  },
};

export interface EmailContext {
  /** Email vérifié : JWT Supabase ou source serveur autorisée. */
  email: string | null;
  userId?: string;
  /** Rôle lu depuis profiles avec le jeton vérifié. */
  isAdmin?: boolean;
  /**
   * Preuve Supabase Auth (`email_confirmed_at`). Une simple visite sur une
   * route `verify-email` ou une assertion du navigateur ne suffit jamais.
   */
  emailConfirmed?: boolean;
  /** Destinataire issu d'une table ou d'un événement vérifié, jamais du client. */
  recipientEmail?: string | null;
  /** Détails de reçu validés et fournis uniquement par le serveur. */
  details?: EmailDetails;
}

function isEmailLike(value: string): boolean {
  return value.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Résout le destinataire et rend le template. Refuse fermé si l'opération est
 * inconnue, si l'identité vérifiée est absente ou si un client tente de
 * surcharger le destinataire d'une opération interne.
 */
export function selectEmailTemplate(
  operation: string,
  context: EmailContext,
): { to: string; subject: string; html: string } {
  const isKnown = CLIENT_OPERATIONS.has(operation) || INTERNAL_OPERATIONS.has(operation);
  if (!isKnown || !Object.prototype.hasOwnProperty.call(TEMPLATES, operation)) {
    throw new HttpError(400, "validation_error", "Opération email inconnue");
  }
  if (CLIENT_OPERATIONS.has(operation) && context.recipientEmail) {
    throw new HttpError(400, "recipient_override_forbidden", "Destinataire impose par le serveur");
  }
  if (
    (operation === "sign_up_welcome" || operation === "email_confirmed") &&
    context.emailConfirmed !== true
  ) {
    throw new HttpError(403, "email_not_verified", "Adresse e-mail non confirmée par Supabase Auth");
  }

  const identity = context.email || context.recipientEmail;
  if (!identity || !isEmailLike(identity)) {
    throw new HttpError(422, "email_missing", "Email verifie indisponible");
  }

  const template = TEMPLATES[operation as EmailOperation];
  let to = identity;
  if (template.recipient === "admin") {
    if (!context.isAdmin) {
      throw new HttpError(403, "forbidden", "Accès réservé aux administrateurs");
    }
    const adminEmail = (Deno.env.get("ADMIN_NOTIFICATION_EMAIL") || "").trim();
    if (!isEmailLike(adminEmail)) {
      throw new HttpError(503, "server_config", "Destinataire admin non configuré");
    }
    to = adminEmail;
  } else if (template.recipient === "verified") {
    if (!context.recipientEmail || !isEmailLike(context.recipientEmail)) {
      throw new HttpError(422, "recipient_missing", "Destinataire verifie indisponible");
    }
    to = context.recipientEmail;
  }

  return {
    to,
    subject: template.subject,
    html: template.render(identity, context.userId || "", context.details),
  };
}
