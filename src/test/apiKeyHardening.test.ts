import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash, webcrypto } from "node:crypto";
import { resolve } from "node:path";

// jsdom n'expose pas toujours SubtleCrypto : on utilise l'implémentation Node
// uniquement pour les tests, le composant continue d'appeler crypto.subtle.
const browserCrypto = globalThis.crypto as Crypto | undefined;
if (browserCrypto && !browserCrypto.subtle) {
  Object.defineProperty(browserCrypto, "subtle", {
    value: webcrypto.subtle,
    configurable: true,
  });
} else if (!browserCrypto) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}

import {
  API_KEY_HASH_PREFIX,
  displayKeyFingerprint,
  hashApiKey,
  sha256Hex,
} from "../pages/dashboard/admin/tabs/ApiKeysTab";

const root = resolve(__dirname, "../..");
const source = readFileSync(
  resolve(root, "src/pages/dashboard/admin/tabs/ApiKeysTab.tsx"),
  "utf8",
);

describe("clés API — stockage et affichage", () => {
  it("produit un vrai SHA-256 (vérifié contre Node)", async () => {
    const value = "bizfactory-test-value";
    expect(await sha256Hex(value)).toBe(
      createHash("sha256").update(value).digest("hex"),
    );
  });

  it("ne stocke que l'empreinte préfixée, jamais le clair", async () => {
    const rawKey = `bf_live_${"a".repeat(48)}`;
    const stored = await hashApiKey(rawKey);

    expect(stored.startsWith(API_KEY_HASH_PREFIX)).toBe(true);
    expect(stored).toMatch(/^bf_hash_[0-9a-f]{64}$/);
    expect(stored).not.toContain(rawKey);
    // Le hachage est déterministe (comparaison côté serveur possible) et
    // sensible à la moindre modification de la clé.
    expect(await hashApiKey(rawKey)).toBe(stored);
    expect(await hashApiKey(`${rawKey}x`)).not.toBe(stored);
  });

  it("affiche une empreinte courte, jamais une clé en clair", () => {
    const stored = `bf_hash_${"a".repeat(64)}`;
    const fingerprint = displayKeyFingerprint(stored);

    expect(fingerprint).toBe("bf_hash_aaaaaaaa…");
    expect(fingerprint.length).toBeLessThan(stored.length);
    expect(fingerprint).not.toContain("a".repeat(16));
  });

  it("masque intégralement les clés historiques stockées en clair", () => {
    const legacy = `bf_live_${"0123456789abcdef".repeat(3)}`;
    const fingerprint = displayKeyFingerprint(legacy);

    expect(fingerprint).toContain("••••");
    expect(fingerprint).not.toContain(legacy);
    expect(fingerprint).not.toMatch(/bf_live_[0-9a-f]{12,}/);
    expect(displayKeyFingerprint("")).toBe("••••••••");
  });

  it("n'écrit pas le clair en base et ne l'affiche qu'une fois", () => {
    expect(source).toContain("const storedHash = await hashApiKey(rawKey)");
    expect(source).toContain("insert({ name: trimmed, key: storedHash");
    expect(source).toContain("setLastCreatedKey(rawKey)");
    expect(source).toContain("setLastCreatedKey(null)");
    expect(source).toContain("displayKeyFingerprint(k.key)");
    expect(source).not.toMatch(/\{k\.key\}/);
  });

  it("conserve la révocation des clés", () => {
    expect(source).toContain('.update({ enabled: false })');
    expect(source).toContain("handleRevoke");
  });
});
