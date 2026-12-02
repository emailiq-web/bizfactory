import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { TurnstileGate, type TurnstileGateHandle } from "../components/TurnstileGate";
import { isCaptchaEnabled, setPostAuthRedirect } from "../lib/authConfig";
import { authErrorMessage, isAuthErrorCode } from "../lib/authErrors";
import { safeNextPath, useAuth } from "../context/AuthContext";
import { isEarlyAccessFocusActive } from "../lib/earlyAccess";
import "./Login.css";

const OAUTH_ERRORS: Record<string, string> = {
  Google: "La connexion avec Google a échoué. Réessayez.",
  Apple: "La connexion avec Apple a échoué. Réessayez.",
  Microsoft: "La connexion avec Microsoft a échoué. Réessayez.",
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn, signInWithGoogle, signInWithApple, signInWithMicrosoft, signInWithPhone, verifyPhoneOtp, resendConfirmation } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resendStatus, setResendStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [resendMessage, setResendMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string>();
  const captchaRef = useRef<TurnstileGateHandle>(null);
  const [phone, setPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneStep, setPhoneStep] = useState<"phone" | "code">("phone");
  const [showPhoneModal, setShowPhoneModal] = useState(false);

  const [loginAttempts, setLoginAttempts] = useState(() => {
    try {
      return parseInt(sessionStorage.getItem("bf_login_attempts") || "0", 10);
    } catch {
      return 0;
    }
  });

  const lastAttempt = useRef(0);

  const [searchParams] = useSearchParams();
  const location = useLocation();

  // Destination après authentification : ?next= > location.state.from > valeur par défaut.
  const resolveNextPath = (defaultPath: string): string =>
    safeNextPath(searchParams.get("next"))
    ?? safeNextPath((location.state as { from?: string } | null)?.from)
    ?? defaultPath;

  useEffect(() => {
    try {
      lastAttempt.current = parseInt(sessionStorage.getItem("bf_login_last_attempt") || "0", 10);
    } catch {
      lastAttempt.current = 0;
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem("bf_login_attempts", String(loginAttempts));
  }, [loginAttempts]);

  useEffect(() => {
    if (!showPhoneModal) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowPhoneModal(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showPhoneModal]);

  const handleSignIn = async (loginEmail: string, loginPassword: string) => {
    setError("");
    setNeedsConfirmation(false);
    setResendStatus("idle");
    setResendMessage("");

    if (isCaptchaEnabled() && !captchaToken) {
      setError("Veuillez valider la vérification captcha");
      return;
    }

    const now = Date.now();
    if (loginAttempts >= 5 && now - lastAttempt.current < 30000) {
      setError("Trop de tentatives. Réessayez dans 30 secondes.");
      return;
    }

    setLoading(true);
    try {
      await signIn(loginEmail, loginPassword, captchaToken);
      setLoginAttempts(0);
      sessionStorage.removeItem("bf_login_attempts");
      sessionStorage.removeItem("bf_login_last_attempt");

      navigate(resolveNextPath("/dashboard"));
    } catch (e) {
      // Le token captcha a été consommé par Supabase : en générer un neuf pour
      // que la prochaine tentative utilise les bons identifiants.
      captchaRef.current?.reset();
      const next = loginAttempts + 1;
      setLoginAttempts(next);
      sessionStorage.setItem("bf_login_last_attempt", String(Date.now()));
      setNeedsConfirmation(isAuthErrorCode(e, "email_not_confirmed"));
      setError(authErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim() || resendStatus === "sending") return;
    if (isCaptchaEnabled() && !captchaToken) {
      setResendStatus("error");
      setResendMessage("Validez d'abord la vérification captcha.");
      return;
    }
    setResendStatus("sending");
    setResendMessage("");
    try {
      await resendConfirmation(email.trim(), captchaToken);
      setResendStatus("sent");
      setResendMessage("Si ce compte reste à confirmer, un nouveau lien a été envoyé. Vérifiez aussi vos courriers indésirables.");
    } catch (e) {
      setResendStatus("error");
      setResendMessage(authErrorMessage(e, "Impossible de renvoyer le lien pour le moment. Réessayez plus tard."));
    } finally {
      captchaRef.current?.reset();
      setCaptchaToken(undefined);
    }
  };

  const handleOAuthSignIn = async (provider: string, start: () => Promise<void>) => {
    setError("");
    // Le SDK quitte la page vers le fournisseur : `navigate()` ici n'aurait aucun
    // effet. On conserve la destination pour /auth/callback, qui la consommera.
    setPostAuthRedirect(resolveNextPath("/plan-checkout/starter"));
    try {
      await start();
    } catch {
      setError(OAUTH_ERRORS[provider] ?? "La connexion a échoué. Réessayez.");
    }
  };

  const handleGoogleSignIn = () => void handleOAuthSignIn("Google", signInWithGoogle);
  const handleAppleSignIn = () => void handleOAuthSignIn("Apple", signInWithApple);
  const handleMicrosoftSignIn = () => void handleOAuthSignIn("Microsoft", signInWithMicrosoft);

  const handlePhoneSignIn = () => {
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

  const handleResetPassword = () => {
    const next = resolveNextPath("");
    navigate(next ? `/forgot-password?next=${encodeURIComponent(next)}` : "/forgot-password");
  };

  const handleCreateAccount = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const next = resolveNextPath("");
    navigate(next ? `/register?next=${encodeURIComponent(next)}` : "/register");
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void handleSignIn(email, password);
  };

  const inEarlyAccessFocus = isEarlyAccessFocusActive();

  return (
    <div className="bf-lg">
      {!inEarlyAccessFocus && <Navbar />}

      <main className="bf-lg__wrap">
        <div className="bf-lg__top">
          <Link to={inEarlyAccessFocus ? "/acces-anticipe" : "/"} className="bf-lg__back">
            <ArrowLeft size={15} /> {inEarlyAccessFocus ? "Retour à l'offre" : "Retour à l'accueil"}
          </Link>
          <span className="bf-lg__chip"><ShieldCheck size={13} /> Espace sécurisé</span>
        </div>

        <div className="bf-lg__grid">
          <section className="bf-lg__card">
            <span className="bf-lg__eyebrow">Espace client</span>
            <h1 className="bf-lg__title">Bon retour sur BizFactory</h1>
            <p className="bf-lg__sub">
              Connectez-vous pour retrouver vos boutiques, vos commandes et vos crédits IA.
            </p>

            {error && (
              <div className="bf-lg__notice" role="alert">{error}</div>
            )}

            <form className="bf-lg__form" onSubmit={handleSubmit}>
              <div className="bf-lg__field">
                <label className="bf-lg__label" htmlFor="login-email">Adresse e-mail</label>
                <div className="bf-lg__input-wrap">
                  <Mail className="bf-lg__input-icon" size={17} aria-hidden="true" />
                  <input
                    id="login-email"
                    className="bf-lg__input"
                    type="email"
                    autoComplete="email"
                    placeholder="vous@exemple.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setNeedsConfirmation(false);
                      setResendStatus("idle");
                    }}
                    required
                  />
                </div>
              </div>

              <div className="bf-lg__field">
                <label className="bf-lg__label" htmlFor="login-password">Mot de passe</label>
                <div className="bf-lg__input-wrap">
                  <Lock className="bf-lg__input-icon" size={17} aria-hidden="true" />
                  <input
                    id="login-password"
                    className="bf-lg__input"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Votre mot de passe"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="bf-lg__eye"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <div className="bf-lg__between">
                  <span className="bf-lg__hint">Accès à votre espace personnel</span>
                  <button type="button" className="bf-lg__link" onClick={handleResetPassword}>
                    Mot de passe oublié ?
                  </button>
                </div>
              </div>

              {isCaptchaEnabled() && (
                <div className="bf-lg__captcha">
                  <TurnstileGate ref={captchaRef} theme="light" onToken={setCaptchaToken} onError={setError} />
                </div>
              )}

              <button type="submit" className="bf-lg__submit" disabled={loading}>
                {loading ? <Loader2 className="bf-lg__spin" /> : <Lock size={16} />}
                {loading ? "Connexion en cours…" : "Se connecter"}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>

            {needsConfirmation && (
              <div className="bf-lg__notice">
                <button type="button" className="bf-lg__link" disabled={resendStatus === "sending"} onClick={() => void handleResendConfirmation()}>
                  {resendStatus === "sending" ? "Envoi en cours…" : "Renvoyer le lien de confirmation"}
                </button>
                {resendMessage && <p role={resendStatus === "error" ? "alert" : "status"}>{resendMessage}</p>}
              </div>
            )}

            <div className="bf-lg__sep">ou continuer avec</div>

            <div className="bf-lg__providers">
              <button type="button" className="bf-lg__provider" onClick={handleGoogleSignIn} disabled={loading}>
                <span className="bf-lg__provider-mark" aria-hidden="true">G</span>
                Google
              </button>
              <button type="button" className="bf-lg__provider" onClick={handleMicrosoftSignIn} disabled={loading}>
                <span className="bf-lg__provider-mark" aria-hidden="true">M</span>
                Microsoft
              </button>
              <button type="button" className="bf-lg__provider" onClick={handleAppleSignIn} disabled={loading}>
                <span className="bf-lg__provider-mark" aria-hidden="true">A</span>
                Apple
              </button>
              <button type="button" className="bf-lg__provider" onClick={handlePhoneSignIn} disabled={loading}>
                <span className="bf-lg__provider-mark" aria-hidden="true"><Phone size={14} /></span>
                Connexion par SMS
              </button>
            </div>

            <p className="bf-lg__signup">
              Vous n'avez pas encore de compte ?{' '}
              <Link to="/register" className="bf-lg__link" onClick={handleCreateAccount}>Créer un compte</Link>
            </p>
          </section>

          <aside className="bf-lg__aside">
            <span className="bf-lg__aside-badge"><Sparkles size={13} /> Créé pour les e-commerçants</span>
            <h2 className="bf-lg__aside-title">Votre boutique est à portée de clic.</h2>
            <p className="bf-lg__aside-text">
              Reprenez là où vous vous étiez arrêté : catalogues, commandes et analyses restent synchronisés.
            </p>
            <ul className="bf-lg__aside-list">
              <li><Check size={16} /> Générez des fiches produits avec l'IA</li>
              <li><Check size={16} /> Suivez vos ventes et vos commandes en temps réel</li>
              <li><Check size={16} /> Activez votre licence en quelques secondes</li>
            </ul>
            <p className="bf-lg__aside-foot">
              Besoin d'un coup de main ? <a href="mailto:contact@bizfactory.fr">Contactez l'équipe</a>, nous vous répondons rapidement.
            </p>
          </aside>
        </div>
      </main>

      {showPhoneModal && (
        <div className="bf-lg-modal" onClick={() => setShowPhoneModal(false)}>
          <div
            className="bf-lg-modal__card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bf-lg-phone-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="bf-lg-modal__title" id="bf-lg-phone-title">Connexion par SMS</h3>
            {phoneStep === "phone" ? (
              <p className="bf-lg-modal__text">
                Entrez votre numéro de téléphone pour recevoir un code de vérification par SMS.
              </p>
            ) : (
              <p className="bf-lg-modal__text">
                Code envoyé au {phone}. Saisissez-le pour vous connecter.
              </p>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void (phoneStep === "phone" ? handlePhoneSubmit() : handlePhoneVerify());
              }}
            >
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
                <button type="button" className="bf-lg-modal__cancel" onClick={() => setShowPhoneModal(false)}>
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
    </div>
  );
}
