import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { consumePostAuthRedirect } from "../lib/authConfig";

/**
 * Destination des redirections OAuth (Google / Apple / Microsoft).
 * Le SDK Supabase lit la session depuis l'URL avant le premier rendu ;
 * on attend que le profil soit chargé, puis on reprend la destination
 * enregistrée avant le départ vers le fournisseur (sinon /dashboard).
 */
export default function AuthCallback() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        navigate("/login", { replace: true });
        return;
      }
      navigate(consumePostAuthRedirect() ?? "/dashboard", { replace: true });
    }
  }, [isLoading, user, navigate]);

  return (
    <div className="dark min-h-screen bg-[#090711] flex items-center justify-center text-white/70">
      Connexion en cours…
    </div>
  );
}
