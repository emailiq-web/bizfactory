import { describe, it, expect, beforeEach } from "vitest";
import { cartRecovery } from "../lib/cartRecovery";

describe("cartRecovery", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("creates a session", () => {
    const session = cartRecovery.createSession("store_1", "test@test.com", "Test");
    expect(session.email).toBe("test@test.com");
    expect(session.storeId).toBe("store_1");
    expect(session.items).toHaveLength(0);
  });

  it("adds items to a session", () => {
    const session = cartRecovery.createSession("store_1", "test@test.com", "Test");
    cartRecovery.addItem(session.id, { productId: "prod_1", productName: "Test", price: 10, quantity: 2 });
    const sessions = cartRecovery.getActiveSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].items).toHaveLength(1);
  });

  it("tracks recovery stats", () => {
    const session = cartRecovery.createSession("store_1", "test@test.com", "Test");
    cartRecovery.addItem(session.id, { productId: "prod_1", productName: "Test", price: 50, quantity: 1 });
    cartRecovery.recover(session.id);
    const stats = cartRecovery.getStats();
    expect(stats.total).toBe(1);
    expect(stats.recovered).toBe(1);
    expect(stats.rate).toBe("100.0%");
  });
});
