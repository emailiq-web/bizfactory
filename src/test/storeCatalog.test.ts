import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const rpcMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/supabase", () => ({
  supabase: { rpc: rpcMock },
}));

import {
  saveStoreCatalog,
  updateCatalogProductDraft,
  stableIdempotencyKey,
  CatalogError,
  type CatalogStoreInput,
  type CatalogProductInput,
} from "../lib/storeCatalog";

const store: CatalogStoreInput = {
  name: "Maison Thé",
  tagline: "Des feuilles, des gestes",
  niche: "Food",
};
const products: CatalogProductInput[] = [
  { name: "Thé vert", price: 12.5, stock: 3 },
  { name: "Thé noir", price: 11, stock: 0 },
];
const STORE_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const PRODUCT_IDS = [
  "33333333-3333-4333-8333-333333333333",
  "44444444-4444-4444-8444-444444444444",
];

function savedPayload() {
  return {
    ok: true,
    reused: false,
    store: { ...store, id: STORE_ID, user_id: USER_ID, subdomain: "maison-the", status: "draft" },
    products: products.map((p, i) => ({ ...p, id: PRODUCT_IDS[i], store_id: STORE_ID, status: "draft" })),
  };
}

describe("saveStoreCatalog (RPC atomique)", () => {
  beforeEach(() => rpcMock.mockReset());

  it("transmet un Id avant toute écriture et une clé stable", async () => {
    rpcMock.mockResolvedValue({ data: savedPayload(), error: null });

    await saveStoreCatalog(store, products);

    const [name, args] = rpcMock.mock.calls[0];
    expect(name).toBe("save_store_catalog");
    expect(args.p_store).toEqual(store);
    expect(args.p_products).toEqual(products);
    expect(args.p_idempotency_key).toBe(stableIdempotencyKey(store, products));
  });

  it("la clé d'idempotence est stable pour un même brief et change avec le brief", () => {
    expect(stableIdempotencyKey(store, products)).toBe(
      stableIdempotencyKey({ ...store }, products.map((p) => ({ ...p }))),
    );
    expect(stableIdempotencyKey(store, products)).not.toBe(
      stableIdempotencyKey({ ...store, name: "Autre boutique" }, products),
    );
    expect(stableIdempotencyKey(store, products)).not.toBe(
      stableIdempotencyKey(store, [{ ...products[0], price: 99 }]),
    );
  });

  it("ne renvoie que le catalogue réellement sauvegardé par la base", async () => {
    const payload = savedPayload();
    rpcMock.mockResolvedValue({ data: payload, error: null });

    const result = await saveStoreCatalog(store, products);

    expect(result.store.id).toBe(STORE_ID);
    expect(result.products.map((p) => p.id)).toEqual(PRODUCT_IDS);
    expect(result.products.every((p) => p.store_id === STORE_ID)).toBe(true);
    expect(result.store.status).toBe("draft");
  });

  it("propage l'erreur d'insertion produit sans succès factice", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "invalid_catalog" } });

    await expect(saveStoreCatalog(store, products)).rejects.toMatchObject({
      name: "CatalogError",
      code: "invalid_catalog",
      message: "Les informations de la boutique ou des produits sont incomplètes",
    });
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });

  it("rejette une réponse incomplète comme échec d'enregistrement", async () => {
    rpcMock.mockResolvedValue({
      data: { ok: true, store: { ...store, id: "gen_store_123", user_id: USER_ID }, products: [{ name: "Thé vert" }] },
      error: null,
    });

    await expect(saveStoreCatalog(store, products)).rejects.toBeInstanceOf(CatalogError);
  });

  it("mappe une erreur serveur inconnue sans exposer le message brut", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "permission denied for table products" } });

    await expect(saveStoreCatalog(store, products)).rejects.toMatchObject({
      code: "save_failed",
      message: "Enregistrement impossible, réessayez",
    });
  });

  it("met à jour seulement un brouillon possédé par le vendeur", async () => {
    rpcMock.mockResolvedValue({
      data: { ok: true, product: { ...products[0], id: PRODUCT_IDS[0], store_id: STORE_ID, status: "draft", price: 15, stock: 2 } },
      error: null,
    });

    const updated = await updateCatalogProductDraft(PRODUCT_IDS[0], 15, 2);

    expect(rpcMock).toHaveBeenCalledWith("update_catalog_product_draft", {
      p_product_id: PRODUCT_IDS[0],
      p_price: 15,
      p_stock: 2,
    });
    expect(updated.price).toBe(15);
  });
});

describe("aucune écriture directe dans les assistants", () => {
  const files = [
    "src/pages/dashboard/AIGenerator.tsx",
    "src/pages/dashboard/AIBuilder.tsx",
  ];

  for (const file of files) {
    it(`${file} passe par la RPC et n'écrit plus côté navigateur`, () => {
      const code = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(code).toContain("saveStoreCatalog(");
      expect(code).not.toContain('.from("stores")');
      expect(code).not.toContain('.from("products")');
      expect(code).not.toContain("gen_store_");
      expect(code).not.toContain("gen_${generateId()}");
      expect(code).not.toContain("stock: 100");
    });
  }
});
