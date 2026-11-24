import { describe, expect, it } from "vitest";
import { EdgeError } from "../lib/edge";
import { checkoutErrorMessage } from "../lib/checkoutErrors";

describe("checkoutErrorMessage", () => {
  it("remonte explicitement le rate-limit", () => {
    expect(checkoutErrorMessage(new EdgeError("rate_limited", "Too many requests", 429), "fallback")).toBe(
      "Trop de requêtes. Réessayez dans quelques instants.",
    );
  });

  it("remonte une indisponibilité serveur 5xx", () => {
    expect(checkoutErrorMessage(new EdgeError("edge_error", "boom", 503), "fallback")).toBe(
      "Le service est temporairement indisponible. Réessayez.",
    );
  });

  it("conserve le message Edge lisible hors indisponibilité", () => {
    expect(checkoutErrorMessage(new EdgeError("checkout_changed", "Le total a changé."), "fallback")).toBe(
      "Le total a changé.",
    );
  });

  it("ne masque pas une panne réseau", () => {
    expect(checkoutErrorMessage(new Error("Failed to fetch"), "fallback")).toBe(
      "Le service est temporairement indisponible. Réessayez.",
    );
  });
});
