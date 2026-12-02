/**
 * Page d'attente BizFactory — direction cinématique sombre.
 *
 * - Fond WebGL : traînée de lumière violette (Three.js), dégradée proprement.
 * - Carte en verre dépoli, compte à rebours, capture d'e-mail réelle.
 * - Aucune preuve inventée : ni chiffre d'inscrits, ni avatar, ni avis, ni logo.
 * - Seules les actions réelles sont cliquables (e-mail, accès anticipé, admin).
 * - Icônes lucide-react, mouvement réduit respecté.
 */
"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from "react";
import type { WebGLRenderer } from "three";
import { ArrowRight, Check, CreditCard, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";
import { cn } from "../../lib/utils";
import { EdgeError } from "../../lib/edge";
import "./waitlist-landing-page-with-countdown.css";

export interface WaitlistExperienceProps {
  title?: string;
  description?: string;
  /** Date cible au format "YYYY-MM-DDTHH:mm" (ou ISO). */
  targetDate?: string;
  betaLabel?: string;
  onAdminBeta?: () => void;
  onEarlyAccess?: () => void;
  onSubscribe: (email: string, newsletterOptIn?: boolean) => Promise<{
    confirmationAccepted: boolean;
    newsletterConfirmationAccepted?: boolean;
    newsletterError?: { code: string; message: string };
  }>;
  className?: string;
}

const DEFAULT_TITLE = "BizFactory ouvre bientôt.";
const DEFAULT_DESCRIPTION =
  "Laissez votre e-mail pour être prévenu à l'ouverture. Un accès anticipé payant est aussi disponible.";

/** Repli si aucune date n'est fournie. */
const DEFAULT_DURATION_MS =
  225 * 86_400_000 + 23 * 3_600_000 + 17 * 60_000 + 58 * 1000;

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Dégradé violet BizFactory (aucun rouge, aucun magenta importé). */
const CORE_FRAGMENT_SHADER = `
  uniform float time;
  varying vec2 vUv;
  void main() {
    vec3 deep = vec3(0.31, 0.17, 0.84);
    vec3 violet = vec3(0.49, 0.23, 0.93);
    vec3 lilac = vec3(0.66, 0.55, 0.98);
    vec3 finalColor = mix(deep, violet, vUv.x);
    finalColor = mix(finalColor, lilac, smoothstep(0.45, 1.0, vUv.x) * 0.85);
    float glow = 1.0 - abs(vUv.y - 0.5) * 2.0;
    glow = pow(glow, 2.0);
    float fade = 1.0 - smoothstep(0.85, 1.0, vUv.x);
    float pulse = sin(time * 1.6) * 0.08 + 0.92;
    gl_FragColor = vec4(finalColor * glow * pulse * fade, glow * fade * 0.85);
  }
`;

const HALO_FRAGMENT_SHADER = `
  uniform float time;
  varying vec2 vUv;
  void main() {
    vec3 violet = vec3(0.49, 0.23, 0.93);
    vec3 lilac = vec3(0.66, 0.55, 0.98);
    vec3 finalColor = mix(violet, lilac, vUv.x);
    float glow = 1.0 - abs(vUv.y - 0.5) * 2.0;
    glow = pow(glow, 4.0);
    float fade = 1.0 - smoothstep(0.85, 1.0, vUv.x);
    float pulse = sin(time * 1.2) * 0.05 + 0.95;
    gl_FragColor = vec4(finalColor * glow * pulse * fade, glow * fade * 0.28);
  }
`;

function resolveTarget(targetDate?: string): number {
  if (targetDate) {
    const normalized = targetDate.length === 16 ? `${targetDate}:00` : targetDate;
    const parsed = new Date(normalized).getTime();
    if (Number.isFinite(parsed) && parsed > Date.now()) return parsed;
  }
  return Date.now() + DEFAULT_DURATION_MS;
}

/** Traînée de lumière violette. Sans WebGL, le fond CSS reste affiché. */
function LightStreakBackground(): ReactElement {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // `three` est chargé après le premier rendu : la page s'affiche d'abord sur
    // le fond CSS existant, WebGL n'étant qu'une amélioration progressive.
    let cancelled = false;
    let teardown: (() => void) | undefined;

    void import("three")
      .then((three) => {
        if (cancelled) return;

        const {
          AdditiveBlending,
          DoubleSide,
          Mesh,
          PerspectiveCamera,
          QuadraticBezierCurve3,
          Scene,
          ShaderMaterial,
          TubeGeometry,
          Vector3,
          WebGLRenderer,
        } = three;

        let renderer: WebGLRenderer;
        try {
          renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
        } catch {
          return;
        }

        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        const scene = new Scene();
        const camera = new PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setClearColor(0x0b0716, 1);
        mount.appendChild(renderer.domElement);

        const curve = new QuadraticBezierCurve3(
          new Vector3(-15, -4, 0),
          new Vector3(2, 3, 0),
          new Vector3(18, 0.8, 0),
        );
        const coreGeometry = new TubeGeometry(curve, 200, 0.8, 32, false);
        const haloGeometry = new TubeGeometry(curve, 200, 1.5, 32, false);

        const coreMaterial = new ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: CORE_FRAGMENT_SHADER,
          uniforms: { time: { value: 0 } },
          transparent: true,
          blending: AdditiveBlending,
          side: DoubleSide,
        });
        const haloMaterial = new ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: HALO_FRAGMENT_SHADER,
          uniforms: { time: { value: 0 } },
          transparent: true,
          blending: AdditiveBlending,
          side: DoubleSide,
        });

        const core = new Mesh(coreGeometry, coreMaterial);
        const halo = new Mesh(haloGeometry, haloMaterial);
        scene.add(core, halo);

        camera.position.z = 7;
        camera.position.y = -0.8;

        const renderFrame = () => {
          const time = Date.now() * 0.001;
          coreMaterial.uniforms.time.value = time;
          haloMaterial.uniforms.time.value = time;
          core.rotation.z = Math.sin(time * 0.2) * 0.05;
          halo.rotation.z = Math.sin(time * 0.2) * 0.05;
          renderer.render(scene, camera);
        };

        let frameId = 0;
        if (reduceMotion) {
          renderFrame();
        } else {
          const animate = () => {
            frameId = window.requestAnimationFrame(animate);
            renderFrame();
          };
          animate();
        }

        const handleResize = () => {
          camera.aspect = window.innerWidth / window.innerHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
          if (reduceMotion) renderFrame();
        };
        window.addEventListener("resize", handleResize);

        teardown = () => {
          window.removeEventListener("resize", handleResize);
          if (frameId) window.cancelAnimationFrame(frameId);
          if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
          coreGeometry.dispose();
          haloGeometry.dispose();
          coreMaterial.dispose();
          haloMaterial.dispose();
          renderer.dispose();
        };
      })
      .catch(() => {
        // WebGL indisponible : le fond CSS reste affiché.
      });

    return () => {
      cancelled = true;
      teardown?.();
    };
  }, []);

  return <div ref={mountRef} className="bf-wl__canvas" aria-hidden="true" />;
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="bf-wl__unit">
      <span className="bf-wl__unit-value">{String(value).padStart(2, "0")}</span>
      <span className="bf-wl__unit-label">{label}</span>
    </div>
  );
}

