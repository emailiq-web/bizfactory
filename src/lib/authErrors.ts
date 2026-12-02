/**
 * Traduction des erreurs d'authentification Supabase.
 *
 * Les erreurs brutes (`Invalid login credentials`, `Email not confirmed`,
 * `Email rate limit exceeded`) sont en anglais, parlent du fournisseur et
 * n'indiquent jamais quoi faire. On les remplace par un texte français
 * actionnable, indexé sur le `code` stable renvoyé par Supabase — jamais sur
 * `message`, qui peut changer sans préavis.
 *
 * Portée : uniquement les appels `supabase.auth.*`. Les erreurs métier
 * (`EdgeError`, RPC) portent déjà un message français et ne doivent pas passer
 * par ici, sous peine de le remplacer par un texte générique.
 */

const FALLBACK = "La connexion a échoué. Vérifiez votre connexion réseau puis réessayez.";

const MESSAGES: Record<string, string> = {
  invalid_credentials:
    "Adresse e-mail ou mot de passe incorrect. Vérifiez la saisie, ou réinitialisez votre mot de passe.",
  email_not_confirmed:
    "Votre adresse e-mail n'est pas encore confirmée. Ouvrez le lien reçu par e-mail, ou demandez-en un nouveau ci-dessous.",
  email_exists:
    "Un compte existe déjà avec cette adresse. Connectez-vous, ou réinitialisez votre mot de passe si vous l'avez oublié.",
  user_already_exists:
    "Un compte existe déjà avec cette adresse. Connectez-vous, ou réinitialisez votre mot de passe si vous l'avez oublié.",
  weak_password:
    "Ce mot de passe est trop faible. Utilisez au moins 8 caractères, une majuscule et un chiffre.",
  same_password: "Le nouveau mot de passe doit être différent de l'ancien.",
  over_email_send_rate_limit:
    "Trop d'e-mails envoyés à cette adresse. Patientez quelques minutes avant de réessayer.",
  over_sms_send_rate_limit:
    "Trop de SMS envoyés à ce numéro. Patientez quelques minutes avant de réessayer.",
  over_request_rate_limit:
    "Trop de tentatives en peu de temps. Patientez quelques minutes avant de réessayer.",
  signup_disabled:
    "Les inscriptions sont momentanément fermées. Réessayez plus tard ou contactez le support.",
  email_provider_disabled:
    "La connexion par e-mail est désactivée. Utilisez un autre moyen de connexion.",
  phone_provider_disabled:
    "La connexion par SMS est indisponible pour le moment. Utilisez votre e-mail ou un fournisseur externe.",
  provider_disabled:
    "Ce fournisseur de connexion est désactivé. Utilisez votre adresse e-mail et votre mot de passe.",
  otp_expired: "Le code a expiré. Demandez-en un nouveau.",
  captcha_failed:
    "La vérification captcha a échoué. Validez-la à nouveau, puis réessayez.",
  validation_failed:
    "Les informations saisies ne sont pas valides. Vérifiez l'adresse e-mail et le mot de passe.",
  email_address_invalid: "Cette adresse e-mail n'est pas valide.",
  session_not_found: "Votre session a expiré. Reconnectez-vous.",
  reauthentication_needed:
    "Reconnectez-vous avant de modifier votre mot de passe.",
  flow_state_expired: "Ce lien a expiré. Demandez-en un nouveau.",
  flow_state_not_found: "Ce lien a déjà été utilisé. Demandez-en un nouveau.",
};

type AuthErrorShape = { code?: string; status?: number };

function asAuthError(error: unknown): AuthErrorShape {
  if (!error || typeof error !== "object") return {};
  const candidate = error as { code?: unknown; status?: unknown };
  return {
    code: typeof candidate.code === "string" ? candidate.code : undefined,
    status: typeof candidate.status === "number" ? candidate.status : undefined,
  };
}

/** Code stable de l'erreur Supabase (`invalid_credentials`, …), sinon "". */
export function authErrorCode(error: unknown): string {
  return asAuthError(error).code ?? "";
}

/** Vrai si l'erreur porte l'un des codes donnés. */
export function isAuthErrorCode(error: unknown, ...codes: string[]): boolean {
  const code = authErrorCode(error);
  return code !== "" && codes.includes(code);
}

/**
 * Message français actionnable. `fallback` sert aux contextes qui ont une
 * formulation plus précise que le texte générique (ex. renvoi d'e-mail).
 */
export function authErrorMessage(error: unknown, fallback = FALLBACK): string {
  const { code, status } = asAuthError(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (status === 429) return MESSAGES.over_request_rate_limit;
  if (status === 401 || status === 403) {
    return "La demande a été refusée. Vérifiez vos informations puis réessayez.";
  }
  if (typeof status === "number" && status >= 500) {
    return "Le service d'authentification est momentanément indisponible. Réessayez dans quelques instants.";
  }
  return fallback;
}
