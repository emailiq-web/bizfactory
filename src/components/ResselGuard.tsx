import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { canAccessRessel } from "../lib/resselAccess";
import { useResselMaintenance } from "../lib/resselMaintenance";
import { ResselLoadError } from "./ressel/ResselLoadError";

export function ResselGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const maintenance = useResselMaintenance(user?.role === "ressel" ? user.id : null);

  // Attendre la restauration de la session Supabase avant de décider : sinon un
  // utilisateur autorisé est renvoyé vers /login au rechargement de la page.
  if (isLoading || maintenance.isLoading) {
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
  if (user.role === "ressel" && (maintenance.isError || maintenance.data)) {
    return (
      <main className="min-h-screen grid place-items-center p-6 bg-background text-foreground">
        {maintenance.isError ? (
          <ResselLoadError message="Impossible de vérifier l’état de Ressel." retry={() => void maintenance.refetch()} retrying={maintenance.isFetching} />
        ) : <p role="status">Ressel est en maintenance. Réessayez dans quelques instants.</p>}
      </main>
    );
  }
  return <>{children}</>;
}