export function WaitlistExperience({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  targetDate,
  betaLabel = "Accès bêta admin",
  onAdminBeta,
  onEarlyAccess,
  onSubscribe,
  className,
}: WaitlistExperienceProps): ReactElement {
  const [email, setEmail] = useState("");
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [registration, setRegistration] = useState<{
    confirmationAccepted: boolean;
    newsletterConfirmationAccepted?: boolean;
    newsletterError?: { code: string; message: string };
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const target = useMemo(() => resolveTarget(targetDate), [targetDate]);
  const [remaining, setRemaining] = useState(() => Math.max(0, target - Date.now()));

  useEffect(() => {
    const update = () => setRemaining(Math.max(0, target - Date.now()));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [target]);

  const timeLeft = {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining % 86_400_000) / 3_600_000),
    minutes: Math.floor((remaining % 3_600_000) / 60_000),
    seconds: Math.floor((remaining % 60_000) / 1000),
  };

  const submitRegistration = async () => {
    const value = email.trim();
    if (!value || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      setRegistration(await onSubscribe(value, newsletterOptIn));
    } catch (err) {
      const code = err instanceof EdgeError ? err.code : "";
      // Le bouton « Réessayer » d'une inscription déjà enregistrée ne doit
      // jamais échouer en silence : chaque cas produit un message visible.
      if (code === "rate_limited") {
        setError("Trop de tentatives. Réessayez dans une minute.");
      } else if (code === "invalid_email" || code === "invalid_request") {
        setError("Vérifiez votre adresse e-mail.");
      } else if (code === "email_unavailable") {
        setError("L’envoi du message a échoué. Réessayez dans quelques instants.");
      } else if (code === "registration_unavailable" || code === "database_error" || code === "server_config" || code === "rate_unavailable") {
        setError("Le service est momentanément indisponible. Réessayez dans un instant.");
      } else {
        setError("Impossible de confirmer votre inscription. Réessayez.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={cn("bf-wl", className)}>
      <LightStreakBackground />

      <div className="bf-wl__inner">
        <nav className="bf-wl__nav" aria-label="Navigation de la liste d'attente">
          <div className="bf-wl__nav-pill">
            <span className="bf-wl__nav-mark" aria-hidden="true">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="bf-wl__nav-item bf-wl__nav-item--active" aria-current="page">
              Liste d'attente
            </span>
            {onEarlyAccess && (
              <button type="button" className="bf-wl__nav-item" onClick={onEarlyAccess}>
                Accès anticipé
              </button>
            )}
            {onAdminBeta && (
              <button type="button" className="bf-wl__nav-item" onClick={onAdminBeta}>
                Espace admin
              </button>
            )}
          </div>
        </nav>

        <section className="bf-wl__card" aria-labelledby="bf-wl-title">
          <div className="bf-wl__glow" aria-hidden="true" />

          <div className="bf-wl__content">
            {!registration ? (
              <>
                <div className="bf-wl__badge">
                  <span className="bf-wl__badge-dot" aria-hidden="true" />
                  Ouverture prochaine
                </div>

                <h1 id="bf-wl-title" className="bf-wl__title">
                  {title}
                </h1>
                <p className="bf-wl__description">{description}</p>
                <p className="bf-wl__store-line">Une boutique prête à vendre en 5 minutes.</p>

                <form onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  void submitRegistration();
                }} className="bf-wl__form">
                  <label className="sr-only" htmlFor="bf-wl-email">
                    Votre adresse e-mail
                  </label>
                  <Input
                    id="bf-wl-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="vous@exemple.com"
                    autoComplete="email"
                    required
                    className="bf-wl__input"
                  />
                  <Button type="submit" disabled={submitting} className="bf-wl__submit">
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <>
                        Être prévenu
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                  <label className="flex items-start gap-2 text-xs text-white/70 basis-full">
                    <input type="checkbox" checked={newsletterOptIn} onChange={(event) => setNewsletterOptIn(event.target.checked)} className="mt-0.5" />
                    Je souhaite aussi recevoir la newsletter BizFactory. Un e-mail distinct me permettra de confirmer ce choix. Désabonnement possible à tout moment.
                  </label>
                </form>

                {error && (
                  <p className="bf-wl__error" role="alert">
                    {error}
                  </p>
                )}

                <div className="bf-wl__timer" role="timer" aria-label="Temps restant avant l'ouverture">
                  <TimeUnit value={timeLeft.days} label="Jours" />
                  <span className="bf-wl__separator" aria-hidden="true">/</span>
                  <TimeUnit value={timeLeft.hours} label="Heures" />
                  <span className="bf-wl__separator" aria-hidden="true">/</span>
                  <TimeUnit value={timeLeft.minutes} label="Minutes" />
                  <span className="bf-wl__separator" aria-hidden="true">/</span>
                  <TimeUnit value={timeLeft.seconds} label="Secondes" />
                </div>
              </>
            ) : (
              <div className="bf-wl__success">
                <div className="bf-wl__success-icon">
                  <Check className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 id="bf-wl-title">Demande enregistrée.</h2>
                <div role="status">
                  <p>{registration.confirmationAccepted
                    ? "Si votre adresse n’est pas encore confirmée, cliquez sur le lien reçu par e-mail avant d’être prévenu à l’ouverture. Vérifiez aussi vos courriers indésirables."
                    : "Votre adresse est enregistrée, mais le lien de confirmation n’a pas pu être envoyé."}</p>
                  {newsletterOptIn && <p>{registration.newsletterConfirmationAccepted
                    ? "Pour la newsletter, confirmez aussi le lien reçu dans un e-mail séparé."
                    : registration.newsletterError?.message ??
                      "L’e-mail de confirmation de la newsletter n’a pas pu être envoyé. Vous pouvez réessayer."}</p>}
                </div>
                {(!registration.confirmationAccepted || (newsletterOptIn && !registration.newsletterConfirmationAccepted)) && (
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitRegistration()}
                    className="bf-wl__submit mt-3"
                  >
                    {submitting ? "Envoi en cours…" : "Réessayer l’envoi"}
                  </Button>
                )}
                {error && <p role="alert">{error}</p>}
              </div>
            )}

            {onEarlyAccess && (
              <div className="bf-wl__early-block">
                <button type="button" onClick={onEarlyAccess} className="bf-wl__early">
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Accès anticipé payant
                  <ArrowRight className="h-4 w-4 bf-wl__early-arrow" aria-hidden="true" />
                </button>
                <p className="bf-wl__early-note">
                  35 € une seule fois, puis -60 % sur les abonnements mensuels.
                </p>
              </div>
            )}

            {onAdminBeta && (
              <button type="button" onClick={onAdminBeta} className="bf-wl__beta">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {betaLabel}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
