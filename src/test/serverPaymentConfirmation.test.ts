import { describe, expect, it, vi } from "vitest";
import { applyPaymentIntentConfirmation } from "../../supabase/functions/_shared/payment-confirmation";
import { FLOW_EARLY_ACCESS, FLOW_KEY, FLOW_PACK, FLOW_PLAN } from "../../supabase/functions/_shared/checkout";

type Service = Parameters<typeof applyPaymentIntentConfirmation>[1];
type Event = Parameters<typeof applyPaymentIntentConfirmation>[0];

function makeService(options: { eligible?: boolean; rpcError?: string } = {}) {
  const rpc = vi.fn().mockResolvedValue({ error: options.rpcError ? new Error(options.rpcError) : null });
  const service = {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: options.eligible ? { user_id: "user-123" } : null,
            error: null,
          }),
        }),
      }),
    }),
    rpc,
  };
  return { service: service as unknown as Service, rpc };
}

function makeEvent(overrides: Partial<{
  type: string;
  amount: number;
  currency: string;
  metadata: Record<string, string> | null;
}> = {}): Event {
  const metadata = overrides.metadata === undefined
    ? {
        [FLOW_KEY]: FLOW_PLAN,
        product_id: "starter",
        user_id: "user-123",
      }
    : overrides.metadata;
  return {
    type: overrides.type ?? "payment_intent.succeeded",
    data: {
      object: {
        id: "pi_test_123",
        status: "succeeded",
        amount: overrides.amount ?? 2900,
        currency: overrides.currency ?? "eur",
        metadata,
      },
    },
  } as unknown as Event;
}

/** Le webhook ne délivre rien sans vérification du PaymentIntent par la base. */
describe("applyPaymentIntentConfirmation", () => {
  it("ignore un événement qui n'est pas un paiement réussi", async () => {
    const { service, rpc } = makeService();
    const result = await applyPaymentIntentConfirmation(makeEvent({ type: "payment_intent.created" }), service);
    expect(result).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("ignore un paiement boutique sans marqueur BizFactory", async () => {
    const { service, rpc } = makeService();
    const result = await applyPaymentIntentConfirmation(makeEvent({ metadata: null }), service);
    expect(result).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejette des métadonnées incomplètes avant toute écriture", async () => {
    const { service, rpc } = makeService();
    await expect(
      applyPaymentIntentConfirmation(makeEvent({
        metadata: { [FLOW_KEY]: FLOW_PLAN, product_id: "starter" },
      }), service),
    ).rejects.toThrow("invalid_metadata");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("accorde l'accès anticipé après vérification du montant de 35 €", async () => {
    const { service, rpc } = makeService();
    const result = await applyPaymentIntentConfirmation(makeEvent({
      amount: 3500,
      metadata: { [FLOW_KEY]: FLOW_EARLY_ACCESS, product_id: "early_access", user_id: "user-123" },
    }), service);

    expect(result).toBe(true);
    expect(rpc).toHaveBeenCalledWith("grant_early_access", {
      p_payment_intent_id: "pi_test_123",
      p_user_id: "user-123",
      p_amount_cents: 3500,
      p_currency: "eur",
    });
  });

  it("délivre une licence mensuelle au prix plein sans accès anticipé", async () => {
    const { service, rpc } = makeService();
    const result = await applyPaymentIntentConfirmation(makeEvent(), service);

    expect(result).toBe(true);
    expect(rpc).toHaveBeenCalledWith("issue_payment_license", expect.objectContaining({
      p_plan: "starter",
      p_plan_label: "Starter",
      p_amount_cents: 2900,
      p_is_lifetime: false,
    }));
  });

  it("accepte le tarif -60 % uniquement pour un utilisateur éligible", async () => {
    const { service, rpc } = makeService({ eligible: true });
    const result = await applyPaymentIntentConfirmation(makeEvent({ amount: 1160 }), service);
    expect(result).toBe(true);
    expect(rpc).toHaveBeenCalledWith("issue_payment_license", expect.objectContaining({
      p_amount_cents: 1160,
    }));
  });

  it("refuse le tarif remisé pour un utilisateur non éligible", async () => {
    const { service, rpc } = makeService({ eligible: false });
    await expect(applyPaymentIntentConfirmation(makeEvent({ amount: 1160 }), service))
      .rejects.toThrow("amount_mismatch");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("délivre un pack lifetime sans remise", async () => {
    const { service, rpc } = makeService({ eligible: true });
    const result = await applyPaymentIntentConfirmation(makeEvent({
      amount: 9900,
      metadata: { [FLOW_KEY]: FLOW_PACK, product_id: "pack_fashion", user_id: "user-123" },
    }), service);

    expect(result).toBe(true);
    expect(rpc).toHaveBeenCalledWith("issue_payment_license", expect.objectContaining({
      p_plan: "pack_fashion",
      p_plan_label: "Fashion Empire Pro",
      p_amount_cents: 9900,
      p_is_lifetime: true,
    }));
  });

  it("propage une erreur RPC au lieu de confirmer une délivrance", async () => {
    const { service } = makeService({ rpcError: "rpc_failed" });
    await expect(applyPaymentIntentConfirmation(makeEvent(), service))
      .rejects.toThrow("issue_payment_license_failed");
  });
});
