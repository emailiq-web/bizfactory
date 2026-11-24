import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { m } from "framer-motion";
import { KeyRound, ArrowLeft, Check } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { consumePostResetRedirect, validatePassword } from "../lib/authConfig";
import { GlassCard } from "../components/GlassCard";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";

/**
 * Page atteinte via le lien envoyé par Supabase (`resetPasswordForEmail`).
 * La session de récupération est détectée par le SDK ; on met à jour le
 * mot de passe avec `updateUser`, jamais avec une API côté serveur de confiance.
 */
export default function ResetPassword() {
  const { supabase, user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [postResetPath] = useState(() => consumePostResetRedirect());
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  // Avec PKCE, le lien de réinitialisation contient ?code=. Le SDK l'échange
  // au chargement, mais on attend l'événement de récupération avant de déclarer
  // le lien invalide : sinon l'écran « lien expiré » s'affiche pendant la
  // restauration de session (cas observé sur les liens type=recovery).
  const [recoveryReady, setRecoveryReady] = useState(() => {
    if (typeof window === "undefined") return true;
    const hasCode = new URLSearchParams(window.location.search).has("code");
    const hasRecoveryHash = window.location.hash.toLowerCase().includes("type=recovery");
    return !hasCode && !hasRecoveryHash;
  });

  useEffect(() => {
    if (recoveryReady) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session?.user) {
        setRecoveryReady(true);
      }
    });
    // Filet de sécurité : ne jamais bloquer l'écran indéfiniment.
    const timeout = window.setTimeout(() => { if (active) setRecoveryReady(true); }, 5000);
    return () => {
      active = false;
      subscription.unsubscribe();
      window.clearTimeout(timeout);
    };
  }, [supabase, recoveryReady]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const invalid = validatePassword(password);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (password !== confirm) {
      setError("Les mots de passe ne correspondent pas");
      return;
    }

    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de mettre à jour le mot de passe");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || !recoveryReady) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-foreground/60">
        Vérification du lien…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <GlassCard className="max-w-md w-full p-8 text-center">
          <h1 className="font-grotesk text-2xl font-bold text-foreground mb-2">Lien invalide ou expiré</h1>
          <p className="text-sm text-foreground/50 mb-6">
            Demandez un nouveau lien de réinitialisation.
          </p>
          <Link to="/forgot-password" className="text-sky-400 hover:text-sky-300">
            Demander un nouveau lien
          </Link>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-20">
      <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <GlassCard className="p-8">
          {done ? (
            <div className="text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center">
                <Check className="w-7 h-7 text-green-400" />
              </div>
              <h1 className="font-grotesk text-2xl font-bold text-foreground mb-4">Mot de passe mis à jour</h1>
              <Button className="w-full" onClick={() => navigate(postResetPath ?? "/dashboard")}>
                {postResetPath ? "Continuer" : "Accéder au dashboard"}
              </Button>
            </div>
          ) : (
            <>
              <div className="text-center mb-8">
                <div className="w-12 h-12 mx-auto mb-4 gradient-primary rounded-xl flex items-center justify-center">
                  <KeyRound className="w-6 h-6 text-foreground" />
                </div>
                <h1 className="font-grotesk text-2xl font-bold text-foreground">Nouveau mot de passe</h1>
                <p className="text-sm text-foreground/50 mt-1">Choisissez un mot de passe sûr.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs text-foreground/50 block mb-1">Nouveau mot de passe</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8 caractères minimum"
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 block mb-1">Confirmer le mot de passe</label>
                  <Input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Répétez le mot de passe"
                    autoComplete="new-password"
                    required
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                    {error}
                  </p>
                )}

                <Button type="submit" className="w-full" size="lg" disabled={saving}>
                  {saving ? "Enregistrement…" : "Enregistrer le mot de passe"}
                </Button>
              </form>

              <div className="mt-6 text-center text-sm text-foreground/60">
                <Link to="/login" className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-1">
                  <ArrowLeft className="w-4 h-4" /> Retour à la connexion
                </Link>
              </div>
            </>
          )}
        </GlassCard>
      </m.div>
    </div>
  );
}
