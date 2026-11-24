import { describe, expect, it, vi } from "vitest";
import { applyStorePayment } from "../../supabase/functions/_shared/store-payment";

type Event = Parameters<typeof applyStorePayment>[0];

function makeEvent(overrides: Partial<{
  type: string;
  paymentStatus: string;
  flow: string;
  noMetadata: boolean;
  amountTotal: number | null;
  currency: string | null;
  paymentIntent: string | { id: string } | null;
}> = {}): Event {
  const metadata = overrides.noMetadata
    ? null
    : { bizfactory_flow: overrides.flow ?? "store_order" };
  return {
    type: overrides.type ?? "checkout.session.completed",
    data: {
      object: {
        id: "cs_test_123",
        payment_status: overrides.paymentStatus ?? "paid",
        amount_total: overrides.amountTotal ?? 2599,
        currency: overrides.currency ?? "eur",
        payment_intent: overrides.paymentIntent === undefined ? "pi_test_123" : overrides.paymentIntent,
        metadata,
      },
    },
  } as unknown as Event;
}

/** La commande boutique n'est finalisée que sur une session réellement payée. */
describe("applyStorePayment", () => {
  it("ignore un événement autre que la finalisation d'une session", async () => {
    const rpc = vi.fn();
    const result = await applyStorePayment(makeEvent({ type: "checkout.session.created" }), { rpc });
    expect(result).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("ignore une session sans marqueur de commande boutique", async () => {
    const rpc = vi.fn();
    const result = await applyStorePayment(makeEvent({ noMetadata: true }), { rpc });
    expect(result).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("ne finalise pas une session completed non payée", async () => {
    const rpc = vi.fn();
    const result = await applyStorePayment(makeEvent({ paymentStatus: "unpaid" }), { rpc });
    expect(result).toBe(true);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("finalise une session payée avec le montant et le moyen de paiement", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const result = await applyStorePayment(makeEvent(), { rpc });

    expect(result).toBe(true);
    expect(rpc).toHaveBeenCalledWith("finish_store_checkout", {
      p_session: "cs_test_123",
      p_paid: true,
      p_minor: 2599,
      p_currency: "eur",
      p_payment: "pi_test_123",
    });
  });

  it("finalise une session expirée comme non payée", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const result = await applyStorePayment(makeEvent({ type: "checkout.session.expired" }), { rpc });

    expect(result).toBe(true);
    expect(rpc).toHaveBeenCalledWith("finish_store_checkout", expect.objectContaining({
      p_session: "cs_test_123",
      p_paid: false,
    }));
  });

  it("n'envoie aucun identifiant de paiement si Stripe renvoie un objet", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await applyStorePayment(makeEvent({ paymentIntent: { id: "pi_test_123" } }), { rpc });
    expect(rpc).toHaveBeenCalledWith("finish_store_checkout", expect.objectContaining({
      p_payment: null,
    }));
  });

  it("propage une erreur RPC plutôt que de confirmer la commande", async () => {
    const failure = new Error("rpc_failed");
    const rpc = vi.fn().mockResolvedValue({ error: failure });
    await expect(applyStorePayment(makeEvent(), { rpc })).rejects.toBe(failure);
  });
});
