import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const rpcMock = vi.hoisted(() => vi.fn());
const fetchStorefrontMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/supabase", () => ({
  supabase: { rpc: rpcMock },
}));

vi.mock("../lib/storefront", () => ({
  fetchStorefront: fetchStorefrontMock,
}));

import {
  publishAndVerifyStore,
  pauseStoreCatalog,
  verifyPublicStore,
  publicStoreUrl,
  PublicationError,
} from "../lib/storePublication";

const STORE_ID = "11111111-1111-4111-8111-111111111111";
const PRODUCT_ID = "33333333-3333-4333-8333-333333333333";
const SUBDOMAIN = "maison-the";

function publishedPayload() {
  return {
    ok: true,
    store: { id: STORE_ID, name: "Maison Thé", subdomain: SUBDOMAIN, status: "active" },
    products: [{ id: PRODUCT_ID, status: "active" }],
    published_at: "2026-11-22T00:00:00.000Z",
  };
}

function publicStorefront() {
  return {
    store: { id: STORE_ID, name: "Maison Thé", subdomain: SUBDOMAIN, status: "active" },
    products: [{ id: PRODUCT_ID, name: "Thé vert", price: 12.5, status: "active" }],
  };
}

describe("publication vérifiée (vitrine BizFactory)", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    fetchStorefrontMock.mockReset();
  });

  it("passe par la RPC puis n'affiche un lien qu'après lecture publique confirmée", async () => {
    rpcMock.mockResolvedValue({ data: publishedPayload(), error: null });
    fetchStorefrontMock.mockResolvedValue(publicStorefront());

    const url = await publishAndVerifyStore(STORE_ID);

    expect(rpcMock).toHaveBeenCalledWith("publish_store_catalog", { p_store_id: STORE_ID });
    expect(fetchStorefrontMock).toHaveBeenCalledWith(SUBDOMAIN);
    expect(url).toBe(`${window.location.origin}/store/${STORE_ID}`);
  });

  it("refuse un faux succès quand la vitrine ne renvoie pas les produits publiés", async () => {
    rpcMock.mockResolvedValue({ data: publishedPayload(), error: null });
    fetchStorefrontMock.mockResolvedValue({
      store: { id: STORE_ID, subdomain: SUBDOMAIN, status: "active" },
      products: [],
    });

    await expect(publishAndVerifyStore(STORE_ID)).rejects.toMatchObject({
      name: "PublicationError",
      code: "verification_failed",
    });
  });

  it("refuse un faux succès quand la vitrine renvoie une autre boutique", async () => {
    rpcMock.mockResolvedValue({ data: publishedPayload(), error: null });
    fetchStorefrontMock.mockResolvedValue({
      ...publicStorefront(),
      store: { ...publicStorefront().store, id: "99999999-9999-4999-8999-999999999999" },
    });

    await expect(publishAndVerifyStore(STORE_ID)).rejects.toBeInstanceOf(PublicationError);
  });

  it("mappe une erreur RPC sans tenter de lecture publique", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "empty_catalog" } });

    await expect(publishAndVerifyStore(STORE_ID)).rejects.toMatchObject({
      name: "PublicationError",
      code: "empty_catalog",
      message: "Ajoutez au moins un produit avant de publier",
    });
    expect(fetchStorefrontMock).not.toHaveBeenCalled();
  });

  it("rejette un retour RPC incomplet comme échec de publication", async () => {
    rpcMock.mockResolvedValue({
      data: { ok: true, store: { id: STORE_ID, subdomain: SUBDOMAIN, status: "draft" }, products: [] },
      error: null,
    });

    await expect(publishAndVerifyStore(STORE_ID)).rejects.toMatchObject({
      code: "publication_not_verified",
    });
    expect(fetchStorefrontMock).not.toHaveBeenCalled();
  });

  it("n'expose pas le message d'erreur brut du serveur", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "permission denied for table stores" } });

    await expect(publishAndVerifyStore(STORE_ID)).rejects.toMatchObject({
      code: "publish_failed",
      message: "Publication impossible, réessayez",
    });
  });

  it("ne fabrique aucun domaine : le lien vient de l'origine courante", () => {
    expect(publicStoreUrl(STORE_ID, "http://localhost:5173")).toBe(
      `http://localhost:5173/store/${STORE_ID}`,
    );
    expect(publicStoreUrl(STORE_ID, "https://boutique.example/")).toBe(
      `https://boutique.example/store/${STORE_ID}`,
    );
  });

  it("vérifie la vitrine en lecture seule sans réécrire le catalogue", async () => {
    fetchStorefrontMock.mockResolvedValue(publicStorefront());

    const url = await verifyPublicStore(STORE_ID, SUBDOMAIN);

    expect(url).toBe(`${window.location.origin}/store/${STORE_ID}`);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("met en pause via la RPC et valide le retour serveur", async () => {
    rpcMock.mockResolvedValue({
      data: { ok: true, store: { id: STORE_ID, status: "paused" } },
      error: null,
    });

    await pauseStoreCatalog(STORE_ID);

    expect(rpcMock).toHaveBeenCalledWith("pause_store_catalog", { p_store_id: STORE_ID });
  });
});

