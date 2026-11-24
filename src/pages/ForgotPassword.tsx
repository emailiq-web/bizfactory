import { useRef, useState } from "react";
import { m } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { Mail, ArrowLeft, Check, Zap } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { GlassCard } from "../components/GlassCard";
import { TurnstileGate, type TurnstileGateHandle } from "../components/TurnstileGate";
import { isCaptchaEnabled, safeNextPath, setPostResetRedirect } from "../lib/authConfig";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string>();
  const captchaRef = useRef<TurnstileGateHandle>(null);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email) { setError("Veuillez entrer votre email"); return; }
    if (isCaptchaEnabled() && !captchaToken) {
      setError("Veuillez valider la vérification captcha");
      return;
    }

    setSending(true);
    setPostResetRedirect(nextPath);
    try {
      await resetPassword(email, captchaToken);
    } catch (err) {
      // Token à usage unique : on repart d'un défi neuf pour un nouvel envoi.
      captchaRef.current?.reset();
      setError(err instanceof Error ? err.message : "Impossible d'envoyer le lien de réinitialisation");
      setSending(false);
      return;
    }
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-24 pb-20 px-4 min-h-screen flex items-center justify-center">
        <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <GlassCard className="p-8">
            {sent ? (
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center">
                  <Check className="w-7 h-7 text-green-400" />
                </div>
                <h1 className="font-grotesk text-2xl font-bold text-foreground mb-2">Email envoyé !</h1>
                <p className="text-sm text-foreground/50 mb-6">
                  Si un compte existe avec l'adresse <strong className="text-foreground/70">{email}</strong>, vous recevrez un lien de réinitialisation.
                </p>
                <Link to={loginHref} className="text-sm text-sky-400 hover:text-sky-300 inline-flex items-center gap-1">
                  <ArrowLeft className="w-4 h-4" /> Retour à la connexion
                </Link>
              </div>
            ) : (
              <>
                <div className="text-center mb-8">
                  <div className="w-12 h-12 mx-auto mb-4 gradient-primary rounded-xl flex items-center justify-center">
                    <Zap className="w-6 h-6 text-foreground" />
                  </div>
                  <h1 className="font-grotesk text-2xl font-bold text-foreground">Mot de passe oublié</h1>
                  <p className="text-sm text-foreground/50 mt-1">Recevez un lien de réinitialisation par email</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs text-foreground/50 block mb-1">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
                      <Input type="email" placeholder="vous@email.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-10" required />
                    </div>
                  </div>

                  {error && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">{error}</p>}

                  {isCaptchaEnabled() && (
                    <TurnstileGate ref={captchaRef} onToken={setCaptchaToken} onError={setError} />
                  )}

                  <Button type="submit" className="w-full" size="lg" disabled={sending}>
                    {sending ? "Envoi en cours…" : "Envoyer le lien"}
                  </Button>
                </form>

                <div className="mt-6 text-center text-sm text-foreground/60">
                  <Link to={loginHref} className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-1">
                    <ArrowLeft className="w-4 h-4" /> Retour à la connexion
                  </Link>
                </div>
              </>
            )}
          </GlassCard>
        </m.div>
      </main>
      <Footer />
    </div>
  );
}
