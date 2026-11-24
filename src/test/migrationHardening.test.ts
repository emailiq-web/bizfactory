import { readdirSync, readFileSync } from "node:fs";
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

describe("setup groupé — toutes les migrations, dans l'ordre", () => {
  const setup = read("supabase/setup/00_SETUP_ALL.sql");
  const marker = (name: string) => `-- ########## ${name} ##########`;
  // Doit rester synchronisé avec le dernier bloc de 00_SETUP_ALL.sql : une
  // installation neuve n'applique que ce bundle. Les migrations 23 à 30
  // couvrent la waitlist, la newsletter, les reçus de paiement et les
  // opérations catalogue/stock côté serveur.
  const ordered = [
    "22_tenant_hardening.sql",
    "23_ressel_admin_settings.sql",
    "24_bank_import_fingerprints.sql",
    "25_scraped_products_authenticated_read.sql",
    "26_newsletter.sql",
    "27_payment_receipt_delivery.sql",
    "28_waitlist_email_confirmation.sql",
    "29_newsletter_delivery_retry_window.sql",
    "30_store_catalog_stock_ops.sql",
  ];

  it("contient un bloc 22 identique au fichier de migration", () => {
    const start = setup.indexOf(marker("22_tenant_hardening.sql"));
    expect(start).toBeGreaterThan(-1);
    expect(setup.slice(start + marker("22_tenant_hardening.sql").length + 1)).toContain(migration);
  });

  for (let index = 0; index < ordered.length; index += 1) {
    const name = ordered[index];
    const next = ordered[index + 1];

    it(`${name} : bloc identique au fichier de migration`, () => {
      const start = setup.indexOf(marker(name));
      expect(start, `${name} absent du bundle`).toBeGreaterThan(-1);
      const end = next ? setup.indexOf(marker(next)) : setup.length;
      expect(end, `${next} doit suivre ${name}`).toBeGreaterThan(start);
      const block = setup.slice(start + marker(name).length + 1, end);
      expect(block).toBe(read(`supabase/migrations/${name}`) + (next ? "\n\n" : ""));
    });
  }

  it("termine par la dernière migration attendue", () => {
    const last = ordered[ordered.length - 1];
    expect(setup.lastIndexOf("-- ##########")).toBe(setup.indexOf(marker(last)));
  });
});

describe("hygiène du dossier des migrations", () => {
  const dir = resolve(process.cwd(), "supabase/migrations");
  const topLevel = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name);
  const archived = readdirSync(resolve(dir, "archive"))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const setup = read("supabase/setup/00_SETUP_ALL.sql");
  const bundled = [...setup.matchAll(/^-- ########## (.+) ##########$/gm)].map((match) => match[1]);

  it("ne contient plus de préfixe numérique dupliqué", () => {
    // Deux fichiers nommés 00001_* rendaient `supabase db push` impossible :
    // l'outil refuse deux migrations de même version.
    const prefixes = topLevel
      .map((name) => name.match(/^(\d{2})_/)?.[1])
      .filter((prefix): prefix is string => Boolean(prefix));
    expect(prefixes.length).toBeGreaterThan(20);
    expect(new Set(prefixes).size).toBe(prefixes.length);
  });

  it("applique chaque fichier de premier niveau exactement une fois", () => {
    // Garde-fou : une migration ajoutée au dossier mais oubliée dans le bundle
    // ne serait jamais appliquée sur une installation neuve.
    expect([...bundled].sort()).toEqual([...topLevel].sort());
    expect(new Set(bundled).size).toBe(bundled.length);
  });

  it("respecte l'ordre numérique, fichiers datés entre 15 et 16", () => {
    const numeric = bundled
      .filter((name) => /^\d{2}_/.test(name))
      .map((name) => Number(name.slice(0, 2)));
    expect(numeric).toEqual([...numeric].sort((a, b) => a - b));
    const at = (name: string) => bundled.indexOf(name);
    expect(at("15_conversion_offers.sql")).toBeLessThan(at("20260519_bot_channels.sql"));
    expect(at("20260519_scraped_products.sql")).toBeLessThan(at("20260525_store_deploy.sql"));
    expect(at("20260525_store_deploy.sql")).toBeLessThan(at("16_store_catalog.sql"));
  });

  it("archive exactement les migrations fusionnées dans 00_schema_complete", () => {
    expect(archived).toEqual([
      "00001_full_schema.sql",
      "00001_initial_schema.sql",
      "00002_create_edge_function_tables.sql",
      "00003_admin_2fa.sql",
      "00004_builder_projects.sql",
      "00005_ressel_schema.sql",
      "00006_ressel_wishlist.sql",
      "00007_missing_tables.sql",
    ]);
    for (const name of archived) expect(bundled).not.toContain(name);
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