const root = (relative: string) => resolve(process.cwd(), relative);
const read = (relative: string) => readFileSync(root(relative), "utf8");

describe("aucun succès de publication ou de déploiement fabriqué", () => {
  it("le client de publication n'écrit pas dans les tables et n'invente pas de domaine", () => {
    const code = read("src/lib/storePublication.ts");
    expect(code).not.toContain('.from("stores")');
    expect(code).not.toContain('.from("products")');
    expect(code).not.toMatch(/https?:\/\/[a-z0-9.-]*bizfactory/i);
    expect(code).not.toContain("vercel.app");
    expect(code).toContain("fetchStorefront");
  });

  it("l'ancien useDeployStore et son URL bizfactory.ai ont disparu", () => {
    const queries = read("src/lib/queries.ts");
    expect(queries).not.toContain("useDeployStore");
    expect(queries).not.toContain("bizfactory.ai");
    expect(queries).not.toContain('deploy_status: "deployed"');
    expect(queries).toContain("usePublishStore");
  });

  it("les assistants et MesLicences n'affichent plus de lien de déploiement non vérifié", () => {
    for (const file of [
      "src/pages/dashboard/AIGenerator.tsx",
      "src/pages/dashboard/AIBuilder.tsx",
      "src/pages/dashboard/MyStore.tsx",
    ]) {
      const code = read(file);
      expect(code).not.toContain("deploy_status");
      expect(code).not.toMatch(/https:\/\/\$\{[^}]*\}\.bizfactory\.ai/);
    }
    // Les assistants publient directement via le client vérifié.
    for (const file of [
      "src/pages/dashboard/AIGenerator.tsx",
      "src/pages/dashboard/AIBuilder.tsx",
    ]) {
      expect(read(file)).toContain("publishAndVerifyStore");
    }
    // MyStore passe par le hook (qui appelle publishAndVerifyStore) et relit
    // la vitrine au rechargement : aucun lien n'est affiché sans vérification.
    const myStore = read("src/pages/dashboard/MyStore.tsx");
    expect(myStore).toContain("usePublishStore");
    expect(myStore).toContain("verifyPublicStore");
  });

  it("le chemin Vercel n'utilise ni mock ni URL fabriquée et exige le statut ready", () => {
    const code = read("src/lib/deploy/vercel.ts");
    expect(code).not.toContain("isMockMode");
    expect(code).not.toContain("mockDeploy");
    expect(code).not.toContain(".vercel.app");
    expect(code).toContain("getDeploymentStatus");
    expect(code).toContain('status === "ready"');
    expect(code).toContain("deployAndVerify");
  });

  it("la fonction builder-deploy ne replie pas sur une URL vercel.app", () => {
    const fn = read("supabase/functions/builder-deploy/index.ts");
    expect(fn).not.toContain(".vercel.app`");
    expect(fn).not.toContain("result.alias");
    expect(fn).toContain("readyState");
    expect(fn).toContain("action: z.literal(\"status\"), id:");
  });

  it("le store du builder n'annonce un succès qu'après vérification", () => {
    const store = read("src/stores/builderStore.ts");
    expect(store).toContain("deployAndVerify");
    expect(store).not.toContain("deployProject");
    expect(store).toContain("deployStatus: \"success\"");
  });
});

describe("publication — produits archivés préservés", () => {
  const publicationSql = () => read("supabase/migrations/17_store_publication.sql");

  it("ne compte que les produits publiable (hors archivés)", () => {
    expect(publicationSql()).toMatch(
      /select count\(\*\) into v_total\s+from public\.products\s+where store_id = p_store_id and status <> 'archived';/i,
    );
  });

  it("ne valide pas le prix ou le stock d'un produit archivé", () => {
    const validation = publicationSql().match(
      /if exists \([\s\S]*?price is null[\s\S]*?\) then\s+raise exception 'invalid_catalog';/i,
    );
    expect(validation).not.toBeNull();
    expect(validation?.[0]).toContain("status <> 'archived'");
  });

  it("n'active que les produits non archivés", () => {
    const sql = publicationSql();
    expect(sql).toMatch(
      /update public\.products\s+set status = 'active'\s+where store_id = p_store_id and status <> 'archived';/i,
    );
    // L'ancienne écriture réactivait chaque produit du store, y compris archivé.
    expect(sql).not.toMatch(/set status = 'active'\s+where store_id = p_store_id;/i);
  });

  it("les archivés restent exclus du catalogue renvoyé", () => {
    const returned = publicationSql().match(
      /from public\.products p\s+where p\.store_id = p_store_id and p\.status = 'active'/i,
    );
    expect(returned).not.toBeNull();
  });
});
