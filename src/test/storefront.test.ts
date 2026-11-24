import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = (relative: string) => resolve(process.cwd(), relative);
const read = (relative: string) => readFileSync(root(relative), "utf8");

describe("vitrine publique (StoreBySubdomain)", () => {
  const page = read("src/pages/StoreBySubdomain.tsx");

  it("ne dépend plus du backend custom ni d'un domaine codé en dur", () => {
    expect(page).not.toMatch(/lib\/api\/client|VITE_BACKEND_URL|api\.get/);
    expect(page).not.toMatch(/https?:\/\/[a-z0-9.-]*bizfactory/i);
    expect(page).toContain('from "../lib/storefront"');
  });

  it("passe par l'Edge Function publique avec repli RPC Supabase", () => {
    const helper = read("src/lib/storefront.ts");
    expect(helper).toContain('invokeEdge<Storefront>("storefront"');
    expect(helper).toContain('supabase.rpc("get_public_storefront"');
    expect(helper).not.toMatch(/VITE_BACKEND_URL|fetch\(/);
  });

  it("n'expose aucun secret dans l'allowlist de la RPC", () => {
    const sql = read("supabase/migrations/14_storefront.sql");
    expect(sql).toContain("get_public_storefront");
    for (const secret of ["s.password", "p.cost_price", "s.user_id", "s.total_revenue"]) {
      expect(sql).not.toContain(secret);
    }
    expect(sql).toContain("s.status = 'active'");
    expect(sql).toContain("p.status = 'active'");
  });

  it("valide le sous-domaine et applique une limite de fréquence côté serveur", () => {
    const fn = read("supabase/functions/storefront/index.ts");
    expect(fn).toMatch(/subdomain: z\.string\(\)\.regex/);
    expect(fn).toContain("consume_public_rate_limit");
    expect(fn).toContain("createServiceClient()");
    expect(fn).not.toMatch(/from\("stores"\)|from\("products"\)/);
  });
});
