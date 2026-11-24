import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BottomNavBar from "../components/ui/bottom-nav-bar";

// jsdom does not implement matchMedia (required by framer-motion's useReducedMotion)
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe("BottomNavBar", () => {
  const journey = [
    { label: "Décrivez votre idée", icon: () => <span /> },
    { label: "Votre boutique", icon: () => <span /> },
    { label: "Vos produits", icon: () => <span /> },
    { label: "Paiements & commandes", icon: () => <span /> },
    { label: "Prêt à vendre", icon: () => <span /> },
  ];

  it("renders a navigation landmark with the Bottom Navigation label", () => {
    render(<BottomNavBar />);
    expect(screen.getByRole("navigation", { name: "Bottom Navigation" })).toBeInTheDocument();
  });

  it("renders all default nav items as accessible buttons", () => {
    render(<BottomNavBar />);
    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Portfolio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Transactions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Messages" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rewards" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Profile" })).toBeInTheDocument();
  });

  it("marks the default active item when defaultIndex is set", () => {
    render(<BottomNavBar defaultIndex={2} />);
    const transactions = screen.getByRole("button", { name: "Transactions" });
    expect(transactions).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("marks the clicked item as active and calls onNavigate", () => {
    const onNavigate = vi.fn();
    render(<BottomNavBar onNavigate={onNavigate} />);

    const rewards = screen.getByRole("button", { name: "Rewards" });
    fireEvent.click(rewards);

    expect(rewards).toHaveAttribute("aria-current", "page");
    expect(onNavigate).toHaveBeenCalledWith(4);
  });

  it("suit l'étape pilotée par la route, pas l'index initial", () => {
    const { rerender } = render(<BottomNavBar items={journey} activeIndex={0} defaultIndex={2} />);
    expect(screen.getByRole("button", { name: "Décrivez votre idée" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Vos produits" })).not.toHaveAttribute("aria-current");

    // Changement de route sans rechargement : la barre doit suivre le parcours.
    rerender(<BottomNavBar items={journey} activeIndex={2} defaultIndex={2} />);
    expect(screen.getByRole("button", { name: "Vos produits" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Décrivez votre idée" })).not.toHaveAttribute("aria-current");
  });

  it("n'annonce aucune étape active hors du parcours", () => {
    render(<BottomNavBar items={journey} activeIndex={-1} />);
    for (const item of journey) {
      expect(screen.getByRole("button", { name: item.label })).not.toHaveAttribute("aria-current");
    }
  });

  it("en mode piloté, un clic navigue sans déclarer une étape active incohérente", () => {
    const onNavigate = vi.fn();
    render(<BottomNavBar items={journey} activeIndex={0} onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole("button", { name: "Prêt à vendre" }));
    expect(onNavigate).toHaveBeenCalledWith(4);
    // Le parent seule met à jour la route : l'ancienne étape reste affichée
    // jusqu'au changement d'URL, plutôt qu'un état local contradictoire.
    expect(screen.getByRole("button", { name: "Décrivez votre idée" })).toHaveAttribute("aria-current", "page");
  });

  it("renders custom items when the items prop is provided", () => {
    render(
      <BottomNavBar
        items={[
          { label: "Dashboard", icon: () => <span data-testid="dash-icon" /> },
          { label: "Settings", icon: () => <span data-testid="settings-icon" /> },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Home" })).not.toBeInTheDocument();
  });
});
