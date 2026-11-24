import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const rpcMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/supabase", () => ({
  supabase: { rpc: rpcMock },
}));

import { activateLicenseKey, activatePackKey, LicenseError } from "../lib/licenses";

describe("activateLicenseKey (RPC serveur)", () => {
  beforeEach(() => {
    rpcMock.mockReset();
  });

  it("normalise la clé et appelle uniquement le RPC", async () => {
    rpcMock.mockResolvedValue({
      data: { ok: true, key: "BF-ABC123-DEF456", plan: "pro", plan_label: "Pro", is_lifetime: false },
      error: null,
    });

    const result = await activateLicenseKey("  bf-abc123-def456  ");

    expect(rpcMock).toHaveBeenCalledWith("activate_license_key", { p_key: "BF-ABC123-DEF456" });
    expect(result.plan).toBe("pro");
    expect(result.ok).toBe(true);
  });

  it("mappe les codes d'erreur serveur sans exposer le message brut", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "license_already_used" } });

    await expect(activateLicenseKey("BF-ABC123-DEF456")).rejects.toMatchObject({
      name: "LicenseError",
      code: "license_already_used",
      message: "Cette clé a déjà été utilisée",
    });
  });

  it("utilise un message générique pour un code inconnu", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "some_internal_detail" } });

    await expect(activateLicenseKey("BF-ABC123-DEF456")).rejects.toBeInstanceOf(LicenseError);
    await expect(activateLicenseKey("BF-ABC123-DEF456")).rejects.toThrow("Activation impossible");
  });
});

describe("activatePackKey (RPC serveur dédié)", () => {
  beforeEach(() => {
    rpcMock.mockReset();
  });

  it("normalise la clé et appelle uniquement le RPC des packs", async () => {
    rpcMock.mockResolvedValue({
      data: { ok: true, key: "BF-FASHION-ABC123", plan: "fashion_empire", plan_label: "Fashion Empire Pro" },
      error: null,
    });

    const result = await activatePackKey("  bf-fashion-abc123  ");

    expect(rpcMock).toHaveBeenCalledWith("activate_pack_key", { p_key: "BF-FASHION-ABC123" });
    expect(result.plan_label).toBe("Fashion Empire Pro");
    expect(result.ok).toBe(true);
  });

  it("refuse une clé d'abonnement avec un message générique", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "invalid_pack_key" } });

    await expect(activatePackKey("BF-PRO-123456")).rejects.toMatchObject({
      name: "LicenseError",
      code: "invalid_pack_key",
      message: "Cette clé ne correspond pas à un pack",
    });
  });
});

describe("useActivateLicenseKey (côté client)", () => {
  const queries = readFileSync(resolve(process.cwd(), "src/lib/queries.ts"), "utf8");

  it("délègue l'activation au RPC et n'écrit plus dans les tables", () => {
    const start = queries.indexOf("export function useActivateLicenseKey()");
    const end = queries.indexOf("\nexport function", start + 1);
    const hook = queries.slice(start, end);

    expect(queries).toMatch(/import \{[^}]*\bactivateLicenseKey\b[^}]*\} from "\.\/licenses"/);
    expect(hook).toContain("mutationFn: async (key: string) => activateLicenseKey(key)");
    expect(hook).not.toContain('status: "activated"');
    expect(hook).not.toMatch(/\.from\("(license_keys|profiles)"\)\.(update|insert|delete)/);
  });

  it("ne laisse pas le navigateur énumérer les clés disponibles", () => {
    expect(queries).not.toContain("useValidateLicenseKey");
  });

  it("délègue l'activation d'un pack au RPC dédié sans écrire dans les tables", () => {
    const start = queries.indexOf("export function useActivatePack()");
    const end = queries.indexOf("\nexport function", start + 1);
    const hook = queries.slice(start, end);

    expect(queries).toMatch(/import \{[^}]*\bactivatePackKey\b[^}]*\} from "\.\/licenses"/);
    expect(hook).toContain("mutationFn: async (key: string) => activatePackKey(key)");
    expect(hook).not.toMatch(/\.from\("(license_keys|profiles)"\)\.(update|insert|delete)/);
  });

  it("génère les clés admin via RPC (hasard serveur), jamais dans le navigateur", () => {
    const start = queries.indexOf("export function useGenerateLicenseKey()");
    const end = queries.indexOf("\nexport function", start + 1);
    const hook = queries.slice(start, end);

    expect(hook).toContain('supabase.rpc("admin_generate_license_key"');
    expect(hook).not.toContain("Math.random");
    expect(hook).not.toMatch(/\.from\("license_keys"\)\.insert/);
  });
});

describe("révocation admin (RPC)", () => {
  const admin = readFileSync(resolve(process.cwd(), "src/pages/dashboard/Admin.tsx"), "utf8");

  it("révoque via RPC et n'écrit plus directement dans license_keys", () => {
    expect(admin).toContain('supabase.rpc("admin_revoke_license_key"');
    expect(admin).not.toMatch(/\.from\("license_keys"\)\.update/);
  });
});
