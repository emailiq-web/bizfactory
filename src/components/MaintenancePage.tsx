import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { Wrench, Lock, Eye, EyeOff, LogIn, Zap, LayoutDashboard } from "lucide-react";
import { Button } from "./ui/button";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { AdminVerifyModal } from "./AdminVerifyModal";
import type { SiteSettings } from "../lib/types";

export function MaintenancePage() {
  const [settings, setSettings] = useState<SiteSettings>({} as SiteSettings);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showVerify, setShowVerify] = useState(false);

  const { user, signIn, signOut } = useAuth();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    const fetchSettings = async () => {
      const { data } = await supabase.from("site_settings").select("*").single();
      if (data) setSettings(data as SiteSettings);
    };
    fetchSettings();
    const interval = setInterval(fetchSettings, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (settings?.maintenance_mode === false) {
      window.location.reload();
    }
  }, [settings]);

  const handleAdminLogin = async () => {
    if (!adminEmail || !adminPassword) return;
    setLoading(true);
    setError("");
    try {
      await signIn(adminEmail, adminPassword);
      if (user?.role !== "admin") {
        await signOut();
        setError("Seuls les administrateurs peuvent accéder pendant la maintenance.");
        return;
      }
      setShowVerify(true);
    } catch (e) {
      setError(typeof e === "string" ? e : "Identifiants incorrects");
    } finally {
      setLoading(false);
    }
  };

  const handleMaintenanceVerified = () => {
    window.location.href = "/dashboard";
  };

  const handleMaintenanceVerifyCancel = () => {
    setShowVerify(false);
    signOut();
    setError("Vérification annulée.");
  };

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <div className="fixed inset-0 bg-gradient-to-br from-sky-500/5 via-transparent to-blue-500/5 pointer-events-none" />

      <nav className="relative z-10 flex items-center justify-between px-6 h-16 border-b border-foreground/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 gradient-primary rounded-lg flex items-center justify-center">
            <Zap className="w-4 h-4 text-foreground" />
          </div>
          <span className="font-grotesk font-bold text-lg text-foreground">
            {settings.site_name || "BizFactory"}
          </span>
        </div>
        {isAdmin ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.href = "/dashboard"}
            className="gap-2"
          >
            <LayoutDashboard className="w-4 h-4" />
            Accéder au dashboard
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdminLogin(true)}
            className="gap-2"
          >
            <Lock className="w-4 h-4" />
            Connexion Admin
          </Button>
        )}
      </nav>

      <div className="flex-1 flex items-center justify-center p-4">
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative max-w-lg w-full"
        >
          <div className="glass rounded-2xl p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
              <Wrench className="w-8 h-8 text-red-400" />
            </div>

            <h1 className="font-grotesk text-2xl font-bold text-foreground mb-3">
              Site en Maintenance
            </h1>

            <p className="text-foreground/60 mb-6">
              {settings.maintenance_message || "Site en maintenance. Revenez bientôt !"}
            </p>

            {settings.maintenance_end && (
              <p className="text-sm text-foreground/60 mb-6">
                Fin estimée : {new Date(settings.maintenance_end).toLocaleString("fr-FR")}
              </p>
            )}

            {showAdminLogin && (
              <div className="border-t border-foreground/10 pt-6 mt-6">
                <div className="space-y-3 text-left max-w-xs mx-auto">
                  <div>
                    <label className="text-xs text-foreground/50 block mb-1">Email admin</label>
                    <input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@example.com"
                      className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-sky-500/50"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-foreground/50 block mb-1">Mot de passe</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAdminLogin()}
                        placeholder="••••••••"
                        className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 pr-10 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-sky-500/50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/50 hover:text-foreground/50"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2">{error}</p>
                  )}

                  <Button
                    className="w-full gap-2"
                    size="sm"
                    onClick={handleAdminLogin}
                    disabled={loading || !adminEmail || !adminPassword}
                  >
                    {loading ? "Connexion..." : <><LogIn className="w-4 h-4" /> Accéder au dashboard</>}
                  </Button>

                  <button
                    onClick={() => { setShowAdminLogin(false); setError(""); }}
                    className="text-xs text-foreground/50 hover:text-foreground/50 mx-auto block"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-foreground/20 mt-4">
            &copy; {new Date().getFullYear()} BizFactory. Tous droits réservés.
          </p>
        </m.div>
      </div>

      <AdminVerifyModal
        open={showVerify}
        email={adminEmail}
        onVerified={handleMaintenanceVerified}
        onCancel={handleMaintenanceVerifyCancel}
      />
    </div>
  );
}
