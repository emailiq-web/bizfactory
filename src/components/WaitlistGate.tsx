/**
 * Page bloquante « liste d'attente ».
 *
 * - Affiche l'expérience WaitlistExperience tant que la configuration est active.
 * - Le bouton « Accès bêta admin » ouvre une connexion réservée aux
 *   administrateurs, suivie de la vérification 2FA (AdminVerifyModal).
 * - Le contournement est purement UX : il ne confère aucun droit. Les vraies
 *   vérifications restent côté serveur (rôle `admin` + RLS + code 2FA).
 */
"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock, LogIn, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { AdminVerifyModal } from "./AdminVerifyModal";
import { WaitlistExperience } from "./ui/waitlist-landing-page-with-countdown-timer";
import { WAITLIST_BETA_SESSION_KEY, subscribeToWaitlist } from "../lib/waitlist";
import { enterEarlyAccessFocus } from "../lib/earlyAccess";
import type { WaitlistConfig } from "../lib/types";

interface WaitlistGateProps {
  config: WaitlistConfig;
}

function allowBetaForThisSession() {
  try {
    sessionStorage.setItem(WAITLIST_BETA_SESSION_KEY, "1");
  } catch {
    // stockage indisponible : la vérification 2FA reste la source de vérité
  }
}

export default function WaitlistGate({ config }: WaitlistGateProps) {
  const { user, supabase, signIn, signOut } = useAuth();
  const isAdmin = user?.role === "admin";

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showVerify, setShowVerify] = useState(false);

  const handleAdminBeta = () => {
    if (isAdmin) {
      allowBetaForThisSession();
      window.location.assign("/dashboard");
      return;
    }
    setShowAdminLogin(true);
    setError("");
  };

  const handleAdminLogin = async () => {
    if (!adminEmail || !adminPassword || loading) return;
    setLoading(true);
    setError("");
    try {
      await signIn(adminEmail, adminPassword);

      // `user` du contexte est mis à jour de façon asynchrone par le listener
      // d'authentification : on interroge le profil pour éviter un faux rejet.
      const { data: authData } = await supabase.auth.getUser();
      const authUser = authData.user;
      if (!authUser) throw new Error("SESSION_INTROUVABLE");

      const { data: profileData } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authUser.id)
        .single();
      const profile = profileData as { role: string } | null;

      if (profile?.role !== "admin") {
        await signOut();
        setError("Seuls les administrateurs peuvent utiliser l'accès bêta.");
        return;
      }

      setShowAdminLogin(false);
      setShowVerify(true);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      setError(
        message === "SESSION_INTROUVABLE"
          ? "Session introuvable. Réessayez."
          : "Adresse e-mail ou mot de passe incorrect.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerified = () => {
    allowBetaForThisSession();
    window.location.assign("/dashboard");
  };

  const handleVerifyCancel = () => {
    setShowVerify(false);
    void signOut();
    setError("Vérification annulée.");
  };

  const handleSubscribe = async (email: string) => {
    // Persistance serveur puis e-mail de confirmation. Toute erreur est
    // propagée pour que l'UI n'affiche pas une confirmation mensongère.
    await subscribeToWaitlist(email);
  };

  const handleEarlyAccess = () => {
    // Parcours dédié : 35 € une fois, puis -60 % sur les abonnements mensuels.
    // On verrouille la navigation avant de quitter la liste d'attente.
    enterEarlyAccessFocus();
    window.location.assign("/acces-anticipe");
  };

  return (
    <>
      <WaitlistExperience
        title={config.title}
        description={config.description}
        targetDate={config.targetDate}
        betaLabel={config.betaLabel}
        onAdminBeta={handleAdminBeta}
        onEarlyAccess={handleEarlyAccess}
        onSubscribe={handleSubscribe}
      />

      {showAdminLogin && (
        <div className="bf-wl-login" role="dialog" aria-modal="true" aria-labelledby="bf-wl-login-title">
          <div className="bf-wl-login__card">
            <div className="bf-wl-login__icon">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 id="bf-wl-login-title">Accès bêta administrateur</h2>
            <p className="bf-wl-login__intro">
              Réservé aux comptes administrateurs. Un code de vérification est demandé ensuite.
            </p>

            <div className="bf-wl-login__field">
              <label htmlFor="bf-wl-admin-email">E-mail administrateur</label>
              <input
                id="bf-wl-admin-email"
                type="email"
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
                placeholder="admin@example.com"
                autoComplete="username"
              />
            </div>

            <div className="bf-wl-login__field">
              <label htmlFor="bf-wl-admin-password">Mot de passe</label>
              <div className="bf-wl-login__password">
                <input
                  id="bf-wl-admin-password"
                  type={showPassword ? "text" : "password"}
                  value={adminPassword}
                  onChange={(event) => setAdminPassword(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void handleAdminLogin();
                  }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && <p className="bf-wl-login__error" role="alert">{error}</p>}

            <button
              type="button"
              className="bf-wl-login__submit"
              onClick={() => void handleAdminLogin()}
              disabled={loading || !adminEmail || !adminPassword}
            >
              {loading ? (
                "Connexion..."
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Continuer
                </>
              )}
            </button>

            <button
              type="button"
              className="bf-wl-login__cancel"
              onClick={() => {
                setShowAdminLogin(false);
                setError("");
              }}
            >
              Annuler
            </button>

            <p className="bf-wl-login__hint">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Vérification en deux étapes requise
            </p>
          </div>
        </div>
      )}

      <AdminVerifyModal
        open={showVerify}
        email={adminEmail}
        onVerified={handleVerified}
        onCancel={handleVerifyCancel}
      />
    </>
  );
}
