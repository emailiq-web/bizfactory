import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { consumePostAuthRedirect } from "../lib/authConfig";
import { AUTH_FAILURE_MESSAGES, readAuthFailure, type AuthFailure } from "../lib/authFailure";
import "./Login.css";
import "./AuthCallback.css";

/**
 * Destination des redirections OAuth (Google / Apple / Microsoft).
 * Le SDK Supabase lit la session depuis l'URL avant le premier rendu ;
 * on attend que le profil soit chargé, puis on reprend la destination
 * enregistrée avant le départ vers le fournisseur (sinon /dashboard).
 *
 * En cas d'échec, le motif est affiché au lieu de renvoyer l'utilisateur
 * en silence vers /login : sans cela, un refus ou un lien expiré était
 * indiscernable d'une simple déconnexion.
 */
export default function AuthCallback() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  // Lu une seule fois, avant que le SDK ne nettoie l'URL.
  const [urlFailure] = useState<AuthFailure | null>(readAuthFailure);

  useEffect(() => {
    if (!isLoading && user) {
      navigate(consumePostAuthRedirect() ?? "/dashboard", { replace: true });
    }
  }, [isLoading, user, navigate]);

  // Aucune session : le motif de l'URL est conservé, sinon on explique
  // explicitement que le lien n'a pas ouvert de session.
  const failed = !isLoading && !user;
  const failure: AuthFailure | null = failed
    ? urlFailure ?? { code: "no_session", message: AUTH_FAILURE_MESSAGES.no_session }
    : null;

  return (
    <div className="bf-lg bf-cb">
      <main className="bf-cb__stage" aria-busy={!failed} aria-live="polite">
        <div className="bf-cb__card">
          <span className="bf-cb__brand">
            <span className="bf-cb__mark" aria-hidden="true">BF</span>
            BizFactory
          </span>

          {failed && failure ? (
            <>
              <span className="bf-cb__alert" aria-hidden="true">
                <AlertTriangle className="h-5 w-5" />
              </span>

              <h1 className="bf-cb__title">Connexion interrompue</h1>
              <p className="bf-cb__text" role="alert">{failure.message}</p>

              <p className="bf-cb__hint">
                Code : <code className="bf-cb__code">{failure.code}</code>
                <br />
                <Link className="bf-cb__link" to="/login">Revenir à la connexion</Link>
              </p>
            </>
          ) : (
            <>
              <span className="bf-cb__spinner" aria-hidden="true" />

              <h1 className="bf-cb__title">Connexion en cours…</h1>
              <p className="bf-cb__text">
                Nous vérifions votre session auprès du fournisseur, puis nous vous redirigeons vers
                votre espace.
              </p>

              <p className="bf-cb__hint">
                Cela prend quelques secondes. <Link className="bf-cb__link" to="/login">Revenir à la connexion</Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
