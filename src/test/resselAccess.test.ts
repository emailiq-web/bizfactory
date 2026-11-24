import { describe, expect, it } from "vitest";
import { canAccessRessel, resselCacheKey } from "../lib/resselAccess";

describe("accès Ressel — source d'autorité", () => {
  it("autorise admin et ressel depuis profiles.role", () => {
    expect(canAccessRessel({ id: "1", role: "admin" })).toBe(true);
    expect(canAccessRessel({ id: "2", role: "ressel" })).toBe(true);
  });

  it("refuse les autres rôles, l'absence de rôle et l'absence d'utilisateur", () => {
    expect(canAccessRessel({ id: "3", role: "free" })).toBe(false);
    expect(canAccessRessel({ id: "4", role: "user" })).toBe(false);
    expect(canAccessRessel({ id: "5" })).toBe(false);
    expect(canAccessRessel(null)).toBe(false);
    expect(canAccessRessel(undefined)).toBe(false);
  });

  it("ne déduit jamais le droit du plan d'abonnement ou de la licence", () => {
    // Le plan marketing et la licence globale ne sont pas la source d'autorité
    // du module Ressel : seul profiles.role compte.
    expect(canAccessRessel({ id: "6", role: "free", license_active: true } as any)).toBe(false);
    expect(canAccessRessel({ id: "7", role: "ressel", license_active: false } as any)).toBe(true);
  });
});

describe("cloisonnement du cache par marchand", () => {
  it("préfixe chaque clé par l'identifiant du marchand connecté", () => {
    expect(resselCacheKey("merchant-a", ["ressel", "stats"])).toEqual(["ressel", "merchant-a", "stats"]);
    expect(resselCacheKey("merchant-b", ["ressel", "stats"])).toEqual(["ressel", "merchant-b", "stats"]);
  });

  it("deux comptes distincts ne partagent jamais la même clé", () => {
    const a = resselCacheKey("merchant-a", ["ressel", "products"]);
    const b = resselCacheKey("merchant-b", ["ressel", "products"]);
    expect(a).not.toEqual(b);
  });

  it("utilise un préfixe explicite pour les requêtes avant connexion", () => {
    expect(resselCacheKey(null, ["ressel", "orders"])).toEqual(["ressel", "anonymous", "orders"]);
  });
});
