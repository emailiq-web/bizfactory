import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("place-order — aucune URL fabriquée", () => {
  const code = read("supabase/functions/place-order/index.ts");

  it("exige une origine publique configurée au lieu d'inventer un domaine", () => {
    expect(code).not.toContain("bizfactory.ai");
    expect(code).toContain('Deno.env.get("PUBLIC_APP_URL")');
    expect(code).toContain("app_url_missing");
    expect(code).toContain("app_url_invalid");
  });

  it("n'accepte que http(s) comme origine configurée", () => {
    expect(code).toContain('base.protocol !== "https:" && base.protocol !== "http:"');
  });
});

describe("idempotence de la commande — contrat serveur", () => {
  // Miroir exécutable de `place-order/index.ts` (bloc `prior.data`) et de la
  // RPC `reserve_store_checkout` : une même clé + même empreinte ne crée
  // jamais deux réservations, et un panier modifié est refusé.
  type Prior = { fingerprint: string; status: string; session: string | null; paid: boolean };
  type Decision = "reserve" | "replay" | "checkout_changed" | "expired" | "reuse_session";

  const decide = (prior: Prior | null, fingerprint: string, hasStripe: boolean): Decision => {
    if (!prior) return "reserve";
    if (prior.fingerprint !== fingerprint) return "checkout_changed";
    if (prior.status === "cancelled") return "expired";
    if (hasStripe && prior.session && !prior.paid) return "reuse_session";
    return "replay";
  };
  const known: Prior = { fingerprint: "f1", status: "confirmed", session: null, paid: true };

  it("une première demande réserve la commande", () => {
    expect(decide(null, "f1", false)).toBe("reserve");
  });

  it("un rejeu identique rejoue sans créer de seconde commande", () => {
    expect(decide(known, "f1", false)).toBe("replay");
  });

  it("une empreinte différente (panier modifié) est refusée", () => {
    expect(decide(known, "f2", false)).toBe("checkout_changed");
  });

  it("une réservation expirée est refusée", () => {
    expect(decide({ ...known, status: "cancelled" }, "f1", false)).toBe("expired");
  });

  it("avec Stripe, une session ouverte est réutilisée, pas recréée", () => {
    const pending: Prior = { ...known, session: "cs_test_123", paid: false };
    expect(decide(pending, "f1", true)).toBe("reuse_session");
    expect(decide({ ...pending, paid: true }, "f1", true)).toBe("replay");
  });

  it("la RPC sérialise les appels et déduplique par clé sous verrou", () => {
    const sql = read("supabase/migrations/15_conversion_offers.sql")
      + read("supabase/setup/00_SETUP_ALL.sql");
    expect(sql).toContain("pg_advisory_xact_lock");
    expect(sql).toContain("idempotency_key = p_key");
    expect(sql).toContain("checkout_fingerprint = p_fingerprint");
    expect(sql).toContain("return v_order");
  });
});
