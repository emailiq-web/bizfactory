import { useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { TurnstileGate, type TurnstileGateHandle } from "../components/TurnstileGate";
import { isCaptchaEnabled, setPostAuthRedirect, validatePassword } from "../lib/authConfig";
import { SignUpCard2 } from "../components/ui/sign-up-card-2";
import { safeNextPath, useAuth } from "../context/AuthContext";
import { isEarlyAccessFocusActive, postSignUpPath } from "../lib/earlyAccess";
import { readCachedWaitlistConfig } from "../lib/waitlist";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { signUp, signInWithGoogle, signInWithApple, signInWithMicrosoft, signInWithPhone, verifyPhoneOtp } = useAuth();
  const [error, setError] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string>();
  const captchaRef = useRef<TurnstileGateHandle>(null);
  const [phone, setPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneStep, setPhoneStep] = useState<"phone" | "code">("phone");
  const [showPhoneModal, setShowPhoneModal] = useState(false);

  const [searchParams] = useSearchParams();
  const location = useLocation();

  // Destination après inscription : ?next= > location.state.from > valeur par défaut.
  const resolveNextPath = (defaultPath: string): string =>
    safeNextPath(searchParams.get("next"))
    ?? safeNextPath((location.state as { from?: string } | null)?.from)
    ?? defaultPath;

  const handleSignInRedirect = () => {
    const next = resolveNextPath("");
    navigate(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  };

  const handleSignUp = async (name: string, email: string, password: string) => {
    setError("");

    const invalid = validatePassword(password);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (isCaptchaEnabled() && !captchaToken) {
      setError("Veuillez valider la vérification captcha");
      return;
    }

    setLoading(true);
    try {
      const sessionCreated = await signUp(email, password, name, captchaToken);
      const destination = postSignUpPath({
        betaActive: readCachedWaitlistConfig().enabled,
        focusActive: isEarlyAccessFocusActive(),
        nextPath: resolveNextPath("/dashboard"),
      });
      // Sans session (confirmation e-mail à faire), l'offre affiche la marche à
      // suivre : renvoyer vers le checkout créerait une boucle connexion/inscription.
      if (!sessionCreated) {
        setPendingEmail(email.trim());
        return;
      }
      navigate(destination);
    } catch (e) {
      // Supabase consomme le token : le widget doit en fournir un nouveau.
      captchaRef.current?.reset();
      const msg = typeof e === "string" ? e : e instanceof Error ? e.message : "Création de compte échouée";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthSignUp = async (provider: string, start: () => Promise<void>) => {
    setError("");
    // La page quitte le navigateur vers le fournisseur : conserver la destination
    // pour /auth/callback plutôt que d'appeler navigate() ici (sans effet).
    setPostAuthRedirect(resolveNextPath("/dashboard"));
    try {
      await start();
    } catch {
      setError(`L'inscription avec ${provider} a échoué. Réessayez.`);
    }
  };

  const handleGoogleSignUp = () => handleOAuthSignUp("Google", signInWithGoogle);
  const handleAppleSignUp = () => handleOAuthSignUp("Apple", signInWithApple);
  const handleMicrosoftSignUp = () => handleOAuthSignUp("Microsoft", signInWithMicrosoft);

  const handlePhoneSignUp = () => {
    setError("");
    setPhoneStep("phone");
    setPhoneCode("");
    setShowPhoneModal(true);
  };

  /** Étape 1 : envoi du code SMS. Aucune session n'est créée ici. */
  const handlePhoneSubmit = async () => {
    if (!phone.trim()) {
      setError("Veuillez entrer votre numéro de téléphone");
      return;
    }
    setLoading(true);
    try {
      await signInWithPhone(phone.trim());
      setPhoneStep("code");
      setError("");
    } catch (e) {
      setError(typeof e === "string" ? e : e instanceof Error ? e.message : "Échec de l'envoi du code");
    } finally {
      setLoading(false);
    }
  };

  /** Étape 2 : vérification du code, puis seulement navigation. */
  const handlePhoneVerify = async () => {
    if (!phoneCode.trim()) {
      setError("Veuillez entrer le code reçu par SMS");
      return;
    }
    setLoading(true);
    try {
      await verifyPhoneOtp(phone.trim(), phoneCode);
      setShowPhoneModal(false);
      setPhoneCode("");
      navigate(resolveNextPath("/dashboard"));
    } catch (e) {
      setError(typeof e === "string" ? e : e instanceof Error ? e.message : "Code invalide ou expiré");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {pendingEmail ? (
        <main className="min-h-screen flex items-center justify-center bg-background px-5 py-12">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xl" role="status">
            <h1 className="text-2xl font-semibold text-foreground">Vérifiez votre adresse e-mail</h1>
            <p className="mt-4 text-sm text-muted-foreground">
              Si l’inscription peut être finalisée, un lien de confirmation a été envoyé à {pendingEmail}. Vérifiez aussi vos courriers indésirables.
            </p>
            <button type="button" className="mt-6 rounded-lg bg-primary px-5 py-2.5 text-primary-foreground" onClick={handleSignInRedirect}>
              Aller à la connexion
            </button>
          </div>
        </main>
      ) : <SignUpCard2
        onSignUp={handleSignUp}
        onGoogleSignUp={handleGoogleSignUp}
        onAppleSignUp={handleAppleSignUp}
        onMicrosoftSignUp={handleMicrosoftSignUp}
        onPhoneSignUp={handlePhoneSignUp}
        onSignIn={handleSignInRedirect}
        error={error}
        loading={loading}
      />}
      {!pendingEmail && isCaptchaEnabled() && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl border border-foreground/15 bg-background/95 px-4 py-3 shadow-2xl backdrop-blur">
          <TurnstileGate ref={captchaRef} theme="light" onToken={setCaptchaToken} onError={setError} />
        </div>
      )}
      {showPhoneModal && (
        <div className="bf-lg-modal" onClick={() => setShowPhoneModal(false)}>
          <div
            className="bf-lg-modal__card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bf-lg-signup-phone-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="bf-lg-modal__title" id="bf-lg-signup-phone-title">Inscription par SMS</h3>
            {phoneStep === "phone" ? (
              <p className="bf-lg-modal__text">
                Entrez votre numéro de téléphone pour recevoir un code de vérification par SMS.
              </p>
            ) : (
              <p className="bf-lg-modal__text">
                Code envoyé au {phone}. Saisissez-le pour créer votre compte.
              </p>
            )}
            <form onSubmit={(event) => {
              event.preventDefault();
              void (phoneStep === "phone" ? handlePhoneSubmit() : handlePhoneVerify());
            }}>
              <div className="bf-lg__input-wrap">
                <input
                  className="bf-lg__input"
                  type={phoneStep === "phone" ? "tel" : "text"}
                  inputMode={phoneStep === "code" ? "numeric" : undefined}
                  autoComplete={phoneStep === "phone" ? "tel" : "one-time-code"}
                  value={phoneStep === "phone" ? phone : phoneCode}
                  onChange={(event) => phoneStep === "phone" ? setPhone(event.target.value) : setPhoneCode(event.target.value)}
                  placeholder={phoneStep === "phone" ? "+33 6 00 00 00 00" : "Code à 6 chiffres"}
                />
              </div>
              {error && <p className="bf-lg-modal__alert" role="alert">{error}</p>}
              <div className="bf-lg-modal__actions">
                <button
                  type="button"
                  className="bf-lg-modal__cancel"
                  onClick={() => { setShowPhoneModal(false); setError(""); }}
                >
                  Annuler
                </button>
                <button type="submit" className="bf-lg__submit" disabled={loading}>
                  {loading && <Loader2 className="bf-lg__spin" />}
                  {loading
                    ? "Veuillez patienter…"
                    : phoneStep === "phone" ? "Recevoir le code" : "Vérifier le code"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
