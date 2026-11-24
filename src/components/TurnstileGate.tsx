import { forwardRef, useImperativeHandle, useRef } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { isCaptchaEnabled, TURNSTILE_SITE_KEY } from "../lib/authConfig";

interface TurnstileGateProps {
  onToken: (token: string) => void;
  onError?: (message: string) => void;
  className?: string;
  theme?: "light" | "dark";
}

/** Un token Turnstile est à usage unique : il faut pouvoir en demander un neuf. */
export interface TurnstileGateHandle {
  reset: () => void;
}

/**
 * Widget Turnstile affiché uniquement si VITE_TURNSTILE_SITE_KEY est défini.
 * Le token obtenu doit être transmis à Supabase, qui le vérifie avec la clé
 * secrète configurée dans le dashboard (Captcha protection). Aucune clé de
 * test n'est utilisée en repli : sans configuration, le captcha est absent.
 */
export const TurnstileGate = forwardRef<TurnstileGateHandle, TurnstileGateProps>(
  function TurnstileGate({ onToken, onError, className = "", theme = "dark" }, ref) {
    const widgetRef = useRef<TurnstileInstance | undefined>(undefined);

    useImperativeHandle(ref, () => ({
      reset() {
        // Le token déjà consommé par Supabase ne peut pas être réutilisé
        // (error code `timeout-or-duplicate`) : on invalide l'état local puis
        // on force le widget à générer un nouveau défi.
        onToken("");
        widgetRef.current?.reset();
      },
    }), [onToken]);

    if (!isCaptchaEnabled()) return null;

    return (
      <div className={`flex justify-center ${className}`}>
        <Turnstile
          ref={widgetRef}
          siteKey={TURNSTILE_SITE_KEY}
          onSuccess={onToken}
          onExpire={() => onToken("")}
          onError={() => onError?.("La vérification captcha a échoué")}
          options={{ theme }}
        />
      </div>
    );
  },
);
