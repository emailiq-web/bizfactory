import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.hoisted(() => vi.fn());
const invokeEdgeMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/supabase", () => ({
  supabase: { rpc: rpcMock },
}));

vi.mock("../lib/edge", () => ({
  invokeEdge: invokeEdgeMock,
}));

import { joinWaitlist, sendWaitlistWelcome, subscribeToWaitlist } from "../lib/waitlist";

describe("liste d'attente — persistance serveur", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    invokeEdgeMock.mockReset();
  });

  it("enregistre l'e-mail via la RPC et transmet la valeur normalisée", async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });
    await expect(joinWaitlist("  Client@Exemple.fr ")).resolves.toBeUndefined();
    expect(rpcMock).toHaveBeenCalledWith("join_waitlist", { p_email: "  Client@Exemple.fr " });
  });

  it("accepte un doublon (la RPC retourne true)", async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });
    await expect(joinWaitlist("client@exemple.fr")).resolves.toBeUndefined();
  });

  it("propage l'erreur serveur pour que l'UI n'affiche pas de confirmation", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "email invalide" } });
    await expect(joinWaitlist("pas-un-email")).rejects.toThrow("email invalide");
  });

  it("rejette une réponse inattendue", async () => {
    rpcMock.mockResolvedValue({ data: false, error: null });
    await expect(joinWaitlist("client@exemple.fr")).rejects.toThrow("Enregistrement impossible");
  });
});

describe("liste d'attente — e-mail de confirmation", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    invokeEdgeMock.mockReset();
  });

  it("envoie uniquement l'adresse normalisée à l'Edge Function dédiée", async () => {
    invokeEdgeMock.mockResolvedValue({ success: true });
    await expect(sendWaitlistWelcome("  Client@Exemple.fr ")).resolves.toBeUndefined();
    expect(invokeEdgeMock).toHaveBeenCalledWith("waitlist-welcome", {
      email: "client@exemple.fr",
    });
  });

  it("refuse une adresse invalide avant tout appel réseau", async () => {
    await expect(sendWaitlistWelcome("pas-un-email")).rejects.toThrow("email_invalide");
    expect(invokeEdgeMock).not.toHaveBeenCalled();
  });

  it("enregistre puis demande la confirmation", async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });
    invokeEdgeMock.mockResolvedValue({ success: true });
    await expect(subscribeToWaitlist("client@exemple.fr")).resolves.toBeUndefined();
    expect(rpcMock).toHaveBeenCalledWith("join_waitlist", { p_email: "client@exemple.fr" });
    expect(invokeEdgeMock).toHaveBeenCalledWith("waitlist-welcome", {
      email: "client@exemple.fr",
    });
  });

  it("signale un échec d'envoi sans prétendre que la confirmation a été reçue", async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });
    invokeEdgeMock.mockRejectedValue(new Error("email_unavailable"));
    await expect(subscribeToWaitlist("client@exemple.fr")).rejects.toThrow(
      "EMAIL_CONFIRMATION_FAILED",
    );
  });

  it("ne tente aucun envoi si l'inscription a échoué", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "invalid_email" } });
    await expect(subscribeToWaitlist("pas-un-email")).rejects.toThrow("invalid_email");
    expect(invokeEdgeMock).not.toHaveBeenCalled();
  });
});
