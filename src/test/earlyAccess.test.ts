import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/supabase", () => ({
  supabase: { rpc: rpcMock },
}));

import {
  EARLY_ACCESS_DISCOUNT_RATE,
  EARLY_ACCESS_FOCUS_EVENT,
  EARLY_ACCESS_FOCUS_KEY,
  EARLY_ACCESS_PRICE_EUR,
  EARLY_ACCESS_PRODUCT_ID,
  EARLY_ACCESS_SESSION_KEY,
  EARLY_ACCESS_STATUS_EVENT,
  applyEarlyAccessStatus,
  clearEarlyAccessCache,
  discountedMonthlyPrice,
  enterEarlyAccessFocus,
  exitEarlyAccessFocus,
  getEarlyAccessGrantedAt,
  hasEarlyAccess,
  hasEarlyAccessSession,
  isEarlyAccessFocusActive,
  isEarlyAccessRoute,
  monthlyPriceFor,
  planPriceFor,
  postSignUpPath,
  refreshEarlyAccessStatus,
} from "../lib/earlyAccess";
import { SUBSCRIPTION_PLANS } from "../lib/plans";

describe("accès anticipé : chiffres et périmètre", () => {
  it("utilise uniquement les montants validés : 35 € et -60 %", () => {
    expect(EARLY_ACCESS_PRICE_EUR).toBe(35);
    expect(EARLY_ACCESS_DISCOUNT_RATE).toBe(0.6);
    expect(EARLY_ACCESS_PRODUCT_ID).toBe("early_access");
  });

  it("ne remise que les abonnements mensuels payants", () => {
    expect(discountedMonthlyPrice(29)).toBe(11.6);
    expect(discountedMonthlyPrice(79)).toBe(31.6);
    expect(discountedMonthlyPrice(199)).toBe(79.6);
    expect(discountedMonthlyPrice(0)).toBe(0);

    expect(monthlyPriceFor(29, false)).toBe(29);
    expect(monthlyPriceFor(29, true)).toBe(11.6);

    // Les montants annuels du catalogue restent inchangés, même si la remise est active.
    for (const plan of SUBSCRIPTION_PLANS) {
      expect(planPriceFor(plan.monthly, plan.yearly, true, true)).toBe(plan.yearly);
      expect(planPriceFor(plan.monthly, plan.yearly, false, true)).toBe(
        monthlyPriceFor(plan.monthly, true),
      );
    }
  });
});

describe("éligibilité issue de la source de vérité serveur", () => {
  const grantedAt = "2026-11-22T10:00:00.000Z";

  beforeEach(() => {
    rpcMock.mockReset();
    localStorage.clear();
    sessionStorage.clear();
    clearEarlyAccessCache();
  });

  it("n'accorde rien sans identifiant utilisateur", () => {
    expect(hasEarlyAccess(null)).toBe(false);
    expect(hasEarlyAccess("")).toBe(false);
    applyEarlyAccessStatus(null, { granted: true, grantedAt, reference: "pi_test" });
    expect(hasEarlyAccessSession()).toBe(false);
  });

  it("n'accorde la remise qu'à l'utilisateur dont le statut serveur est accordé", () => {
    expect(hasEarlyAccess("user-a")).toBe(false);
    applyEarlyAccessStatus("user-a", { granted: true, grantedAt, reference: "pi_test" });

    expect(hasEarlyAccess("user-a")).toBe(true);
    expect(getEarlyAccessGrantedAt("user-a")).toBe(grantedAt);
    expect(hasEarlyAccess("user-b")).toBe(false);
  });

  it("n'accorde rien sur un statut serveur refusé", () => {
    applyEarlyAccessStatus("user-a", { granted: false, grantedAt: null, reference: null });
    expect(hasEarlyAccess("user-a")).toBe(false);
    expect(hasEarlyAccessSession()).toBe(false);
  });

  it("marque la session uniquement après un statut accordé", () => {
    applyEarlyAccessStatus("user-a", { granted: true, grantedAt, reference: "pi_test" });
    expect(hasEarlyAccessSession()).toBe(true);
    expect(sessionStorage.getItem(EARLY_ACCESS_SESSION_KEY)).toBe("1");
  });

  it("notifie les changements de statut pour rafraîchir l'interface", () => {
    const listener = vi.fn();
    window.addEventListener(EARLY_ACCESS_STATUS_EVENT, listener);
    applyEarlyAccessStatus("user-a", { granted: true, grantedAt, reference: "pi_test" });
    window.removeEventListener(EARLY_ACCESS_STATUS_EVENT, listener);
    expect(listener).toHaveBeenCalled();
  });

  it("efface le cache local à la déconnexion", () => {
    applyEarlyAccessStatus("user-a", { granted: true, grantedAt, reference: "pi_test" });
    expect(hasEarlyAccess("user-a")).toBe(true);
    clearEarlyAccessCache();
    expect(hasEarlyAccess("user-a")).toBe(false);
  });

  it("lit la RPC serveur et accepte une réponse sous forme de tableau", async () => {
    rpcMock.mockResolvedValue({
      data: [{ granted: true, granted_at: grantedAt, reference: "pi_test" }],
      error: null,
    });
    const status = await refreshEarlyAccessStatus("user-a");
    expect(rpcMock).toHaveBeenCalledWith("get_early_access_status");
    expect(status.granted).toBe(true);
    expect(hasEarlyAccess("user-a")).toBe(true);
  });

  it("n'accorde rien quand la RPC échoue", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "RPC indisponible" } });
    const status = await refreshEarlyAccessStatus("user-a");
    expect(status.granted).toBe(false);
    expect(hasEarlyAccess("user-a")).toBe(false);
    expect(hasEarlyAccessSession()).toBe(false);
  });

  it("ne révoque pas un achat confirmé lors d'une panne réseau", async () => {
    applyEarlyAccessStatus("user-a", { granted: true, grantedAt, reference: "pi_test" });
    rpcMock.mockResolvedValue({ data: null, error: { message: "reseau" } });
    const status = await refreshEarlyAccessStatus("user-a");
    expect(status.granted).toBe(true);
    expect(hasEarlyAccess("user-a")).toBe(true);
  });
});

