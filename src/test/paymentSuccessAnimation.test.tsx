import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { PaymentSuccessAnimation } from "../components/PaymentSuccessAnimation";

/** jsdom ne fournit ni canvas 2D, ni ResizeObserver, ni matchMedia : on les simule. */
function installDomGuards(reducedMotion = false) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null as never);

  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );

  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: reducedMotion && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

const props = {
  planName: "Starter",
  amount: 29,
  paymentMethod: "card" as const,
  reference: "BF-STARTER-8K4D",
  onComplete: vi.fn(),
};

describe("PaymentSuccessAnimation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    props.onComplete.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("affiche les données réelles de la commande BizFactory", () => {
    installDomGuards();
    render(<PaymentSuccessAnimation {...props} />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Starter");
    expect(text).toMatch(/29,00\s€/);
    expect(text).toContain("BF-STARTER-8K4D");
    expect(text).toContain("Carte bancaire");
  });

  it("ne contient aucune donnée de la maquette d'origine", () => {
    installDomGuards();
    render(<PaymentSuccessAnimation {...props} />);
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/Paylume/i);
    expect(text).not.toContain("₹");
    expect(text).not.toContain("Visa");
    expect(text).not.toContain("24891");
    expect(document.querySelector("button.pay")).toBeNull();
  });

  it("démarre la timeline puis permet de continuer vers la licence", () => {
    installDomGuards();
    render(<PaymentSuccessAnimation {...props} />);
    const stage = document.getElementById("psa-stage");
    expect(stage).not.toBeNull();
    expect(stage?.classList.contains("s-done")).toBe(false);

    act(() => {
      vi.advanceTimersByTime(9700);
    });
    expect(stage?.classList.contains("s-done")).toBe(true);

    const continueButton = screen.getByRole("button", { name: /continuer vers ma licence/i });
    expect(continueButton).toBeEnabled();
    act(() => continueButton.click());
    expect(props.onComplete).toHaveBeenCalledTimes(1);
  });

  it("respecte prefers-reduced-motion : état final immédiat", () => {
    installDomGuards(true);
    render(<PaymentSuccessAnimation {...props} />);
    const stage = document.getElementById("psa-stage");
    expect(stage?.classList.contains("reduced")).toBe(true);
    expect(stage?.classList.contains("s-done")).toBe(true);
    expect(screen.getByRole("button", { name: /continuer vers ma licence/i })).toBeEnabled();
  });
});
