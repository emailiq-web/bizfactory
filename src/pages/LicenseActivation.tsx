import { useRef, useState } from "react";
import { m } from "framer-motion";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { TurnstileGate, type TurnstileGateHandle } from "../components/TurnstileGate";
import { isCaptchaEnabled, validatePassword } from "../lib/authConfig";
import { activateLicenseKey } from "../lib/licenses";
import { requestTransactionalEmail } from "../lib/email";
import { useAuth } from "../context/AuthContext";
import "./Login.css";
import "./LicenseActivation.css";

const readCaptchaTheme = (): "light" | "dark" =>
  typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light";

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
  const [captchaTheme] = useState<"light" | "dark">(readCaptchaTheme);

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
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Erreur lors de l'activation");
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
    } catch (err) {
      // Le token envoyé à signUp est consommé même si l'activation échoue ensuite.
      captchaRef.current?.reset();
      setError(err instanceof Error && err.message ? err.message : "Création de compte échouée");
    }
  };

  if (isLoading) {
    return (
      <div className="bf-lg bf-la">
        <Navbar />
        <main className="bf-la__loading" aria-busy="true" aria-live="polite">
          <span className="bf-la__spinner" />
          <p>Vérification de votre session…</p>
        </main>
      </div>
    );
  }

  if (success) {
    return (
      <div className="bf-lg bf-la">
        <Navbar />
        <main className="bf-la__success-wrap">
          <m.div
            className="bf-la__success"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="bf-la__success-icon" aria-hidden="true">
              <CheckCircle2 size={30} />
            </div>
            <h1 className="bf-la__success-title">Licence activée</h1>
            <p className="bf-la__success-text">
              Votre licence BizFactory est active. Vous pouvez maintenant accéder à toutes les
              fonctionnalités de la plateforme.
            </p>
            <div className="bf-la__success-actions">
              {/* Rechargement complet : le RPC a mis à jour le profil côté serveur,
                  il faut que l'AuthContext le relise avant d'entrer dans le dashboard. */}
              <button
                type="button"
                className="bf-la__success-cta"
                onClick={() => window.location.assign("/dashboard")}
              >
                Accéder au dashboard <ArrowRight size={16} aria-hidden="true" />
              </button>
              <a className="bf-la__success-link" href="/">Retour à l'accueil</a>
            </div>
          </m.div>
        </main>
      </div>
    );
  }

  const showSignup = !user && mode === "signup";

  return (
    <div className="bf-lg bf-la">
      <Navbar />

      <main className="bf-lg__wrap">
        <div className="bf-lg__top">
          <Link to="/" className="bf-lg__back">
            <ArrowLeft size={15} /> Retour à l'accueil
          </Link>
          <span className="bf-lg__chip"><ShieldCheck size={13} /> Activation sécurisée</span>
        </div>

        <m.div
          className="bf-lg__grid"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <section className="bf-lg__card">
            <span className="bf-lg__eyebrow">Activation de licence</span>
            <h1 className="bf-lg__title">
              {showSignup ? "Votre compte puis votre licence" : user ? "Activez votre licence" : "Votre licence, en une étape"}
            </h1>
            <p className="bf-lg__sub">
              {showSignup
                ? "Créez votre compte BizFactory, puis votre clé est associée automatiquement."
                : user
                  ? "Entrez la clé reçue par e-mail pour débloquer votre espace."
                  : "Confirmez la clé reçue par e-mail. Si vous n'avez pas encore de compte, sa création prend une minute."}
            </p>

            {error && (
              <div className="bf-lg__notice" role="alert">
                <AlertCircle size={15} aria-hidden="true" /> {error}
              </div>
            )}

            {showSignup ? (
              <form className="bf-lg__form" onSubmit={handleSignup}>
                <div className="bf-lg__field">
                  <label className="bf-lg__label" htmlFor="la-name">Nom complet</label>
                  <div className="bf-lg__input-wrap">
                    <User className="bf-lg__input-icon" size={17} aria-hidden="true" />
                    <input
                      id="la-name"
                      className="bf-lg__input"
                      type="text"
                      autoComplete="name"
                      placeholder="Jean Dupont"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="bf-lg__field">
                  <label className="bf-lg__label" htmlFor="la-email">Adresse e-mail</label>
                  <div className="bf-lg__input-wrap">
                    <Mail className="bf-lg__input-icon" size={17} aria-hidden="true" />
                    <input
                      id="la-email"
                      className="bf-lg__input"
                      type="email"
                      autoComplete="email"
                      placeholder="vous@exemple.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="bf-lg__field">
                  <label className="bf-lg__label" htmlFor="la-password">Mot de passe</label>
                  <div className="bf-lg__input-wrap">
                    <Lock className="bf-lg__input-icon" size={17} aria-hidden="true" />
                    <input
                      id="la-password"
                      className="bf-lg__input"
                      type="password"
                      autoComplete="new-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>

                {key.trim() && (
                  <div className="bf-lg__field">
                    <label className="bf-lg__label" htmlFor="la-key-signup">Clé de licence</label>
                    <div className="bf-lg__input-wrap">
                      <KeyRound className="bf-lg__input-icon" size={17} aria-hidden="true" />
                      <input
                        id="la-key-signup"
                        className="bf-lg__input bf-la__key"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="BF-XXXXXX-XXXXXX"
                        value={key}
                        onChange={(e) => setKey(e.target.value.toUpperCase())}
                      />
                    </div>
                  </div>
                )}

                {isCaptchaEnabled() && (
                  <div className="bf-lg__captcha">
                    <TurnstileGate ref={captchaRef} theme={captchaTheme} onToken={setCaptchaToken} onError={setError} />
                  </div>
                )}

                <button type="submit" className="bf-lg__submit" disabled={activating}>
                  {activating ? <Loader2 className="bf-lg__spin" aria-hidden="true" /> : <User size={16} aria-hidden="true" />}
                  {activating ? "Création en cours…" : "Créer mon compte & activer"}
                  {!activating && <ArrowRight size={16} aria-hidden="true" />}
                </button>

                <p className="bf-lg__signup">
                  Déjà un compte ?{" "}
                  <button type="button" className="bf-lg__link" onClick={() => { setMode("activate"); setError(""); }}>
                    J'ai déjà un compte
                  </button>
                </p>
              </form>
            ) : (
              <form className="bf-lg__form" onSubmit={handleActivate}>
                <div className="bf-lg__field">
                  <label className="bf-lg__label" htmlFor="la-key">Clé de licence</label>
                  <div className="bf-lg__input-wrap">
                    <KeyRound className="bf-lg__input-icon" size={17} aria-hidden="true" />
                    <input
                      id="la-key"
                      className="bf-lg__input bf-la__key"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="BF-XXXXXX-XXXXXX-XXXXXX"
                      value={key || keyFromUrl}
                      onChange={(e) => setKey(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="bf-lg__between">
                    <span className="bf-lg__hint">Format : BF-XXXXXX-XXXXXX-XXXXXX</span>
                    <a className="bf-lg__link" href="mailto:contact@bizfactory.fr">Clé introuvable ?</a>
                  </div>
                </div>

                {!user && (
                  <div className="bf-la__info" role="note">
                    <Info size={16} aria-hidden="true" />
                    <span>Vous n'êtes pas connecté. La création de compte est requise pour activer la licence.</span>
                  </div>
                )}

                {user ? (
                  <button
                    type="submit"
                    className="bf-lg__submit"
                    disabled={activating || !key.trim()}
                  >
                    {activating ? <Loader2 className="bf-lg__spin" aria-hidden="true" /> : <KeyRound size={16} aria-hidden="true" />}
                    {activating ? "Activation…" : "Activer la licence"}
                    {!activating && <ArrowRight size={16} aria-hidden="true" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="bf-lg__submit"
                    onClick={() => { setMode("signup"); setError(""); }}
                  >
                    <User size={16} aria-hidden="true" /> Créer un compte & activer
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                )}

                {!user && (
                  <p className="bf-lg__signup">
                    Déjà inscrit ?{" "}
                    <button type="button" className="bf-lg__link" onClick={() => navigate("/login")}>
                      Se connecter
                    </button>
                  </p>
                )}
              </form>
            )}
          </section>

          <aside className="bf-lg__aside">
            <span className="bf-lg__aside-badge"><Sparkles size={13} /> Après votre paiement</span>
            <h2 className="bf-lg__aside-title">Une clé, un compte, tout débloqué.</h2>
            <p className="bf-lg__aside-text">
              L'activation associe définitivement votre licence à votre compte BizFactory.
            </p>
            <ol className="bf-la__steps">
              <li>
                <span className="bf-la__step-num" aria-hidden="true">1</span>
                <span>Créez votre compte, ou connectez-vous si vous en avez déjà un.</span>
              </li>
              <li>
                <span className="bf-la__step-num" aria-hidden="true">2</span>
                <span>Collez la clé reçue par e-mail, au format <strong>BF-XXXXXX-XXXXXX-XXXXXX</strong>.</span>
              </li>
              <li>
                <span className="bf-la__step-num" aria-hidden="true">3</span>
                <span>Accédez à votre dashboard et démarrez votre première boutique.</span>
              </li>
            </ol>
            <p className="bf-lg__aside-foot">
              Un souci avec votre clé ? <a href="mailto:contact@bizfactory.fr">Écrivez-nous</a>, nous
              répondons rapidement.
            </p>
          </aside>
        </m.div>
      </main>
    </div>
  );
}
