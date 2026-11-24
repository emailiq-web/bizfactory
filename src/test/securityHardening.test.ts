import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { resolveAllowedRedirect, validateAliExpressUrl } from "../../supabase/functions/_shared/urlValidation";
import { packForAmountEur, planForAmountEur, resolveAmount } from "../../server/src/services/payments/catalog";

const root = resolve(__dirname, "../..");
const migration20 = readFileSync(resolve(root, "supabase/migrations/20_security_hardening.sql"), "utf8");

/** Base de données factice partagée par les tests de cloisonnement Ressel et de preuve 2FA. */
const db = vi.hoisted(() => {
  const state = {
    table: "",
    filters: [] as Array<[string, unknown]>,
    payload: null as Record<string, unknown> | null,
    mode: "" as string,
    one: { id: "row" } as Record<string, unknown> | null,
    readError: null as Error | null,
  };
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  builder.select = vi.fn(chain);
  builder.insert = vi.fn((payload: Record<string, unknown>) => {
    state.mode = "insert";
    state.payload = payload;
    return chain();
  });
  builder.update = vi.fn((payload: Record<string, unknown>) => {
    state.mode = "update";
    state.payload = payload;
    return chain();
  });
  builder.delete = vi.fn(() => {
    state.mode = "delete";
    return chain();
  });
  builder.eq = vi.fn((column: string, value: unknown) => {
    state.filters.push([column, value]);
    return chain();
  });
  builder.order = vi.fn(chain);
  builder.single = vi.fn(async () => ({ data: state.one, error: state.readError }));
  builder.maybeSingle = vi.fn(async () => ({ data: state.one, error: state.readError }));

  return {
    state,
    supabaseAdmin: {
      from: vi.fn((table: string) => {
        state.table = table;
        state.filters = [];
        state.payload = null;
        state.mode = "";
        return builder;
      }),
    },
  };
});

vi.mock("../../server/src/config/database.js", () => ({ supabaseAdmin: db.supabaseAdmin }));

import { resselService } from "../../server/src/services/ressel/index.js";
import { requireRecent2fa } from "../../server/src/middleware/requireRecent2fa.js";

beforeEach(() => {
  db.state.filters = [];
  db.state.payload = null;
  db.state.mode = "";
  db.state.one = { id: "row" };
  db.state.readError = null;
});

describe("ownership Ressel (service_role ne contourne pas l'identité)", () => {
  it("filtre sempre les lectures par user_id", async () => {
    await resselService.getOrder("order-1", "merchant-a");
    expect(db.state.filters).toEqual([
      ["id", "order-1"],
      ["user_id", "merchant-a"],
    ]);

    db.state.filters = [];
    await resselService.getProduct("product-1", "merchant-b");
    expect(db.state.filters).toEqual([
      ["id", "product-1"],
      ["user_id", "merchant-b"],
    ]);
  });

  it("impose user_id lors d'une création, même si le client l'a fourni", async () => {
    await resselService.createOrder("merchant-a", { user_id: "merchant-b", id: "forge", amount: 10 });
    expect(db.state.payload).toMatchObject({ user_id: "merchant-a", amount: 10 });
    expect(db.state.payload?.id).toBeUndefined();
  });

  it("ignore user_id et id lors d'une mise à jour et cible le propriétaire", async () => {
    await resselService.updateProduct("product-1", "merchant-a", { user_id: "merchant-b", id: "other", title: "OK" });
    expect(db.state.payload).toEqual({ title: "OK" });
    expect(db.state.filters).toEqual([
      ["id", "product-1"],
      ["user_id", "merchant-a"],
    ]);
  });

  it("refuse une mise à jour ne contenant que des champs privilégiés", async () => {
    await expect(resselService.updateOrder("order-1", "merchant-a", { user_id: "merchant-b" })).rejects.toThrow();
  });

  it("supprime uniquement la ressource du marchand connecté", async () => {
    await resselService.deleteOrder("order-1", "merchant-a");
    expect(db.state.mode).toBe("delete");
    expect(db.state.filters).toEqual([
      ["id", "order-1"],
      ["user_id", "merchant-a"],
    ]);
  });
});

describe("preuve 2FA récente (serveur)", () => {
  const run = () => {
    const next = vi.fn();
    const req = { userId: "admin-1" } as never;
    return { next, promise: requireRecent2fa(req, {} as never, next) };
  };

  it("accepte une preuve TOTP fraîche et activée", async () => {
    db.state.one = {
      totp_enabled: true,
      admin_verified_at: new Date(Date.now() - 60_000).toISOString(),
    };
    const { next, promise } = run();
    await promise;
    expect(next).toHaveBeenCalledWith();
  });

  it.each([
    ["aucune preuve", null],
    ["2FA désactivée", { totp_enabled: false, admin_verified_at: new Date().toISOString() }],
    ["preuve expirée", { totp_enabled: true, admin_verified_at: new Date(Date.now() - 16 * 60_000).toISOString() }],
    ["horodatage invalide", { totp_enabled: true, admin_verified_at: "pas-une-date" }],
  ])("refuse fermé : %s", async (_label, state) => {
    db.state.one = state as Record<string, unknown> | null;
    const { next, promise } = run();
    await promise;
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });

  it("refuse fermé si la lecture de l'état échoue", async () => {
    db.state.readError = new Error("db down");
    const { next, promise } = run();
    await promise;
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });
});

