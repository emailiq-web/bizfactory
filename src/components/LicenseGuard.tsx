import { Navigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

export function LicenseGuard({ children }: { children: React.ReactNode }) {
  const { user, supabase, isLoading } = useAuth();
  const location = useLocation();
  const next = encodeURIComponent(location.pathname + location.search + location.hash);
  const [licenseExpired, setLicenseExpired] = useState(false);
  const licenseKey = user?.license_key;

  useEffect(() => {
    // Le profil ne porte pas de date d'expiration : la source de vérité est
    // license_keys. Une clé déclarée active mais introuvable, illisible ou
    // expirée est traitée comme invalide (fail-closed) : la RLS autorise la
    // lecture de sa propre clé, donc l'absence de ligne n'est pas un cas normal.
    if (!licenseKey) {
      setLicenseExpired(false);
      return;
    }
    let active = true;
    const check = async () => {
      const { data, error } = await supabase
        .from("license_keys")
        .select("status,expires_at")
        .eq("key", licenseKey)
        .maybeSingle();
      if (!active) return;
      setLicenseExpired(
        !!error ||
        !data ||
        data.status === "expired" ||
        data.status === "revoked" ||
        (!!data.expires_at && new Date(data.expires_at).getTime() <= Date.now())
      );
    };
    void check();
    return () => { active = false; };
  }, [licenseKey, supabase]);

  if (isLoading) return <div className="min-h-screen bg-black flex items-center justify-center"><div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" /></div>;

  if (!user) {
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  // `user_metadata` est modifiable par l'utilisateur via updateUser : il ne
  // peut pas servir d'autorité. `user.role` est chargé depuis profiles dans
  // AuthContext et durci côté serveur (migration 08).
  if (user.role === "admin") return <>{children}</>;

  if (licenseExpired || !user.license_active) return <Navigate to="/license-activation" replace />;

  return <>{children}</>;
}
