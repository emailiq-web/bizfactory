import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { landingPremiumCopy } from "../lib/landingPremiumI18n";
import { useTranslation } from "../lib/i18n";
import { I18nProvider } from "../lib/I18nProvider";

const LANGS = ["fr", "en", "es", "de", "it", "pt"] as const;
const root = (relative: string) => resolve(process.cwd(), relative);

function Probe({ k }: { k: string }) {
  const { t } = useTranslation();
  return <span data-testid="probe">{t(k)}</span>;
}

describe("i18n — landing servie à /", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("chaque clé lp.* possède six traductions non vides", () => {
    const entries = Object.entries(landingPremiumCopy);
    expect(entries.length).toBeGreaterThan(200);
    for (const [key, values] of entries) {
      for (const lang of LANGS) {
        expect(values[lang], `${key} / ${lang}`).toBeTypeOf("string");
        expect(values[lang].trim(), `${key} / ${lang}`).not.toBe("");
      }
    }
  });

  it("les clés lp.* utilisées par la page existent dans le dictionnaire", () => {
    const page = readFileSync(root("src/pages/LandingPremium.tsx"), "utf8");
    const used = new Set<string>(
      [...page.matchAll(/\bt\(\s*"(lp\.[^"]+)"/g)].map((m) => m[1]),
    );
    // Clés construites dynamiquement (boucles et reply keys).
    const range = (p: string, a: number, b: number, s = "") =>
      Array.from({ length: b - a + 1 }, (_, i) => `${p}${a + i}${s}`);
    [
      ...[".title", ".status", ".product", ".desc", ".tag"].flatMap((s) => range("lp.step.", 0, 5, s)),
      ...[".title", ".desc"].flatMap((s) => range("lp.feature.", 0, 5, s)),
      ...range("lp.feature.status_", 0, 2),
      ...range("lp.feature.col_", 0, 2),
      ...range("lp.bizia.skill_", 0, 5),
      ...range("lp.bizia.q_", 0, 5),
      ...["reply_product", "reply_sales", "reply_orders", "reply_international", "reply_visuals", "reply_default", "hello_reply", "hello_user", "thinking"].map((s) => `lp.bizia.${s}`),
      ...["_title", "_desc"].flatMap((s) => range("lp.wa.f_", 0, 3, s)),
      ...["_title", "_desc", "_link"].flatMap((s) => range("lp.eco.", 0, 2, s)),
      ...["_title", "_desc"].flatMap((s) => range("lp.roadmap.", 0, 1, s)),
      ...range("lp.packs.starter_", 0, 3),
      ...range("lp.packs.pro_", 0, 4),
      ...range("lp.packs.enterprise_", 0, 3),
      ...["starter", "pro", "enterprise"].map((s) => `lp.packs.name_${s}`),
      ...["_q", "_a"].flatMap((s) => range("lp.faq.", 0, 5, s)),
    ].forEach((k) => used.add(k));

    const dict = new Set(Object.keys(landingPremiumCopy));
    for (const key of used) expect(dict.has(key), key).toBe(true);
  });

  it("les textes HTML ne contiennent que <strong> et <br>", () => {
    const allowed = /<\/?(?:strong|br)\b[^>]*>/gi;
    for (const [key, values] of Object.entries(landingPremiumCopy)) {
      for (const lang of LANGS) {
        const stripped = values[lang].replace(allowed, "");
        expect(stripped, `${key} / ${lang}`).not.toMatch(/<\/?[a-z][^>]*>/i);
      }
    }
  });

  it("les placeholders sont identiques dans toutes les langues", () => {
    for (const [key, values] of Object.entries(landingPremiumCopy)) {
      const placeholders = (value: string) =>
        [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
      const expected = placeholders(values.fr);
      for (const lang of LANGS) {
        expect(placeholders(values[lang]), `${key} / ${lang}`).toBe(expected);
      }
    }
  });

  it("t() ne renvoie jamais la clé brute pour une clé inconnue", () => {
    render(
      <I18nProvider>
        <Probe k="lp.cle.inexistante" />
      </I18nProvider>,
    );
    expect(screen.getByTestId("probe").textContent).toBe("");
  });

  it("t() résout la landing dans la langue active", () => {
    for (const lang of LANGS) {
      localStorage.setItem("bf_lang", lang);
      const { unmount } = render(
        <I18nProvider>
          <Probe k="lp.seo.title" />
        </I18nProvider>,
      );
      expect(screen.getByTestId("probe").textContent).toBe(landingPremiumCopy["lp.seo.title"][lang]);
      unmount();
    }
  });
});
