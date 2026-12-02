import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// useAuth est la source de vérité pour le rôle et l'état de chargement.
const mockUseAuth = vi.fn();
const mockMaintenance = vi.fn();
vi.mock("../context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock("../lib/resselMaintenance", () => ({
  useResselMaintenance: () => mockMaintenance(),
}));

import { ResselGuard } from "../components/ResselGuard";

const setAuth = (user: unknown, isLoading = false) =>
  mockUseAuth.mockReturnValue({ user, isLoading });

function renderGuard() {
  return render(
    <MemoryRouter initialEntries={["/ressel"]}>
      <Routes>
        <Route
          path="/ressel"
          element={
            <ResselGuard>
              <div>Contenu Ressel</div>
            </ResselGuard>
          }
        />
        <Route path="/login" element={<div>Page login</div>} />
        <Route path="/packs" element={<div>Page packs</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ResselGuard — rechargement et autorité", () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockMaintenance.mockReturnValue({ data: false });
  });

  it("bloque un revendeur pendant la maintenance tout en laissant entrer l’admin", () => {
    mockMaintenance.mockReturnValue({ data: true });
    setAuth({ id: "merchant-a", role: "ressel" });
    const view = renderGuard();
    expect(screen.getByRole("status")).toHaveTextContent("Ressel est en maintenance");
    expect(screen.queryByText("Contenu Ressel")).not.toBeInTheDocument();
    view.unmount();

    setAuth({ id: "admin-a", role: "admin" });
    renderGuard();
    expect(screen.getByText("Contenu Ressel")).toBeInTheDocument();
  });

  it("attend la restauration de la session avant de décider (rechargement)", () => {
    // Pendant le rechargement, même sans user connu, on ne redirige pas :
    // l'utilisateur autorisé ne doit pas être renvoyé vers /login.
    setAuth(null, true);
    renderGuard();
    expect(screen.queryByText("Page login")).not.toBeInTheDocument();
    expect(screen.queryByText("Contenu Ressel")).not.toBeInTheDocument();
    expect(document.querySelector(".animate-spin")).toBeInTheDocument();
  });

  it("laisse entrer un revendeur après rechargement (licence active)", () => {
    setAuth({
      id: "merchant-a",
      role: "ressel",
      license_active: true,
      license_key: "BF-RESEL-XXXX",
    });
    renderGuard();
    expect(screen.getByText("Contenu Ressel")).toBeInTheDocument();
  });

  it("laisse entrer un admin après rechargement", () => {
    setAuth({ id: "admin-1", role: "admin", license_active: true });
    renderGuard();
    expect(screen.getByText("Contenu Ressel")).toBeInTheDocument();
  });

  it("ne lie pas l'accès Ressel à la licence globale (gérée par LicenseGuard)", () => {
    // Le rôle est la source d'autorité : une licence inactive n'est PAS un
    // motif de refus ici, sinon on afficherait deux messages contradictoires.
    setAuth({ id: "merchant-a", role: "ressel", license_active: false, license_key: null });
    renderGuard();
    expect(screen.getByText("Contenu Ressel")).toBeInTheDocument();
  });

  it("renvoie vers /login un visiteur non connecté une fois la session chargée", () => {
    setAuth(null, false);
    renderGuard();
    expect(screen.getByText("Page login")).toBeInTheDocument();
  });

  it("renvoie vers /packs un rôle expiré/non autorisé (free)", () => {
    setAuth({ id: "free-1", role: "free", license_active: true });
    renderGuard();
    expect(screen.getByText("Page packs")).toBeInTheDocument();
  });

  it("garde deux comptes marchands distincts sans confusion de contexte", () => {
    // Deux revendeurs différents sont autorisés l'un après l'autre : le guard
    // ne fige pas le premier compte. Le cloisonnement des données est assuré,
    // lui, par resselCacheKey(user.id) (voir resselAccess.test.ts).
    setAuth({ id: "merchant-a", role: "ressel", license_active: true });
    const a = renderGuard();
    expect(screen.getByText("Contenu Ressel")).toBeInTheDocument();
    a.unmount();

    setAuth({ id: "merchant-b", role: "ressel", license_active: true });
    const b = renderGuard();
    expect(screen.getByText("Contenu Ressel")).toBeInTheDocument();
    expect(screen.queryByText("Page packs")).not.toBeInTheDocument();
    expect(screen.queryByText("Page login")).not.toBeInTheDocument();
    b.unmount();
  });
});