describe("parcours isolé « offre seule »", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearEarlyAccessCache();
  });

  it("n'active le parcours qu'après l'ouverture explicite de l'offre", () => {
    expect(isEarlyAccessFocusActive()).toBe(false);
    enterEarlyAccessFocus();
    expect(sessionStorage.getItem(EARLY_ACCESS_FOCUS_KEY)).toBe("1");
    expect(isEarlyAccessFocusActive()).toBe(true);
  });

  it("notifie l'entrée et la sortie pour mettre à jour l'interface", () => {
    const events: string[] = [];
    const listener = () => events.push("change");
    window.addEventListener(EARLY_ACCESS_FOCUS_EVENT, listener);
    enterEarlyAccessFocus();
    exitEarlyAccessFocus();
    window.removeEventListener(EARLY_ACCESS_FOCUS_EVENT, listener);

    expect(events).toHaveLength(2);
    expect(isEarlyAccessFocusActive()).toBe(false);
    expect(sessionStorage.getItem(EARLY_ACCESS_FOCUS_KEY)).toBeNull();
  });

  it("autorise uniquement l'offre, son checkout et les étapes de connexion", () => {
    expect(isEarlyAccessRoute("/acces-anticipe")).toBe(true);
    expect(isEarlyAccessRoute("/plan-checkout/early_access")).toBe(true);
    expect(isEarlyAccessRoute("/login")).toBe(true);
    expect(isEarlyAccessRoute("/register")).toBe(true);

    expect(isEarlyAccessRoute("/")).toBe(false);
    expect(isEarlyAccessRoute("/pricing")).toBe(false);
    expect(isEarlyAccessRoute("/dashboard")).toBe(false);
    expect(isEarlyAccessRoute("/packs")).toBe(false);
  });

  it("ne confond pas le parcours avec l'éligibilité à la remise", () => {
    enterEarlyAccessFocus();
    expect(hasEarlyAccessSession()).toBe(false);
    expect(hasEarlyAccess("user-a")).toBe(false);
    exitEarlyAccessFocus();
  });

  it("ramène à l'offre après inscription tant que la bêta est active", () => {
    expect(
      postSignUpPath({
        betaActive: true,
        focusActive: true,
        nextPath: "/plan-checkout/early_access",
      }),
    ).toBe("/acces-anticipe");
  });

  it("conserve la destination habituelle hors du parcours anticipé", () => {
    expect(postSignUpPath({ betaActive: true, focusActive: false, nextPath: "/dashboard" })).toBe(
      "/dashboard",
    );
    expect(postSignUpPath({ betaActive: false, focusActive: true, nextPath: "/dashboard" })).toBe(
      "/dashboard",
    );
  });
});
