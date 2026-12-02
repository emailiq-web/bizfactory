import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "../..");
const read = (relative: string) => readFileSync(resolve(root, relative), "utf8");

describe("e-mails transactionnels — contrat serveur", () => {
  const templates = read("supabase/functions/_shared/emailTemplates.ts");
  const delivery = read("supabase/functions/_shared/emailDelivery.ts");
  const secure = read("supabase/functions/send-email-secure/index.ts");
  const alias = read("supabase/functions/send-email/index.ts");
  const receipt = read("supabase/functions/_shared/paymentReceipt.ts");
  const client = read("src/lib/email.ts");

  it("la liste blanche client exclut le reçu de paiement", () => {
    const operationsBlock = templates.slice(
      templates.indexOf("export const EMAIL_OPERATIONS"),
      templates.indexOf("export const INTERNAL_EMAIL_OPERATIONS"),
    );
    expect(operationsBlock).toContain('"email_confirmed"');
    expect(operationsBlock).not.toContain('"payment_receipt"');
    expect(templates).toContain('INTERNAL_EMAIL_OPERATIONS = [\n  "payment_receipt",\n]');
    expect(client).toContain("type ClientEmailOperation");
    expect(client).not.toContain("payment_receipt");
  });

  it("le navigateur n'envoie aucune donnée libre", () => {
    for (const source of [secure, alias]) {
      expect(source).toContain("z.enum([...EMAIL_OPERATIONS])");
      expect(source).toContain(").strict()");
      expect(source).not.toMatch(/\b(input|payload|body)\.(to|subject|html|body)\b/);
      expect(source).not.toContain("recipientEmail");
    }
    expect(client).toContain('invokeEdge<{ success: boolean; mock?: boolean }>("send-email-secure", { operation })');
    expect(client).not.toMatch(/\b(to|subject|html|recipient)\s*:/);
  });

  it("le destinataire des opérations self vient du JWT vérifié", () => {
    for (const source of [secure, alias]) {
      expect(source).toContain("const { userId, email, emailConfirmedAt, supabase } = await requireUser(req)");
      expect(source).toContain("emailConfirmed: Boolean(emailConfirmedAt)");
    }
    expect(templates).toContain(
      '(operation === "sign_up_welcome" || operation === "email_confirmed") &&\n    context.emailConfirmed !== true',
    );
    expect(templates).toContain('throw new HttpError(403, "email_not_verified"');
  });

  it("l'alerte admin exige le rôle lu dans profiles", () => {
    for (const source of [secure, alias]) {
      expect(source).toContain('operation === "admin_license_alert"');
      expect(source).toContain("isAdminProfile(supabase, userId)");
    }
    expect(templates).toContain('Deno.env.get("ADMIN_NOTIFICATION_EMAIL")');
    expect(templates).toContain('throw new HttpError(403, "forbidden"');
  });

  it("l'envoi est centralisé, idempotent et ne journalise pas le destinataire", () => {
    expect(delivery).toContain('"Idempotency-Key"');
    expect(delivery).toContain('throw new HttpError(503, "email_unavailable"');
    expect(delivery).toContain('typeof acknowledgement?.id !== "string"');
    expect(delivery).not.toMatch(/console\.(log|error)\([^\n]*(message\.to|apiKey|idempotencyKey)/);
    expect(delivery).not.toContain("Deno.env.get(\"RESEND_API_KEY\")?.slice");
    for (const source of [secure, alias]) {
      expect(source).toContain("const idempotencyKey = `bf-${operation}-${userId}-");
      expect(source).toContain("sendConfiguredEmail(operation, message, idempotencyKey)");
    }
  });

  it("le reçu n'est émis que par un webhook Stripe relu et vérifié", () => {
    expect(receipt).toContain("checkout.sessions.retrieve(fromEvent.id)");
    expect(receipt).toContain("paymentIntents.retrieve(fromEvent.id)");
    expect(receipt).toContain("session.payment_status !== \"paid\"");
    expect(receipt).toContain("session.livemode !== true");
    expect(receipt).toContain("fromEvent.livemode !== true");
    expect(receipt).toContain("pi.livemode !== true");
    expect(receipt).toContain("pi.status !== \"succeeded\"");
    expect(receipt).toContain("pi.amount_received !== pi.amount");
    expect(receipt).toContain("order.payment_status !== \"paid\"");
    expect(receipt).toContain("order.stripe_payment_id !== paymentId");
    expect(receipt).toContain("sendConfiguredEmail(\"payment_receipt\", message, idempotencyKey)");
    expect(receipt).toContain("`bf-payment-${await sha256Hex(reference)}`");
    for (const path of [
      "supabase/functions/stripe-webhook/index.ts",
      "supabase/functions/stripe-webhook-secure/index.ts",
    ]) {
      const source = read(path);
      expect(source).toContain("sendVerifiedPaymentReceipt(event, service, stripe)");
      expect(source).toContain("constructEventAsync(");
    }
  });
});
