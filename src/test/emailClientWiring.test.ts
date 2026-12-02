import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

/**
 * Preuve statique du câblage des e-mails applicatifs.
 *
 * Chaque assertion échouait avant ce point (sendTransactionalEmail n'avait
 * aucun appelant) : elles constituent la preuve que le câblage est bien
 * présent, sans jamais exécuter d'envoi réel depuis les tests.
 */
describe("câblage client des e-mails transactionnels", () => {
  const email = read("src/lib/email.ts");
  const activation = read("src/pages/LicenseActivation.tsx");
  const auth = read("src/context/AuthContext.tsx");
  const forgot = read("src/pages/ForgotPassword.tsx");
  const routes = read("src/App.tsx");

  it("expose un déclencheur fire-and-forget sans donnée libre", () => {
    expect(email).toContain("export function requestTransactionalEmail");
    expect(email).toContain("void sendTransactionalEmail(operation)");
    expect(email).not.toContain("payment_receipt");
    expect(email).not.toMatch(/\b(to|subject|html|recipient)\s*:/);
  });

  it("envoie license_activated après une activation réussie uniquement", () => {
    expect(activation).toContain('requestTransactionalEmail("license_activated")');
    expect(activation.match(/requestTransactionalEmail\("license_activated"\)/g)?.length).toBe(2);
    // L'e-mail suit l'appel RPC atomique : il ne précède jamais l'activation.
    expect(activation.indexOf("await activateKey(")).toBeLessThan(
      activation.indexOf('requestTransactionalEmail("license_activated")'),
    );
  });

  it("envoie email_confirmed sur la transition réelle vers un email confirmé", () => {
    expect(auth).toContain('requestTransactionalEmail("email_confirmed")');
    expect(auth).toContain("confirmedUsersRef");
    expect(auth).toContain("email_confirmed_at");
    expect(auth).toContain("if (confirmed && !confirmedUsersRef.current.has(userId))");
    expect(auth).toContain('event !== "INITIAL_SESSION"');
    expect(auth).toContain("consumePendingConfirmation(userId)");
    // La session restaurée amorce la mémoire sans déclencher d'e-mail.
    expect(auth).toContain("if (session.user.email_confirmed_at) {\n            confirmedUsersRef.current.add(session.user.id);\n          }");
  });

  it("aucune visite de route ni mot de passe oublié ne déclenche d'e-mail applicatif", () => {
    expect(forgot).not.toContain("requestTransactionalEmail");
    expect(forgot).not.toContain("sendTransactionalEmail");
    expect(routes).not.toMatch(/path=["']\/?verify-email["']/);
    expect(auth).not.toContain("location.pathname");
  });
});
