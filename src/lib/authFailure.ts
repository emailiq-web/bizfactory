/**
 * Motifs d'échec renvoyés par Supabase ou par un fournisseur OAuth.
 *
 * Le texte brut `error_description` n'est jamais affiché : il est contrôlé par
 * l'URL et pourrait servir à du hameçonnage. Seuls les codes connus ont un
 * message ; tout le reste retombe sur un texte générique.
 */
export const AUTH_FAILURE_MESSAGES: Record<string, string> = {
  access_denied:
    "La connexion a été refusée. Si vous avez fermé la fenêtre du fournisseur, recommencez la connexion.",
  invalid_request: "La demande de connexion est incomplète ou a expiré. Recommencez la connexion.",
  server_error:
    "Le fournisseur d'identité a rencontré une erreur. Réessayez dans quelques instants.",
  temporarily_unavailable:
    "Le fournisseur d'identité est momentanément indisponible. Réessayez dans quelques instants.",
  otp_expired: "Le lien de connexion a expiré. Demandez un nouveau lien depuis la page de connexion.",
  email_not_confirmed:
    "Votre adresse e-mail n'est pas encore confirmée. Vérifiez votre boîte de réception, puis reconnectez-vous.",
  provider_disabled:
    "Ce fournisseur de connexion est désactivé. Utilisez votre adresse e-mail et votre mot de passe.",
  no_session:
    "Aucune session n'a pu être ouverte. Le lien a peut-être expiré ou a déjà été utilisé.",
};

export type AuthFailure = { code: string; message: string };

/** Lit le motif d'échec dans l'URL (hash OAuth prioritaire, puis query). */
export function readAuthFailure(): AuthFailure | null {
  if (typeof window === "undefined") return null;
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    const code =
      hash.get("error_code") ||
      hash.get("error") ||
      query.get("error_code") ||
      query.get("error") ||
      "";
    if (!code) return null;
    return {
      code,
      message:
        AUTH_FAILURE_MESSAGES[code] ??
        "La connexion a échoué. Recommencez depuis la page de connexion.",
    };
  } catch {
    // URL illisible : on ne bloque pas le parcours.
    return null;
  }
}
