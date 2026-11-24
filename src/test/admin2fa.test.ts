import { describe, it, expect, vi, beforeEach } from "vitest";

const invokeMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/supabase", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

import {
  sendAdminVerifyCode,
  verifyAdminEmailCode,
  getAdminTotpStatus,
  setupAdminTotp,
  enableAdminTotp,
  disableAdminTotp,
  verifyAdminTotp,
} from "../lib/admin2fa";

describe("admin2fa client (identité serveur)", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockResolvedValue({ data: { success: true }, error: null });
  });

  it("n'envoie jamais d'email ni d'userId au serveur", async () => {
    await sendAdminVerifyCode();
    expect(invokeMock).toHaveBeenCalledWith("admin-2fa-secure", {
      body: { action: "send" },
    });
    const serialized = JSON.stringify(invokeMock.mock.calls[0][1]);
    expect(serialized).not.toMatch(/email|userId/i);
  });

  it("transmet uniquement l'action et le code / token saisi", async () => {
    await verifyAdminEmailCode("123456");
    await getAdminTotpStatus();
    await setupAdminTotp();
    await enableAdminTotp("654321");
    await disableAdminTotp("111111");
    await verifyAdminTotp("222222");

    expect(invokeMock.mock.calls.map((c) => c[1].body)).toEqual([
      { action: "verify-email", code: "123456" },
      { action: "status" },
      { action: "setup" },
      { action: "enable", token: "654321" },
      { action: "disable", token: "111111" },
      { action: "verify-totp", token: "222222" },
    ]);
  });
});
