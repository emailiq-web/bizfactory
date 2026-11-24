import { useRef, useState } from "react";
import { m } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { Key, CheckCircle2, AlertCircle, Loader2, Shield, User } from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { TurnstileGate, type TurnstileGateHandle } from "../components/TurnstileGate";
import { isCaptchaEnabled, validatePassword } from "../lib/authConfig";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { activateLicenseKey } from "../lib/licenses";
import { requestTransactionalEmail } from "../lib/email";
import { useAuth } from "../context/AuthContext";

export default function LicenseActivation() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signUp, isLoading } = useAuth();
  const query = new URLSearchParams(location.search);
  const [key, setKey] = useState(() => (query.get("key") || "").toUpperCase());
  const [email, setEmail] = useState(() => query.get("email") || "");
  const [password, setPassword] = useState("");
  const [name, setName] = useState(() => query.get("name") || "");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string>();
  const captchaRef = useRef<TurnstileGateHandle>(null);
  const [mode, setMode] = useState<"activate" | "signup">(user ? "activate" : "activate");
  const [activating, setActivating] = useState(false);

  // Si on vient du checkout ou du modal d'accès avec une clé en query param
  const keyFromUrl = query.get("key") || "";

  /** Le front ne fait qu'envoyer la clé : l'activation est atomique côté serveur. */
  const activateKey = async (rawKey: string) => {
    setActivating(true);
    try {
      await activateLicenseKey(rawKey);
    } finally {
      setActivating(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) { setError("Entrez votre clé de licence"); return; }
    if (!user) { setMode("signup"); setError("Créez votre compte pour activer votre licence"); return; }
    setError("");
    try {
      await activateKey(key.trim().toUpperCase());
      // Utilisateur authentifié et licence active : l'Edge Function résout le
      // destinataire depuis le JWT, sans aucun champ libre venant du formulaire.
      requestTransactionalEmail("license_activated");
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "Erreur lors de l'activation");
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !name) { setError("Remplissez tous les champs"); return; }
    const invalid = validatePassword(password);
    if (invalid) { setError(invalid); return; }
    if (isCaptchaEnabled() && !captchaToken) {
      setError("Veuillez valider la vérification captcha");
      return;
    }
    setError("");
    try {
      await signUp(email, password, name, captchaToken);
      if (key.trim()) {
        await activateKey(key.trim().toUpperCase());
        requestTransactionalEmail("license_activated");
      }
      setSuccess(true);
    } catch (err: any) {
      // Le token envoyé à signUp est consommé même si l'activation échoue ensuite.
      captchaRef.current?.reset();
      setError(err?.message || "Création de compte échouée");
    }
  };

  if (isLoading) {
    return (
      <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="dark min-h-screen flex items-center justify-center p-4 bg-[#090711]">
        <div className="w-8 h-8 border-2 border-[#c084fc] border-t-transparent rounded-full animate-spin" />
      </m.div>
    );
  }

  if (success) {
    return (
      <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="dark min-h-screen flex items-center justify-center p-4 bg-[#090711]">
        <GlassCard className="p-8 text-center max-w-md">
          <div className="w-16 h-16 mx-auto mb-4 gradient-primary rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-foreground" />
          </div>
          <h2 className="font-grotesk text-2xl font-bold text-foreground mb-2">Licence activée !</h2>
          <p className="text-foreground/60 text-sm mb-6">Votre licence BizFactory est active. Vous pouvez maintenant accéder à toutes les fonctionnalités.</p>
          <div className="flex gap-2 justify-center">
            {/* Rechargement complet : le RPC a mis à jour le profil côté serveur,
                il faut que l'AuthContext le relise avant d'entrer dans le dashboard. */}
            <Button onClick={() => window.location.assign("/dashboard")} className="flex-1">Accéder au dashboard</Button>
            <Button variant="outline" onClick={() => window.location.href = "/"} className="flex-1">Retour à l'accueil</Button>
          </div>
        </GlassCard>
      </m.div>
    );
  }

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="dark min-h-screen flex items-center justify-center p-4 bg-[#090711]">
      <GlassCard className="p-8 max-w-md w-full">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Key className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="font-grotesk text-xl font-bold text-foreground">
              {user ? "Activer votre licence" : "Créez votre compte & activez votre licence"}
            </h2>
            <p className="text-foreground/60 text-xs">
              {user
                ? "Entrez la clé de licence reçue par email pour activer votre compte."
                : "Créez votre compte BizFactory et associez votre clé de licence."}
            </p>
          </div>
        </div>

        {!user && mode === "signup" ? (
          <form onSubmit={handleSignup} className="space-y-3">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Nom complet</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jean Dupont" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jean@exemple.com" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Mot de passe</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            {key.trim() && (
              <div>
                <label className="text-xs text-foreground/50 mb-1 block">Clé de licence (reçue par email)</label>
                <Input value={key} onChange={(e) => setKey(e.target.value.toUpperCase())} placeholder="BF-XXXXXX-XXXXXX" className="font-mono tracking-wider" />
              </div>
            )}
            {isCaptchaEnabled() && <TurnstileGate ref={captchaRef} onToken={setCaptchaToken} onError={setError} />}
            {error && (
              <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 shrink-0" /> {error}
              </div>
            )}
            <Button type="submit" className="w-full gap-2">
              <User className="w-4 h-4" /> Créer mon compte & activer
            </Button>
          </form>
        ) : (
          <form onSubmit={handleActivate} className="space-y-3">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Clé de licence</label>
              <Input
                value={key || keyFromUrl}
                onChange={(e) => setKey(e.target.value.toUpperCase())}
                placeholder="BF-XXXXXX-XXXXXX-XXXXXX"
                className="font-mono tracking-wider"
              />
            </div>

            {!user && (
              <div className="flex items-center gap-2 text-xs text-foreground/60 bg-[#1a1a2e]/50 border border-[#1a1a2e] rounded-lg p-3 mb-3">
                <Shield className="w-3 h-3 shrink-0 text-[#c084fc]" />
                <span>Vous n'êtes pas connecté. La création de compte est requise pour activer la licence.</span>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 shrink-0" /> {error}
              </div>
            )}

            <Button type="submit" disabled={activating || !key.trim() || (!user && mode !== "signup")} className="w-full gap-2">
              {activating ? <><Loader2 className="w-4 h-4 animate-spin" /> Activation...</> : (
                user ? <><Key className="w-4 h-4" /> Activer la licence</> : <><User className="w-4 h-4" /> Créer un compte & activer</>
              )}
            </Button>

            {!user && (
              <Button type="button" variant="outline" onClick={() => setMode("signup")} className="w-full h-auto py-3 text-sm whitespace-normal text-center">
                Je n'ai pas encore de compte
              </Button>
            )}
          </form>
        )}

        {!user && mode === "activate" && (
          <div className="mt-4 pt-4 border-t border-[#ffffff]10">
            <p className="text-xs text-foreground/50 mb-3 text-center">Déjà inscrit ?</p>
            <Button variant="outline" size="sm" onClick={() => navigate("/login")} className="w-full text-sm">
              Se connecter
            </Button>
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}
