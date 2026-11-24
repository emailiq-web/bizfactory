import { describe, it, expect, beforeEach } from "vitest";
import { getCsrfToken } from "../lib/api/client";

describe("CSRF protection", () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = "bf_csrf=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  });

  it("génère un token CSRF unique", () => {
    const token1 = getCsrfToken();
    const token2 = getCsrfToken();
    expect(token1).toBe(token2);
    expect(token1).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("stocke le token dans localStorage et cookie", () => {
    const token = getCsrfToken();
    expect(localStorage.getItem("bf_csrf")).toBe(token);
    expect(document.cookie).toContain(`bf_csrf=${token}`);
  });
});

describe("Chiffrement localStorage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("chiffre et déchiffre correctement une valeur", async () => {
    const { encryptLocal, decryptLocal } = await import("../lib/crypto-local");
    const original = "secret_access_token_12345";
    const encrypted = await encryptLocal(original);
    expect(encrypted).not.toBe(original);
    expect(localStorage.getItem("bf_enc_key")).toBeDefined();
    const decrypted = await decryptLocal(encrypted);
    expect(decrypted).toBe(original);
  });

  it("retourne null pour une valeur invalide", async () => {
    const { decryptLocal } = await import("../lib/crypto-local");
    const result = await decryptLocal("invalid_encrypted_data");
    expect(result).toBeNull();
  });

  it("les données chiffrées ne sont pas lisibles en clair dans localStorage", async () => {
    const { encryptLocal } = await import("../lib/crypto-local");
    await encryptLocal("my_secret_token");
    const encKey = localStorage.getItem("bf_enc_key");
    expect(encKey).toBeDefined();
    // Vérifier que le token n'apparaît pas en clair dans localStorage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const val = localStorage.getItem(key!);
      expect(val).not.toContain("my_secret_token");
    }
  });
});
