import { beforeEach, describe, expect, it, vi } from "vitest";
import { invokeEdge } from "../lib/edge";
import { subscribeToWaitlist } from "../lib/waitlist";

vi.mock("../lib/supabase", () => ({ supabase: {} }));
vi.mock("../lib/edge", () => ({ invokeEdge: vi.fn() }));

describe("inscription et confirmation de la liste d'attente", () => {
  beforeEach(() => {
    vi.mocked(invokeEdge).mockReset();
  });

  it("demande l'inscription et l'envoi dans un seul appel", async () => {
    vi.mocked(invokeEdge).mockResolvedValue({ registered: true, confirmationAccepted: true });
    await expect(subscribeToWaitlist("  Client@Exemple.fr ")).resolves.toEqual({
      confirmationAccepted: true,
    });
    expect(invokeEdge).toHaveBeenCalledExactlyOnceWith("waitlist-welcome", {
      email: "Client@Exemple.fr",
      action: "subscribe",
    });
  });

  it("préserve l'inscription quand le serveur ne peut pas confirmer l'envoi", async () => {
    vi.mocked(invokeEdge).mockResolvedValue({ registered: true, confirmationAccepted: false });
    await expect(subscribeToWaitlist("client@exemple.fr")).resolves.toEqual({
      confirmationAccepted: false,
    });
  });

  it("ne demande une confirmation newsletter qu'après un choix explicite", async () => {
    vi.mocked(invokeEdge)
      .mockResolvedValueOnce({ registered: true, confirmationAccepted: true })
      .mockResolvedValueOnce({ confirmationAccepted: true });
    await expect(subscribeToWaitlist("client@exemple.fr", true)).resolves.toEqual({
      confirmationAccepted: true, newsletterConfirmationAccepted: true,
    });
    expect(invokeEdge).toHaveBeenNthCalledWith(2, "newsletter-optin", {
      email: "client@exemple.fr", action: "subscribe",
    });
  });

  it("garde la waitlist inscrite si l'envoi newsletter échoue", async () => {
    vi.mocked(invokeEdge)
      .mockResolvedValueOnce({ registered: true, confirmationAccepted: true })
      .mockRejectedValueOnce(
        Object.assign(new Error("Envoi indisponible"), { code: "email_unavailable" }),
      );
    await expect(subscribeToWaitlist("client@exemple.fr", true)).resolves.toEqual({
      confirmationAccepted: true,
      newsletterConfirmationAccepted: false,
      newsletterError: {
        code: "email_unavailable",
        message: "L'e-mail de confirmation de la newsletter n'a pas pu être envoyé. Vous pouvez réessayer.",
      },
    });
  });

  it("explique un quota newsletter atteint sans perdre l'inscription", async () => {
    vi.mocked(invokeEdge)
      .mockResolvedValueOnce({ registered: true, confirmationAccepted: true })
      .mockRejectedValueOnce(Object.assign(new Error("rate_limited"), { code: "rate_limited" }));
    const result = await subscribeToWaitlist("client@exemple.fr", true);
    expect(result.confirmationAccepted).toBe(true);
    expect(result.newsletterConfirmationAccepted).toBe(false);
    expect(result.newsletterError?.code).toBe("rate_limited");
    expect(result.newsletterError?.message).toContain("Trop de tentatives");
  });

  it("utilise un message de repli quand l'erreur ne porte pas de code", async () => {
    vi.mocked(invokeEdge)
      .mockResolvedValueOnce({ registered: true, confirmationAccepted: true })
      .mockRejectedValueOnce(new Error("réseau"));
    const result = await subscribeToWaitlist("client@exemple.fr", true);
    expect(result.newsletterError).toEqual({
      code: "edge_error",
      message: "L'e-mail de confirmation de la newsletter n'a pas pu être envoyé. Vous pouvez réessayer.",
    });
  });

  it.each([
    { success: true },
    { success: true, mock: true },
    { registered: false, confirmationAccepted: true },
  ])("exige une confirmation explicite de l'inscription", async (result) => {
    vi.mocked(invokeEdge).mockResolvedValue(result);
    await expect(subscribeToWaitlist("client@exemple.fr")).rejects.toThrow("Enregistrement impossible");
  });

  it("remonte un refus serveur", async () => {
    vi.mocked(invokeEdge).mockRejectedValue(new Error("rate_limited"));
    await expect(subscribeToWaitlist("client@exemple.fr")).rejects.toThrow("rate_limited");
  });
});
