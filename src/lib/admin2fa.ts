import { invokeEdge } from "./edge";

/**
 * Client de la vérification admin durcie.
 * Aucun secret, aucun code et aucun identifiant d'utilisateur ne sont
 * envoyés : l'identité est prise depuis le JWT par l'Edge Function.
 */

export interface AdminTotpStatus {
  enabled: boolean;
  emailVerified: boolean;
  /** Preuve TOTP récente (15 min), écrite uniquement par `verify-totp`. */
  verified: boolean;
}

export interface AdminTotpSetup {
  secret: string;
  otpauth: string;
}

export interface AdminActionResult {
  success: boolean;
  mock?: boolean;
  not_enabled?: boolean;
}

export function sendAdminVerifyCode(): Promise<AdminActionResult> {
  return invokeEdge<AdminActionResult>("admin-2fa-secure", { action: "send" });
}

export function verifyAdminEmailCode(code: string): Promise<AdminActionResult> {
  return invokeEdge<AdminActionResult>("admin-2fa-secure", { action: "verify-email", code });
}

export function getAdminTotpStatus(): Promise<AdminTotpStatus> {
  return invokeEdge<AdminTotpStatus>("admin-2fa-secure", { action: "status" });
}

export function setupAdminTotp(): Promise<AdminTotpSetup> {
  return invokeEdge<AdminTotpSetup>("admin-2fa-secure", { action: "setup" });
}

export function enableAdminTotp(token: string): Promise<AdminActionResult> {
  return invokeEdge<AdminActionResult>("admin-2fa-secure", { action: "enable", token });
}

export function disableAdminTotp(token: string): Promise<AdminActionResult> {
  return invokeEdge<AdminActionResult>("admin-2fa-secure", { action: "disable", token });
}

export function verifyAdminTotp(token: string): Promise<AdminActionResult> {
  return invokeEdge<AdminActionResult>("admin-2fa-secure", { action: "verify-totp", token });
}
