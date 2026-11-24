import { describe, expect, it, vi } from "vitest";
import { applyStoreRefund } from "../../supabase/functions/_shared/store-refund";

function event(type: string, obj: Record<string, unknown>) {
  return { type, data: { object: obj } } as any;
}

describe("applyStoreRefund", () => {
  it("ignore les événements non pertinents", async () => {
    const db = { rpc: vi.fn() };
    await expect(applyStoreRefund(event("checkout.session.completed", { payment_intent: "pi_1" }), db as any)).resolves.toBe(false);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("ne réapprovisionne pas sans payment_intent prouvé", async () => {
    const db = { rpc: vi.fn() };
    await expect(applyStoreRefund(event("charge.refunded", { id: "ch_1" }), db as any)).resolves.toBe(false);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("réapprovisionne sur charge.refunded avec payment_intent", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ error: null }) };
    await expect(applyStoreRefund(event("charge.refunded", { payment_intent: "pi_123" }), db as any)).resolves.toBe(true);
    expect(db.rpc).toHaveBeenCalledWith("restock_store_order_by_payment", { p_payment_id: "pi_123", p_reason: "refund" });
  });

  it("réapprovisionne sur refund.updated réussi", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ error: null }) };
    await expect(applyStoreRefund(event("refund.updated", { payment_intent: "pi_123", status: "succeeded" }), db as any)).resolves.toBe(true);
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });

  it("ignore refund non réussi", async () => {
    const db = { rpc: vi.fn() };
    await expect(applyStoreRefund(event("refund.updated", { payment_intent: "pi_123", status: "failed" }), db as any)).resolves.toBe(false);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("réapprovisionne seulement sur litige perdu / fonds reversés", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ error: null }) };
    await expect(applyStoreRefund(event("charge.dispute.closed", { payment_intent: "pi_1", status: "won" }), db as any)).resolves.toBe(false);
    await expect(applyStoreRefund(event("charge.dispute.closed", { payment_intent: "pi_1", status: "lost" }), db as any)).resolves.toBe(true);
    await expect(applyStoreRefund(event("charge.dispute.funds_reverted", { payment_intent: "pi_2", status: "needs_response" }), db as any)).resolves.toBe(true);
    expect(db.rpc).toHaveBeenCalledWith("restock_store_order_by_payment", { p_payment_id: "pi_1", p_reason: "dispute" });
    expect(db.rpc).toHaveBeenCalledWith("restock_store_order_by_payment", { p_payment_id: "pi_2", p_reason: "dispute" });
  });
});
