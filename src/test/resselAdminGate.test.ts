import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "../..");
const source = readFileSync(
  resolve(root, "src/pages/ressel/ResselAdmin.tsx"),
  "utf8",
);

describe("ResselAdmin — autorité du rôle", () => {
  it("lit le rôle exclusivement depuis useAuth (profiles)", () => {
    expect(source).toContain("const { user, isLoading } = useAuth();");
    expect(source).toContain('const isAdmin = user?.role === "admin";');
    expect(source).toContain("if (!isAdmin)");
  });

  it("ne prend jamais d'autorité dans user_metadata ni dans un getUser local", () => {
    expect(source).not.toContain("user_metadata");
    expect(source).not.toContain("supabase.auth.getUser");
    expect(source).not.toContain("setIsAdmin");
  });

  it("évalue le gate avant tout rendu des onglets", () => {
    const roleAt = source.indexOf('const isAdmin = user?.role === "admin";');
    const loadingAt = source.indexOf("if (isLoading)");
    const deniedAt = source.indexOf("if (!isAdmin)");
    const tabsAt = source.indexOf("{renderTab()}");

    expect(roleAt).toBeGreaterThan(-1);
    expect(loadingAt).toBeGreaterThan(roleAt);
    expect(deniedAt).toBeGreaterThan(loadingAt);
    expect(tabsAt).toBeGreaterThan(deniedAt);
  });
});
