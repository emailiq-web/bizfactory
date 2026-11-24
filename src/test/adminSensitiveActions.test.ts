import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "../..");
const read = (relative: string) => readFileSync(resolve(root, relative), "utf8");

describe("gardes des actions administratives sensibles", () => {
  const admin = read("src/pages/dashboard/Admin.tsx");

  it("centralise confirmation, re-vérification 2FA et preuve TOTP", () => {
    expect(admin).toContain("AdminSensitiveConfirm");
    expect(admin).toContain("requestSensitiveAction");
    expect(admin).toContain("executeConfirmedAction");
    // Une preuve ancienne ne suffit jamais : l'état est relu à chaque action.
    const gate = admin.slice(admin.indexOf("const executeConfirmedAction"), admin.indexOf("const changeUserPlan"));
    expect(gate).toContain("getAdminTotpStatus()");
    expect(gate).toContain("status.enabled");
    expect(gate).toContain("status.verified");
    const proofModal = admin.slice(admin.indexOf("<AdminVerifyModal"));
    expect(proofModal).toContain("totpOnly");
  });

  it("exécute chaque action sensible par une RPC ou une suppression protégée", () => {
    expect(admin).toContain('supabase.rpc("admin_set_user_role"');
    expect(admin).toContain('supabase.rpc("admin_revoke_license_key"');
    expect(admin).toContain("setLicenses(prev)"); // rollback optimiste licence
    expect(admin).toContain('from("activity_logs").delete()');
    expect(admin).toContain('from("webhook_logs").delete()');
  });

  it("ne laisse aucune suppression directe dans les onglets journaux", () => {
    const logs = read("src/pages/dashboard/admin/tabs/LogsTab.tsx");
    const webhooks = read("src/pages/dashboard/admin/tabs/WebhooksTab.tsx");
    for (const source of [logs, webhooks]) {
      expect(source).toContain("requestSensitiveAction");
      expect(source).not.toContain(".delete()");
    }
  });

  it("route la révocation de licence par le garde central", () => {
    const licenses = read("src/pages/dashboard/admin/tabs/LicensesTab.tsx");
    expect(licenses).toContain("revokeLicense(lic.id)");
    expect(licenses).not.toContain("admin_revoke_license_key");
  });

  it("n'expose aucune clé IA dans les variables de build du front", () => {
    const forbidden = [
      "VITE_OPENAI_API_KEY",
      "VITE_RESEND_API_KEY",
      "VITE_RAPIDAPI_KEY",
      "VITE_VERCEL_TOKEN",
      "VITE_E2B_API_KEY",
    ];
    for (const variable of forbidden) {
      expect(admin).not.toContain(variable);
      expect(read("src/lib/adminInsights.ts")).not.toContain(variable);
    }
    expect(read("src/lib/adminInsights.ts")).not.toContain("fetch(");
  });
});
