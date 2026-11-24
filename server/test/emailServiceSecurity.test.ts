// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    RESEND_API_KEY: "re_factice_pas_un_secret",
    FROM_EMAIL: "BizFactory <onboarding@bizfactory.fr>",
    ADMIN_NOTIFICATION_EMAIL: "admin@bizfactory.fr",
  } as Record<string, string | undefined>,
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("../src/config/env.js", () => ({ env: mocks.env }));
vi.mock("../src/utils/logger.js", () => ({
  logger: { warn: mocks.warn, error: mocks.error, info: mocks.info },
}));

const { emailService, NODE_EMAIL_OPERATIONS } = await import("../src/services/email.service.js");

const USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_EMAIL = "client@example.com";

const baseContext = () => ({
  email: USER_EMAIL,
  userId: USER_ID,
  emailConfirmed: true,
  reference: "BF-TEST-123",
  productLabel: "pack_fashion",
});

interface FetchOptions {
  body?: string;
  headers?: Record<string, string>;
}

interface SentEmail {
  from: string;
  to: string[];
  subject: string;
  html: string;
}

function fetchOptions(index = 0): FetchOptions {
  const call = mocks.fetch.mock.calls[index];
  return (call?.[1] ?? {}) as FetchOptions;
}

function sentBody(index = 0): SentEmail {
  return JSON.parse(String(fetchOptions(index).body ?? "{}")) as SentEmail;
}

function sentHeaders(index = 0): Record<string, string> {
  return fetchOptions(index).headers ?? {};
}

describe("service e-mail Node — même contrat que les Edge Functions", () => {
  beforeEach(() => {
    mocks.env.RESEND_API_KEY = "re_factice_pas_un_secret";
    mocks.env.FROM_EMAIL = "BizFactory <onboarding@bizfactory.fr>";
    mocks.env.ADMIN_NOTIFICATION_EMAIL = "admin@bizfactory.fr";
    mocks.warn.mockClear();
    mocks.error.mockClear();
    mocks.info.mockClear();
    mocks.fetch.mockReset();
    mocks.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: "msg_test" }) });
    vi.stubGlobal("fetch", mocks.fetch);
  });

  it("expose la liste blanche client sans opération interne", () => {
    expect(NODE_EMAIL_OPERATIONS).toEqual([
      "license_activated",
      "license_expiring",
      "admin_license_alert",
      "sign_in_notice",
      "sign_up_welcome",
      "email_confirmed",
    ]);
    expect(NODE_EMAIL_OPERATIONS).not.toContain("payment_receipt");
  });

  it("refuse une opération inconnue avant tout appel réseau", async () => {
    await expect(emailService.send("payment_receipt", baseContext())).rejects.toMatchObject({
      code: "invalid_operation",
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("exige une confirmation Supabase pour welcome et email_confirmed", async () => {
    for (const operation of ["sign_up_welcome", "email_confirmed"] as const) {
      await expect(
        emailService.send(operation, { ...baseContext(), emailConfirmed: false }),
      ).rejects.toMatchObject({ code: "email_not_verified" });
    }
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("rejette un destinataire invalide ou absent", async () => {
    await expect(
      emailService.send("license_activated", { ...baseContext(), email: "invalide" }),
    ).rejects.toMatchObject({ code: "email_missing" });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("rejette un détail injectionné au lieu de l'interpoler", async () => {
    await expect(
      emailService.send("license_activated", {
        ...baseContext(),
        reference: "<script>alert(1)</script>",
      }),
    ).rejects.toMatchObject({ code: "invalid_email_context" });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("envoie un contenu figé avec clé d'idempotence déterministe", async () => {
    await emailService.send("license_activated", baseContext());
    await emailService.send("license_activated", baseContext());

    const first = sentBody(0);
    const second = sentBody(1);
    expect(first.from).toBe("BizFactory <onboarding@bizfactory.fr>");
    expect(first.to).toEqual([USER_EMAIL]);
    expect(first.subject).toBe("BizFactory — licence activée");
    expect(first.html).toContain("Référence : BF-TEST-123.");
    expect(first.html).toContain("Pack : pack_fashion.");
    expect(first.html).not.toContain("<script>");
    expect(second).toEqual(first);
    expect(sentHeaders(0)["Idempotency-Key"]).toMatch(/^bf-node-license_activated-/);
    expect(sentHeaders(0)["Idempotency-Key"]).toContain(USER_ID);
    expect(sentHeaders(0)["Idempotency-Key"]).toBe(sentHeaders(1)["Idempotency-Key"]);
  });

  it("n'autorise l'alerte admin que pour un administrateur prouvé", async () => {
    await expect(
      emailService.send("admin_license_alert", { ...baseContext(), isAdmin: false }),
    ).rejects.toMatchObject({ code: "forbidden" });

    await emailService.send("admin_license_alert", { ...baseContext(), isAdmin: true });
    expect(sentBody().to).toEqual(["admin@bizfactory.fr"]);
  });

  it("échoue fermé sans expéditeur vérifié", async () => {
    mocks.env.FROM_EMAIL = "";
    await expect(emailService.send("license_activated", baseContext())).rejects.toMatchObject({
      code: "email_unavailable",
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("simule sans clé API et ne journalise pas le destinataire", async () => {
    mocks.env.RESEND_API_KEY = "";
    await expect(emailService.send("license_activated", baseContext())).resolves.toMatchObject({
      mock: true,
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.warn.mock.calls.flat().join(" ")).not.toContain(USER_EMAIL);
  });

  it("ne journalise ni adresse ni corps d'erreur Resend", async () => {
    mocks.fetch.mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({}) });
    await expect(emailService.send("license_activated", baseContext())).rejects.toThrow(
      "Envoi indisponible",
    );
    const logs = [...mocks.error.mock.calls, ...mocks.info.mock.calls, ...mocks.warn.mock.calls]
      .flat()
      .join(" ");
    expect(logs).toContain("403");
    expect(logs).not.toContain(USER_EMAIL);
    expect(logs).not.toContain("re_factice_pas_un_secret");
  });
});
