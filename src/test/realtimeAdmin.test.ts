import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("vue admin temps réel", () => {
  it("diffuse une présence limitée à l'identifiant, au nom, au rôle et à l'horodatage", () => {
    const code = source("src/lib/realtime.ts");
    expect(code).toContain('export const PRESENCE_CHANNEL = "bf-presence"');
    expect(code).toContain("interface PresenceUser");
    for (const field of ["id: string", "name: string", "role: string", "onlineAt: number"]) {
      expect(code).toContain(field);
    }
    const track = code.slice(code.indexOf("private track()"), code.indexOf("snapshot(): PresenceSnapshot"));
    expect(track).not.toMatch(/email|token|license|plan/i);
  });

  it("s'abonne aux changements des tables admin via postgres_changes", () => {
    const code = source("src/lib/realtime.ts");
    expect(code).toContain('supabase.channel("bf-admin-live-events")');
    for (const table of ["profiles", "license_keys", "orders", "activity_logs"]) {
      expect(code).toContain(`table: "${table}"`);
    }
    expect(code).toContain('event: "INSERT"');
    expect(code).toContain('event: "UPDATE"');
  });

  it("câble l'onglet Temps réel dans le registre admin", () => {
    const admin = source("src/pages/dashboard/Admin.tsx");
    expect(admin).toContain("live");
    expect(admin).toContain("LiveTab");
    const tab = source("src/pages/dashboard/admin/tabs/LiveTab.tsx");
    expect(tab).toContain("useOnlineUsers");
    expect(tab).toContain("useAdminLiveEvents");
    expect(tab).toContain("Temps réel");
  });

  it("ne conserve aucun secret dans le flux admin", () => {
    const code = source("src/lib/realtime.ts");
    expect(code).not.toMatch(/service_role|SUPABASE_SERVICE|SERVICE_KEY|ANON_KEY/i);
  });
});
