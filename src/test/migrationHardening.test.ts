import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");
const migration = read("supabase/migrations/22_tenant_hardening.sql");

describe("migration 22 — preuve 2FA atomique", () => {
  const fn = migration.slice(
    migration.indexOf("create or replace function public.consume_admin_proof()"),
    migration.indexOf("comment on function public.consume_admin_proof()"),
  );

  it("consomme la preuve par un UPDATE conditionnel unique", () => {
    expect(fn.match(/\bupdate\s+public\.admin_2fa_state\b/g)).toHaveLength(1);
    expect(fn).toContain("admin_verified_at > now() - interval '15 minutes'");
    expect(fn).toContain("if not found then");
  });

  it("ne fait pas de lecture séparée avant la consommation", () => {
    // Deux transactions pouvaient passer une lecture `has_recent_admin_proof()`
    // avant que la première ne consomme la preuve. Le prédicat de l'UPDATE est
    // réévalué sous verrou ligne, ce qui rend la consommation atomique.
    expect(fn).not.toContain("has_recent_admin_proof()");
    expect(fn).not.toContain("select ");
  });

  it("protège le rôle admin et le changement de rôle par cette consommation", () => {
    const tail = migration.slice(migration.indexOf("comment on function public.consume_admin_proof()"));
    expect(tail.match(/perform public\.consume_admin_proof\(\);/g)?.length).toBeGreaterThanOrEqual(3);
    expect(tail).not.toContain("perform public.has_recent_admin_proof();");
  });
});

describe("migration 22 — parrainages non modifiables par le client", () => {
  it("n'accorde au navigateur que la lecture", () => {
    const section = migration.slice(
      migration.indexOf("drop policy if exists \"Users can manage own referrals\""),
      migration.indexOf("-- Admin.tsx : lecture des logs"),
    );
    expect(section).toContain("revoke all on public.referrals from anon, authenticated;");
    expect(section).toContain("grant select on public.referrals to authenticated;");
    expect(section).not.toContain("for insert");
    expect(section).not.toContain("for update");
    expect(section).not.toContain("for delete");
    expect(section).toMatch(/drop policy if exists "Tenant (insert|update|delete) own referrals" on public\.referrals;/g);
  });
});

describe("setup groupé — migration 22 en dernier", () => {
  const setup = read("supabase/setup/00_SETUP_ALL.sql");
  const marker = "-- ########## 22_tenant_hardening.sql ##########";

  it("contient un bloc 22 identique au fichier de migration", () => {
    const start = setup.indexOf(marker);
    expect(start).toBeGreaterThan(-1);
    expect(setup.slice(start + marker.length + 1)).toBe(migration);
  });

  it("n'ajoute aucune migration après 22", () => {
    expect(setup.lastIndexOf("-- ##########")).toBe(setup.indexOf(marker));
  });
});

describe("contrôle live consolidé — docs/LIVE_SECURITY_CHECK.sql", () => {
  const liveCheck = read("docs/LIVE_SECURITY_CHECK.sql");

  it("vérifie les durcissements 20, 21 et 22", () => {
    expect(liveCheck).toContain("has_recent_admin_proof");
    expect(liveCheck).toContain("consume_admin_proof");
    expect(liveCheck).toContain("admin_2fa_state");
    expect(liveCheck).toContain("public.referrals");
    expect(liveCheck).toContain("anon ne peut pas appeler is_admin()");
    expect(liveCheck).toContain("admin_generate_license_key");
    expect(liveCheck).toContain("admin_revoke_license_key");
    expect(liveCheck).toContain("admin_set_user_role");
  });

  it("échoue explicitement quand un objet attendu manque", () => {
    // Le contrôle doit rester exécutable même si une migration n'est pas
    // appliquée : il doit alors afficher FAIL, pas planter sur une fonction
    // inexistante.
    expect(liveCheck).toContain("to_regprocedure(");
    expect(liveCheck).toContain("to_regclass(");
    expect(liveCheck).toContain("case when count(*) filter (where not ok) over () = 0 then 'PASS' else 'FAIL' end");
    expect(liveCheck).toContain("order by ok, check_name;");
  });
});
