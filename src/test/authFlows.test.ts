import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  getSiteUrl,
  getOAuthRedirectTo,
  getPasswordResetRedirectTo,
  safeNextPath,
  setPostAuthRedirect,
  consumePostAuthRedirect,
  validatePassword,
} from "../lib/authConfig";
import { readAuthFailure } from "../lib/authFailure";

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("configuration de l'authentification", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    sessionStorage.clear();
  });

  it("dérive les redirections de VITE_SITE_URL, sans origine codée en dur", () => {
    vi.stubEnv("VITE_SITE_URL", "https://bizfactory.fr/");
    expect(getSiteUrl()).toBe("https://bizfactory.fr");
    expect(getOAuthRedirectTo()).toBe("https://bizfactory.fr/auth/callback");
    expect(getPasswordResetRedirectTo()).toBe("https://bizfactory.fr/reset-password");
  });

  it("repli sur l'origine courante quand VITE_SITE_URL est absent", () => {
    vi.stubEnv("VITE_SITE_URL", "");
    expect(getSiteUrl()).toBe(window.location.origin);
  });

  it("applique les mêmes règles de mot de passe partout", () => {
    expect(validatePassword("court")).toContain("8 caractères");
    expect(validatePassword("sansmajuscule1")).toContain("majuscule");
    expect(validatePassword("SansChiffre")).toContain("chiffre");
    expect(validatePassword("Valide123")).toBeNull();
  });

  it("n'utilise jamais la clé Turnstile de test", () => {
    const files = [
      "src/pages/LoginPage.tsx",
      "src/pages/RegisterPage.tsx",
      "src/pages/ForgotPassword.tsx",
      "src/components/TurnstileGate.tsx",
    ];
    for (const file of files) {
      expect(source(file)).not.toContain("1x0000000000000000000000000000000AA");
    }
  });

  it("envoie un vrai email de réinitialisation et enregistre les routes manquantes", () => {
    const forgot = source("src/pages/ForgotPassword.tsx");
    expect(forgot).toContain("resetPassword(email, captchaToken)");
    expect(forgot).not.toContain("lien simulé");

    const app = source("src/App.tsx");
    expect(app).toContain('path="/reset-password"');
    expect(app).toContain('path="/auth/callback"');
  });

  it("transmet le token captcha à Supabase", () => {
    const auth = source("src/context/AuthContext.tsx");
    expect(auth).toContain("captchaToken");
    expect(auth).toContain("redirectTo: getOAuthRedirectTo()");
    expect(auth).toContain("redirectTo: getPasswordResetRedirectTo()");
  });

  it("régénère le token Turnstile après un échec d'authentification", () => {
    // Un token est à usage unique (Cloudflare `timeout-or-duplicate`) : sans
    // reset, la tentative suivante échouerait même avec les bons identifiants.
    const gate = source("src/components/TurnstileGate.tsx");
    expect(gate).toContain("TurnstileGateHandle");
    expect(gate).toContain("onToken(\"\")");
    expect(gate).toContain("widgetRef.current?.reset()");

    for (const file of [
      "src/pages/LoginPage.tsx",
      "src/pages/RegisterPage.tsx",
      "src/pages/ForgotPassword.tsx",
      "src/pages/LicenseActivation.tsx",
    ]) {
      const page = source(file);
      expect(page, file).toContain("captchaRef = useRef<TurnstileGateHandle>(null)");
      expect(page, file).toContain("<TurnstileGate ref={captchaRef}");
      expect(page, file).toContain("captchaRef.current?.reset()");
    }
  });

  it("n'accepte que les destinations locales après authentification", () => {
    expect(safeNextPath("/dashboard?tab=licenses")).toBe("/dashboard?tab=licenses");
    expect(safeNextPath("//evil.example")).toBeNull();
    expect(safeNextPath("/\\evil.example")).toBeNull();
    expect(safeNextPath("https://evil.example")).toBeNull();
    expect(safeNextPath("dashboard")).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });

  it("conserve puis consomme une seule fois la destination post-OAuth", () => {
    setPostAuthRedirect("/mes-licences");
    expect(sessionStorage.getItem("bf_auth_next")).toBe("/mes-licences");
    expect(consumePostAuthRedirect()).toBe("/mes-licences");
    expect(consumePostAuthRedirect()).toBeNull();

    setPostAuthRedirect("https://evil.example");
    expect(sessionStorage.getItem("bf_auth_next")).toBeNull();
  });

  it("restaure la destination voulue depuis /auth/callback", () => {
    const callback = source("src/pages/AuthCallback.tsx");
    expect(callback).toContain("consumePostAuthRedirect()");
  });

  it("affiche le motif d'échec au lieu de rediriger en silence", () => {
    const callback = source("src/pages/AuthCallback.tsx");
    expect(callback).toContain("readAuthFailure");
    expect(callback).toContain("Connexion interrompue");
    expect(callback).toContain("AUTH_FAILURE_MESSAGES.no_session");
  });

  it("exige la vérification du code SMS avant d'ouvrir une session", () => {
    const auth = source("src/context/AuthContext.tsx");
    expect(auth).toContain('type: "sms"');
    expect(auth).toContain("verifyOtp(");

    for (const page of ["src/pages/LoginPage.tsx", "src/pages/RegisterPage.tsx"]) {
      const content = source(page);
      expect(content).toContain("handlePhoneVerify");
      expect(content).not.toContain("bf_current_user");
      expect(content).not.toContain("par appel");
    }
  });

  it("n'écrit pas un profil périmé dans sessionStorage lors d'un OAuth", () => {
    for (const page of ["src/pages/LoginPage.tsx", "src/pages/RegisterPage.tsx"]) {
      const content = source(page);
      expect(content).toContain("setPostAuthRedirect(");
      expect(content).not.toContain("bf_current_user");
    }
  });

  it("affiche des libellés de connexion par SMS", () => {
    expect(source("src/components/ui/sign-in-card-2.tsx")).toContain("Connexion par SMS");
    expect(source("src/components/ui/sign-up-card-2.tsx")).toContain("S'inscrire par SMS");
  });
});

describe("retour OAuth — lecture du motif d'échec", () => {
  afterEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("lit le motif renvoyé dans le hash par le fournisseur", () => {
    window.history.replaceState({}, "", "/auth/callback#error=access_denied");
    const failure = readAuthFailure();
    expect(failure?.code).toBe("access_denied");
    expect(failure?.message).toContain("refusée");
  });

  it("lit error_code de la query Supabase", () => {
    window.history.replaceState({}, "", "/auth/callback?error_code=otp_expired");
    expect(readAuthFailure()?.code).toBe("otp_expired");
  });

  it("n'affiche jamais un motif inconnu brut", () => {
    window.history.replaceState(
      {},
      "",
      "/auth/callback#error=tentative_inconnue&error_description=<img%20src=x%20onerror=alert(1)>",
    );
    const failure = readAuthFailure();
    expect(failure?.code).toBe("tentative_inconnue");
    expect(failure?.message).toBe("La connexion a échoué. Recommencez depuis la page de connexion.");
    expect(failure?.message).not.toContain("onerror");
  });

  it("ignore une URL sans motif", () => {
    window.history.replaceState({}, "", "/auth/callback");
    expect(readAuthFailure()).toBeNull();
  });
});
