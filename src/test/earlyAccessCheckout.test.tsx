import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { invokeEdge } from "../lib/edge";
import { clearEarlyAccessCache, hasEarlyAccess } from "../lib/earlyAccess";
import PlanCheckout from "../pages/PlanCheckout";

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { id: "buyer", email: "client@example.test" }, isLoading: false }),
}));
vi.mock("../lib/edge", () => ({ invokeEdge: vi.fn() }));
vi.mock("../lib/supabase", () => ({ supabase: {} }));
vi.mock("../lib/data/index", () => ({ data: { auth: { getCurrentUser: () => null } } }));
vi.mock("../lib/data/helpers", () => ({ persistUser: vi.fn() }));
vi.mock("../components/Navbar", () => ({ Navbar: () => null }));
vi.mock("../components/EarlyAccessShell", () => ({
  EarlyAccessFooter: () => null,
  EarlyAccessTopbar: () => null,
}));
vi.mock("../components/PaymentSuccessAnimation", () => ({ PaymentSuccessAnimation: () => null }));

const confirmedPurchase = {
  status: "succeeded",
  productId: "early_access",
  earlyAccess: true,
  reference: "BF-EARLY-TEST",
  grantedAt: "2026-11-30T12:00:00Z",
  amount: 3500,
};

function showCheckout(query: string) {
  render(
    <MemoryRouter initialEntries={[`/plan-checkout/early_access?${query}`]}>
      <Routes>
        <Route path="/plan-checkout/:planId" element={<PlanCheckout />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("retour Stripe de l'accès anticipé", () => {
  beforeEach(() => {
    vi.mocked(invokeEdge).mockReset();
    clearEarlyAccessCache();
    sessionStorage.clear();
  });

  it("confirme l'achat avec l'ID ajouté par Stripe à une ancienne URL de retour", async () => {
    vi.mocked(invokeEdge).mockResolvedValue(confirmedPurchase);
    showCheckout("payment_intent=%7BPAYMENT_INTENT_ID%7D&payment_intent=pi_confirmed");

    await screen.findByRole("heading", { name: "Accès anticipé activé !" });
    expect(invokeEdge).toHaveBeenCalledExactlyOnceWith("confirm-payment", {
      paymentIntentId: "pi_confirmed",
      productId: "early_access",
    });
    expect(hasEarlyAccess("buyer")).toBe(true);
  });

  it.each([
    { ...confirmedPurchase, status: "processing" },
    { ...confirmedPurchase, productId: "starter" },
    { ...confirmedPurchase, reference: null },
  ])("attend une confirmation complète pour l'offre et permet de la revérifier", async (response) => {
    vi.mocked(invokeEdge).mockResolvedValueOnce(response).mockResolvedValueOnce(confirmedPurchase);
    showCheckout("payment_intent=pi_pending");

    await screen.findByRole("alert");
    expect(screen.queryByRole("heading", { name: "Accès anticipé activé !" })).not.toBeInTheDocument();
    expect(hasEarlyAccess("buyer")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Revérifier le paiement" }));

    await screen.findByRole("heading", { name: "Accès anticipé activé !" });
    expect(vi.mocked(invokeEdge).mock.calls.map(([name]) => name)).toEqual(["confirm-payment", "confirm-payment"]);
  });
});
