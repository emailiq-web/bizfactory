import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (relative: string) => readFileSync(resolve(process.cwd(), relative), "utf8");

describe("guide d'installation Supabase — script unique", () => {
  const setup = () => read("supabase/setup/00_SETUP_ALL.sql");
  const readme = () => read("supabase/setup/README.md");

  it("contient les migrations 16, 17 et 18", () => {
    expect(setup()).toContain("-- ########## 16_store_catalog.sql ##########");
    expect(setup()).toContain("-- ########## 17_store_publication.sql ##########");
    expect(setup()).toContain("-- ########## 18_early_access_waitlist.sql ##########");
    expect(setup()).toContain("save_store_catalog");
    expect(setup()).toContain("publish_store_catalog");
    expect(setup()).toContain("pause_store_catalog");
    expect(setup()).toContain("join_waitlist");
    expect(setup()).toContain("grant_early_access");
    expect(setup()).toContain("issue_payment_license");
  });

  it("reprend la version corrigée de la publication (archivés préservés)", () => {
    expect(setup()).toMatch(
      /update public\.products\s+set status = 'active'\s+where store_id = p_store_id and status <> 'archived';/i,
    );
  });

  it("annonce 22 migrations et documente 16/17/18 dans le README", () => {
    expect(readme()).toContain("22 migrations");
    expect(readme()).toContain("16_store_catalog.sql");
    expect(readme()).toContain("17_store_publication.sql");
    expect(readme()).toContain("18_early_access_waitlist.sql");
    expect(readme()).toContain("store_catalog_writes");
  });
});
