import { describe, expect, it } from "vitest";
import { isPublicStorefrontRoute, shouldBlockByWaitlist } from "../lib/waitlistRoutes";

describe("liste d'attente — scénario deux sessions", () => {
  const waitlist = (pathname: string, subdomain: string | null = null) => ({
    waitlistEnabled: true,
    betaBypass: false,
    earlyAccessBypass: false,
    pathname,
    subdomain,
  });

  it("session vendeur : un bêta connecté garde l'accès au dashboard", () => {
    expect(shouldBlockByWaitlist({ ...waitlist("/dashboard"), betaBypass: true })).toBe(false);
  });

  it("session acheteur anonyme : la vitrine n'est pas interceptée", () => {
    expect(shouldBlockByWaitlist(waitlist("/store/abc-123"))).toBe(false);
  });

  it("session acheteur anonyme : la fiche produit n'est pas interceptée", () => {
    expect(shouldBlockByWaitlist(waitlist("/store/abc-123/products/prod-9"))).toBe(false);
  });

  it("session acheteur anonyme : le paiement de la boutique n'est pas intercepté", () => {
    expect(shouldBlockByWaitlist(waitlist("/checkout/abc-123"))).toBe(false);
  });

  it("sous-domaine : toute route sert la boutique et n'est pas interceptée", () => {
    expect(shouldBlockByWaitlist(waitlist("/", "ma-boutique"))).toBe(false);
    expect(shouldBlockByWaitlist(waitlist("/panier", "ma-boutique"))).toBe(false);
    expect(isPublicStorefrontRoute("/checkout/abc", "ma-boutique")).toBe(true);
  });

  it("les routes hors boutique restent bloquées par la liste d'attente", () => {
    expect(shouldBlockByWaitlist(waitlist("/"))).toBe(true);
    expect(shouldBlockByWaitlist(waitlist("/pricing"))).toBe(true);
    expect(shouldBlockByWaitlist(waitlist("/admin"))).toBe(true);
  });

  it("aucune route n'est bloquée quand la liste d'attente est désactivée", () => {
    expect(shouldBlockByWaitlist({ ...waitlist("/dashboard"), waitlistEnabled: false })).toBe(false);
  });

  it("le parcours d'accès anticipé reste autorisé", () => {
    expect(shouldBlockByWaitlist({ ...waitlist("/acces-anticipe"), earlyAccessBypass: true })).toBe(false);
  });

  it("ne confond pas une route boutique avec un préfixe similaire", () => {
    expect(isPublicStorefrontRoute("/store", null)).toBe(false);
    expect(isPublicStorefrontRoute("/storefront/abc", null)).toBe(false);
    expect(isPublicStorefrontRoute("/checkout", null)).toBe(false);
    expect(isPublicStorefrontRoute("/store/abc/products", null)).toBe(false);
  });
});
