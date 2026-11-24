import { useState, useEffect, useRef } from "react";
import { m, AnimatePresence } from "framer-motion";
import { Mail, Smartphone, Loader2, CheckCircle, X, AlertTriangle, Key } from "lucide-react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { GlassCard } from "./GlassCard";
import {
  getAdminTotpStatus,
  sendAdminVerifyCode,
  verifyAdminEmailCode,
  verifyAdminTotp,
} from "../lib/admin2fa";

interface AdminVerifyModalProps {
  open: boolean;
  email: string;
  onVerified: () => void;
  onCancel: () => void;
  /** Challenge direct pour une action sensible : TOTP seul, sans code e-mail. */
  totpOnly?: boolean;
}

type Step = "email-code" | "totp" | "success" | "error";

export function AdminVerifyModal({ open, email, onVerified, onCancel, totpOnly = false }: AdminVerifyModalProps) {
  const [step, setStep] = useState<Step>("email-code");
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [totpToken, setTotpToken] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const checkTotpStatus = async () => {
    try {
      // L'identité est prise depuis le JWT : aucun email n'est transmis.
      const status = await getAdminTotpStatus();
      setTotpEnabled(status.enabled);
      if (totpOnly && !status.enabled) {
        setError("Activez d'abord la 2FA dans l'onglet Sécurité.");
      }
    } catch {
      // Échec fermé : pas de TOTP présumé activé si le serveur ne répond pas.
      setTotpEnabled(false);
      if (totpOnly) setError("Statut 2FA indisponible : action refusée.");
    }
  };

  const sendCode = async () => {
    setSending(true);
    setError("");
    try {
      await sendAdminVerifyCode();
      setCountdown(60);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'envoyer le code");
    } finally {
      setSending(false);
    }
  };

  const verifyCode = async () => {
    const fullCode = code.join("");
    if (fullCode.length !== 6) return;
    setVerifying(true);
    setError("");
    try {
      const result = await verifyAdminEmailCode(fullCode);
      if (!result.success) throw new Error("Code invalide");
      if (totpEnabled) {
        setStep("totp");
      } else {
        setStep("success");
        setTimeout(onVerified, 1000);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Code invalide");
      setCode(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (open) {
      setStep(totpOnly ? "totp" : "email-code");
      setCode(["", "", "", "", "", ""]);
      setTotpToken("");
      setError("");
      setSending(false);
      setVerifying(false);
      if (!totpOnly) sendCode();
      checkTotpStatus();
    }
  }, [open, totpOnly]);

  useEffect(() => {
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(c => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  useEffect(() => {
    if (step === "email-code" && code.every(d => d !== "")) {
      verifyCode();
    }
  }, [code]);

  const verifyTotp = async () => {
    if (totpToken.length !== 6) return;
    if (totpOnly && !totpEnabled) {
      setError("Activez d'abord la 2FA dans l'onglet Sécurité.");
      return;
    }
    setVerifying(true);
    setError("");
    try {
      const result = await verifyAdminTotp(totpToken);
      if (!result.success) throw new Error("Code TOTP invalide");
      setStep("success");
      setTimeout(onVerified, 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Code TOTP invalide");
      setTotpToken("");
    } finally {
      setVerifying(false);
    }
  };

  const handleCodeChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return;
    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleCodeKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <m.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="w-full max-w-md"
          >
            <GlassCard className="p-8 relative overflow-hidden">
              {/* Close button */}
              <button
                onClick={onCancel}
                className="absolute top-4 right-4 text-foreground/50 hover:text-foreground/60 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Icon */}
              <div className="w-14 h-14 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-sky-500/20 to-blue-500/20 border border-sky-500/30 flex items-center justify-center">
                {step === "email-code" && <Mail className="w-7 h-7 text-sky-400" />}
                {step === "totp" && <Smartphone className="w-7 h-7 text-sky-400" />}
                {step === "success" && <CheckCircle className="w-7 h-7 text-green-400" />}
                {step === "error" && <AlertTriangle className="w-7 h-7 text-red-400" />}
              </div>

              <AnimatePresence mode="wait">
                {step === "email-code" && (
                  <m.div key="email" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <h2 className="font-grotesk text-xl font-bold text-foreground text-center mb-2">
                      Vérification administrateur
                    </h2>
                    <p className="text-sm text-foreground/50 text-center mb-6">
                      Un code à 6 chiffres a été envoyé à <strong className="text-foreground/80">{email}</strong>
                    </p>

                    <div className="flex justify-center gap-2 mb-6">
                      {code.map((digit, i) => (
                        <input
                          key={i}
                          ref={el => { inputRefs.current[i] = el; }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={e => handleCodeChange(i, e.target.value)}
                          onKeyDown={e => handleCodeKeyDown(i, e)}
                          className="w-11 h-12 text-center text-lg font-bold text-foreground bg-foreground/5 border border-foreground/10 rounded-lg focus:outline-none focus:border-sky-500/50 focus:ring-1 focus:ring-sky-500/30 transition-all"
                        />
                      ))}
                    </div>

                    {error && (
                      <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2 mb-4 text-center">{error}</p>
                    )}

                    {verifying && (
                      <div className="flex items-center justify-center gap-2 text-sm text-foreground/50 mb-4">
                        <Loader2 className="w-4 h-4 animate-spin" /> Vérification...
                      </div>
                    )}

                    <div className="text-center">
                      {countdown > 0 ? (
                        <button
                          disabled
                          className="text-xs text-foreground/50 cursor-not-allowed"
                        >
                          Renvoyer le code dans {countdown}s
                        </button>
                      ) : (
                        <button
                          onClick={sendCode}
                          disabled={sending}
                          className="text-xs text-sky-400 hover:text-sky-300 transition-colors"
                        >
                          {sending ? "Envoi..." : "Renvoyer le code"}
                        </button>
                      )}
                    </div>
                  </m.div>
                )}

                {step === "totp" && (
                  <m.div key="totp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <h2 className="font-grotesk text-xl font-bold text-foreground text-center mb-2">
                      Authentification à deux facteurs
                    </h2>
                    <p className="text-sm text-foreground/50 text-center mb-6">
                      Saisissez le code à 6 chiffres de votre application d'authentification
                    </p>

                    <div className="flex justify-center mb-6">
                      <Input
                        value={totpToken}
                        onChange={e => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                          setTotpToken(val);
                        }}
                        onKeyDown={e => e.key === "Enter" && verifyTotp()}
                        placeholder="000000"
                        className="w-48 text-center text-2xl tracking-[8px] font-mono text-foreground"
                        inputMode="numeric"
                      />
                    </div>

                    {error && (
                      <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2 mb-4 text-center">{error}</p>
                    )}

                    <Button
                      onClick={verifyTotp}
                      disabled={totpToken.length !== 6 || verifying}
                      className="w-full gap-2"
                    >
                      {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
                      Vérifier
                    </Button>
                  </m.div>
                )}

                {step === "success" && (
                  <m.div key="success" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="text-center">
                    <h2 className="font-grotesk text-xl font-bold text-foreground mb-2">
                      Vérifié avec succès !
                    </h2>
                    <p className="text-sm text-foreground/50 mb-4">
                      Accès administrateur confirmé. Redirection...
                    </p>
                    <Loader2 className="w-5 h-5 animate-spin text-sky-400 mx-auto" />
                  </m.div>
                )}
              </AnimatePresence>
            </GlassCard>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
