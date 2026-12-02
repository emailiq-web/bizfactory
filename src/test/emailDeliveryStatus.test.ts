import { beforeEach, describe, expect, it, vi } from "vitest";
import { invokeEdge } from "../lib/edge";
import { sendTransactionalEmail } from "../lib/email";

vi.mock("../lib/edge", () => ({ invokeEdge: vi.fn() }));

describe("résultat d'envoi d'un e-mail transactionnel", () => {
  beforeEach(() => vi.mocked(invokeEdge).mockReset());

  it("refuse une réussite simulée par une ancienne fonction déployée", async () => {
    vi.mocked(invokeEdge).mockResolvedValue({ success: true, mock: true });
    await expect(sendTransactionalEmail("license_activated")).resolves.toEqual({
      success: false,
      error: "Envoi indisponible",
    });
  });

  it("n'annonce une réussite qu'après l'acceptation réelle du serveur", async () => {
    vi.mocked(invokeEdge).mockResolvedValue({ success: true });
    await expect(sendTransactionalEmail("license_activated")).resolves.toEqual({ success: true });
  });
});
