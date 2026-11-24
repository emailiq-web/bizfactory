import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ load: vi.fn(), transition: vi.fn() }));
vi.mock("../lib/supabase", () => ({
  supabase: { from: () => ({ select: mocks.load }) },
}));
vi.mock("../lib/storeCatalog", () => ({ transitionStoreOrder: mocks.transition }));
vi.mock("../lib/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("framer-motion", () => ({
  m: {
    div: ({ children }: any) => <div>{children}</div>,
    tr: ({ children }: any) => <tr>{children}</tr>,
  },
}));
vi.mock("../components/ui/dialog", () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
import Orders from "../pages/dashboard/Orders";

const order = {
  id: "order-1",
  customer_name: "Client Test",
  customer_email: "client@example.com",
  total: 20,
  status: "pending",
  payment_status: "paid",
  items: [],
};

describe("commandes du marchand", () => {
  beforeEach(() => {
    mocks.load.mockReset();
    mocks.transition.mockReset();
  });

  it("affiche une erreur de chargement et permet de réessayer", async () => {
    mocks.load
      .mockResolvedValueOnce({ data: null, error: new Error("offline") })
      .mockResolvedValueOnce({ data: [order], error: null });
    render(<Orders />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger");
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Client Test")).toBeInTheDocument();
  });

  it("ne présente pas un statut comme enregistré si la RPC serveur le refuse", async () => {
    mocks.load.mockResolvedValue({ data: [order], error: null });
    mocks.transition.mockRejectedValue(new Error("refusé"));
    render(<Orders />);
    const row = (await screen.findByText("Client Test")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button"));
    fireEvent.click(screen.getByRole("button", { name: "Shipped" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("n'a pas pu être enregistré");
    expect(mocks.transition).toHaveBeenCalledWith("order-1", "shipped");
    await waitFor(() => expect(within(row).getByText("Pending")).toBeInTheDocument());
    // « Remboursée » ne doit pas être une action sélectionnable : aucun
    // remboursement n'est déclenché depuis ce menu de suivi logistique.
    expect(screen.queryByRole("button", { name: /Refunded|Rembours/ })).not.toBeInTheDocument();
  });
});
