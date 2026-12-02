import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendVerifiedPaymentReceipt } from "../../supabase/functions/_shared/paymentReceipt";
import { sendConfiguredEmail } from "../../supabase/functions/_shared/emailDelivery";

vi.mock("../../supabase/functions/_shared/emailDelivery", () => ({ sendConfiguredEmail: vi.fn() }));
vi.mock("../../supabase/functions/_shared/emailTemplates", () => ({
  selectEmailTemplate: vi.fn(() => ({ to: "buyer@example.test", subject: "Reçu", html: "<p>Reçu</p>" })),
}));
vi.mock("../../supabase/functions/_shared/checkout", () => ({
  FLOW_EARLY_ACCESS: "early_access", FLOW_KEY: "flow", FLOW_PACK: "pack", FLOW_PLAN: "plan",
  PLAN_LABELS: {}, expectedAmountCents: vi.fn(), userHasEarlyAccess: vi.fn(), verifyPaymentIntent: vi.fn(),
}));
vi.mock("../../supabase/functions/_shared/security", () => ({
  HttpError: class HttpError extends Error {
    constructor(public status: number, public code: string, message: string) { super(message); }
  },
}));

describe("reçu de commande après un paiement vérifié", () => {
  beforeEach(() => vi.mocked(sendConfiguredEmail).mockReset());

  it("réessaie après un échec et ne renvoie pas un reçu déjà accepté", async () => {
    let delivery: "new" | "failed" | "sent" = "new";
    const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
      if (name === "claim_payment_receipt") {
        return { data: delivery === "sent" ? "sent" : "claimed", error: null };
      }
      if (name === "finish_payment_receipt") {
        delivery = args.p_accepted ? "sent" : "failed";
        return { data: true, error: null };
      }
      throw new Error("unexpected rpc");
    });
    const order = {
      customer_email: "buyer@example.test", total: 10, order_currency: "EUR",
      payment_status: "paid", stripe_payment_id: "pi_receipt_test",
    };
    const db = {
      rpc,
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: order, error: null }) }) }) }),
    };
    const session = {
      id: "cs_live_receipt_test", livemode: true, payment_status: "paid",
      payment_intent: "pi_receipt_test", amount_total: 1000, currency: "eur",
    };
    const stripe = { checkout: { sessions: { retrieve: vi.fn(async () => session) } } };
    const event = {
      type: "checkout.session.completed", livemode: true,
      data: { object: { id: session.id, livemode: true, metadata: { bizfactory_flow: "store_order" } } },
    };
    vi.mocked(sendConfiguredEmail).mockRejectedValueOnce(new Error("provider unavailable"))
      .mockResolvedValueOnce({ mock: false });

    await expect(sendVerifiedPaymentReceipt(event as never, db as never, stripe as never))
      .rejects.toThrow("provider unavailable");
    expect(delivery).toBe("failed");

    await expect(sendVerifiedPaymentReceipt(event as never, db as never, stripe as never))
      .resolves.toBe(true);
    expect(delivery).toBe("sent");

    await expect(sendVerifiedPaymentReceipt(event as never, db as never, stripe as never))
      .resolves.toBe(true);
    expect(sendConfiguredEmail).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith("claim_payment_receipt", { p_reference: "pi_receipt_test" });
  });
});