describe("catalogue de paiement serveur", () => {
  it("ne facture que les produits du catalogue (fail-closed)", () => {
    expect(resolveAmount("early_access", "early_access")).toBe(35);
    expect(resolveAmount("plan", "starter")).toBe(29);
    expect(resolveAmount("plan", "pro")).toBe(79);
    expect(resolveAmount("plan", "enterprise")).toBe(199);
    expect(resolveAmount("pack", "pack_fashion")).toBe(99);
    expect(() => resolveAmount("plan", "pack_fashion")).toThrow();
    expect(() => resolveAmount("plan", "__proto__")).toThrow();
    expect(() => resolveAmount("pack", "starter")).toThrow();
  });

  it("déduit les droits du montant réellement encaissé", () => {
    expect(planForAmountEur(29)).toBe("starter");
    expect(planForAmountEur(79)).toBe("pro");
    expect(planForAmountEur(199)).toBe("enterprise");
    expect(planForAmountEur(1)).toBeNull();
    expect(packForAmountEur(149)).toBe("pack_tech");
    expect(packForAmountEur(29)).toBeNull();
  });
});

describe("validation AliExpress (anti-SSRF)", () => {
  it("accepte uniquement une fiche produit HTTPS sur le bon hôte", () => {
    expect(validateAliExpressUrl("https://www.aliexpress.com/item/123456789.html")).toBe(
      "https://www.aliexpress.com/item/123456789.html",
    );
    expect(validateAliExpressUrl("https://fr.aliexpress.com/i/12345.html?x=1#frag")).toBe(
      "https://fr.aliexpress.com/i/12345.html",
    );
  });

  it.each([
    "http://www.aliexpress.com/item/123456789.html",
    "https://evil.tld/?x=aliexpress.com",
    "https://www.aliexpress.com.evil.tld/item/123456789.html",
    "https://www.aliexpress.com:8443/item/123456789.html",
    "https://www.aliexpress.com/search?q=phone",
    "https://www.aliexpress.com/item/12.html",
  ])("refuse %s", (url) => {
    expect(() => validateAliExpressUrl(url)).toThrow("Invalid AliExpress URL");
  });

  it("refuse les credentials même lorsqu'ils sont injectés dynamiquement", () => {
    const url = new URL("https://www.aliexpress.com/item/123456789.html");
    url.username = "someone";
    url.password = "not-a-real-secret";
    expect(() => validateAliExpressUrl(url.toString())).toThrow("Invalid AliExpress URL");
  });

  it("valide chaque redirection avant de la suivre", () => {
    const current = "https://www.aliexpress.com/item/123456789.html";
    expect(resolveAllowedRedirect("/item/987654321.html", current)).toBe(
      "https://www.aliexpress.com/item/987654321.html",
    );
    expect(resolveAllowedRedirect("https://fr.aliexpress.com/i/55555.html", current)).toBe(
      "https://fr.aliexpress.com/i/55555.html",
    );
  });

  it.each([
    "https://169.254.169.254/latest/meta-data",
    "https://127.0.0.1/item/123456789.html",
    "//internal.local/item/123456789.html",
    "http://www.aliexpress.com/item/123456789.html",
    "https://www.aliexpress.com.evil.tld/item/123456789.html",
    "https://www.aliexpress.com/search?q=phone",
    "javascript:alert(1)",
    "",
  ])("refuse la redirection %s", (location) => {
    expect(() => resolveAllowedRedirect(location, "https://www.aliexpress.com/item/123456789.html")).toThrow(
      "Invalid AliExpress redirect",
    );
  });
});

describe("offre gratuite délivrée côté serveur", () => {
  it("expose une RPC security definer liée à auth.uid() et non au navigateur", () => {
    expect(migration20).toMatch(/create or replace function public\.activate_free_plan\(\)/);
    expect(migration20).toMatch(/security definer/);
    expect(migration20).toMatch(/v_uid uuid := auth\.uid\(\)/);
    expect(migration20).toMatch(/grant execute on function public\.activate_free_plan\(\) to authenticated/);
    expect(migration20).toMatch(/revoke all on function public\.activate_free_plan\(\) from anon, public/);
  });

  it("ne modifie jamais profiles.role depuis le navigateur", () => {
    expect(migration20).toMatch(/admin_set_user_role/);
    expect(migration20).toMatch(/public\.is_admin\(\)/);
  });
});
