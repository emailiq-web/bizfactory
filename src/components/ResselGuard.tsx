import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { canAccessRessel } from "../lib/resselAccess";

export function ResselGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  // Attendre la restauration de la session Supabase avant de décider : sinon un
  // utilisateur autorisé est renvoyé vers /login au rechargement de la page.
  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  // Source d'autorité unique : profiles.role (admin ou ressel). Le plan
  // d'abonnement et la licence globale sont gérés ailleurs (LicenseGuard).
  if (!canAccessRessel(user)) {
    return <Navigate to="/packs" replace />;
  }
  return <>{children}</>;
}
