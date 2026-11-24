import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("../lib/supabase", () => ({
  supabase: { from: mocks.from },
}));

import {
  FEATURE_FLAGS_CACHE_KEY,
  PLAN_LEVEL,
  SECONDARY_MODULES,
  fetchFlags,
  getFeatureStatus,
  isFeatureVisible,
  isSecondaryKey,
  normalizeFeatureFlag,
  readCachedFlags,
  saveFeatureFlag,
  writeCachedFlags,
  withFeatureStatus,
} from "../lib/featureFlags";
import type { GlobalFeatureFlags } from "../lib/types";

describe("featureFlags (flags serveurs partagés)", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.from.mockReset();
    mocks.select.mockReset();
    mocks.single.mockReset();
    mocks.update.mockReset();
    mocks.eq.mockReset();
    mocks.from.mockReturnValue({ select: mocks.select, update: mocks.update });
    mocks.select.mockReturnValue({ single: mocks.single });
    mocks.update.mockImplementation(() => ({ eq: mocks.eq }));
    mocks.eq.mockResolvedValue({ error: null });
    mocks.single.mockResolvedValue({ data: { global_feature_flags: {} }, error: null });
  });

  describe("normalisation", () => {
    it("rejette une valeur absente ou invalide", () => {
      expect(normalizeFeatureFlag("x", null)).toBeNull();
      expect(normalizeFeatureFlag("x", "active")).toBeNull();
      expect(normalizeFeatureFlag("x", [])).toBeNull();
    });

    it("applique des valeurs sûres sur un flag partiel", () => {
      expect(normalizeFeatureFlag("ressel", { status: "bogus" })).toEqual({
        featureKey: "ressel",
        status: "active",
        label: "ressel",
      });
    });

    it("conserve un statut valide et les métadonnées", () => {
      expect(
        normalizeFeatureFlag("ressel", {
          featureKey: "ressel",
          status: "blocked",
          label: "Ressel",
          updatedBy: "admin@test.fr",
        }),
      ).toEqual({
        featureKey: "ressel",
        status: "blocked",
        label: "Ressel",
        updatedBy: "admin@test.fr",
      });
    });
  });

  describe("lecture", () => {
    it("lit le statut d'un flag et applique le repli", () => {
      const flags: GlobalFeatureFlags = {
        ressel: { featureKey: "ressel", status: "maintenance", label: "Ressel" },
      };
      expect(getFeatureStatus(flags, "ressel")).toBe("maintenance");
      expect(getFeatureStatus(flags, "inconnu")).toBe("active");
      expect(getFeatureStatus(flags, "inconnu", "blocked")).toBe("blocked");
    });

    it("ne touche pas aux autres clés, notamment waitlist", () => {
      const original: GlobalFeatureFlags = {
        waitlist: {
          featureKey: "waitlist",
          status: "active",
          label: "Liste d'attente",
          config: {
            enabled: true,
            title: "Bientôt",
            description: "x",
            targetDate: "2027-01-01T00:00",
            betaLabel: "Beta",
          },
        },
        marketing: { featureKey: "marketing", status: "active", label: "Marketing" },
      };
      const next = withFeatureStatus(original, "marketing", "blocked", { updatedBy: "admin" });
      expect(next.waitlist).toEqual(original.waitlist);
      expect(getFeatureStatus(next, "marketing")).toBe("blocked");
      expect(next.marketing?.updatedBy).toBe("admin");
      expect(getFeatureStatus(original, "marketing")).toBe("active");
    });
  });

  describe("cache local", () => {
    it("fait un aller-retour et résiste à un JSON corrompu", () => {
      expect(readCachedFlags()).toEqual({});
      writeCachedFlags({
        ressel: { featureKey: "ressel", status: "blocked", label: "Ressel" },
      });
      expect(getFeatureStatus(readCachedFlags(), "ressel")).toBe("blocked");
      localStorage.setItem(FEATURE_FLAGS_CACHE_KEY, "{pas du json");
      expect(readCachedFlags()).toEqual({});
    });
  });

  describe("visibilité par plan", () => {
    it("laisse passer les clés absentes et inconnues", () => {
      expect(isFeatureVisible(undefined, "free")).toBe(true);
      expect(isFeatureVisible("ai_generator", "free")).toBe(true);
    });

    it("masque partout un statut bloqué ou en maintenance", () => {
      const flags: GlobalFeatureFlags = {
        ai_generator: { featureKey: "ai_generator", status: "blocked", label: "IA" },
        ressel: { featureKey: "ressel", status: "maintenance", label: "Ressel" },
      };
      expect(isFeatureVisible("ai_generator", "admin", flags)).toBe(false);
      expect(isFeatureVisible("ressel", "admin", flags)).toBe(false);
    });

    it("applique le plan minimum des modules secondaires", () => {
      expect(isSecondaryKey("ressel")).toBe(true);
      expect(isSecondaryKey("ai_generator")).toBe(false);
      expect(isFeatureVisible("ressel", "pro")).toBe(false);
      expect(isFeatureVisible("ressel", "ressel")).toBe(true);
      expect(isFeatureVisible("ressel", "admin")).toBe(true);
      expect(isFeatureVisible("team_members", "starter")).toBe(false);
      expect(isFeatureVisible("team_members", "pro")).toBe(true);
      expect(isFeatureVisible("marketing", "free")).toBe(false);
      expect(isFeatureVisible("marketing", "starter")).toBe(true);
    });
  });

  describe("modules secondaires (hors parcours principal)", () => {
    it("définit des clés uniques et un plan minimum valide", () => {
      const keys = SECONDARY_MODULES.map((m) => m.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const module of SECONDARY_MODULES) {
        expect(PLAN_LEVEL[module.minPlan]).toBeGreaterThanOrEqual(0);
        expect(module.label.length).toBeGreaterThan(0);
      }
    });

    it("couvre toutes les rubriques déplacées de la sidebar", () => {
      for (const key of [
        "ai_builder",
        "ressel",
        "telegram_scraper",
        "pack_access",
        "aliexpress_import",
        "analytics_advanced",
        "marketing",
        "payouts",
        "ai_image_gen",
        "team_members",
        "affiliate_program",
      ]) {
        expect(isSecondaryKey(key)).toBe(true);
      }
    });
  });

  describe("Supabase", () => {
    it("lit les flags distants et les met en cache", async () => {
      mocks.single.mockResolvedValue({
        data: {
          global_feature_flags: {
            ressel: { featureKey: "ressel", status: "blocked", label: "Ressel" },
          },
        },
        error: null,
      });
      const flags = await fetchFlags();
      expect(getFeatureStatus(flags, "ressel")).toBe("blocked");
      expect(getFeatureStatus(readCachedFlags(), "ressel")).toBe("blocked");
    });

    it("revient au cache si Supabase échoue", async () => {
      writeCachedFlags({
        ressel: { featureKey: "ressel", status: "blocked", label: "Ressel" },
      });
      mocks.single.mockRejectedValue(new Error("offline"));
      const flags = await fetchFlags();
      expect(getFeatureStatus(flags, "ressel")).toBe("blocked");
    });

    it("persiste un seul flag sans écraser la waitlist", async () => {
      const current: GlobalFeatureFlags = {
        waitlist: {
          featureKey: "waitlist",
          status: "active",
          label: "Liste d'attente",
          config: {
            enabled: false,
            title: "t",
            description: "d",
            targetDate: "2027-01-01T00:00",
            betaLabel: "b",
          },
        },
      };
      const result = await saveFeatureFlag("ressel", "blocked", current, { updatedBy: "admin@test.fr" });
      expect(result.error).toBeUndefined();
      expect(mocks.update).toHaveBeenCalledTimes(1);
      const payload = mocks.update.mock.calls[0][0] as { global_feature_flags: GlobalFeatureFlags };
      expect(payload.global_feature_flags.waitlist).toEqual(current.waitlist);
      expect(getFeatureStatus(payload.global_feature_flags, "ressel")).toBe("blocked");
      expect(getFeatureStatus(readCachedFlags(), "ressel")).toBe("blocked");
      expect(mocks.eq).toHaveBeenCalledWith("id", 1);
    });

    it("signale une erreur de persistance sans perdre le cache", async () => {
      mocks.eq.mockResolvedValue({ error: { message: "RLS" } });
      const result = await saveFeatureFlag("ressel", "blocked");
      expect(result.error).toBe("RLS");
      expect(getFeatureStatus(readCachedFlags(), "ressel")).toBe("blocked");
    });
  });
});
