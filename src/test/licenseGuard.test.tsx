import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  maybeSingle: vi.fn(),
  getUser: vi.fn(),
}));

// Le guard doit lire le rôle depuis useAuth (profil serveur), jamais depuis
// supabase.auth.getUser() dont le user_metadata est modifiable par le client.
vi.mock("../context/AuthContext", () => ({ useAuth: () => mocks.useAuth() }));

import { LicenseGuard } from "../components/LicenseGuard";

type GuardUser = {
  id: string;
  role: string;
  license_active: boolean;
  license_key?: string | null;
  user_metadata?: { role?: string };
};

const activeRow = { status: "active", expires_at: null };

function setAuth(user: GuardUser | null, isLoading = false) {
  const supabase = {
    auth: { getUser: mocks.getUser },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({ maybeSingle: mocks.maybeSingle })),
      })),
    })),
  };
  mocks.useAuth.mockReturnValue({ user, supabase, isLoading });
}

function renderGuard() {
  return render(
    <MemoryRouter initialEntries={["/dashboard?tab=stats"]}>
      <Routes>
        <Route
          path="/dashboard"
          element={
            <LicenseGuard>
              <div>Contenu dashboard</div>
            </LicenseGuard>
          }
        />
        <Route path="/login" element={<div>Page login</div>} />
        <Route path="/license-activation" element={<div>Page activation</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("LicenseGuard — autorité du profil et expiration réelle", () => {
  beforeEach(() => {
    mocks.useAuth.mockReset();
    mocks.maybeSingle.mockReset();
    mocks.getUser.mockReset();
    mocks.maybeSingle.mockResolvedValue({ data: activeRow, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { user_metadata: { role: "free" } } } });
  });

  it("attend la restauration de session avant de décider", () => {
    setAuth(null, true);
    renderGuard();
    expect(document.querySelector(".animate-spin")).toBeInTheDocument();
    expect(screen.queryByText("Page login")).not.toBeInTheDocument();
  });

  it("envoie un visiteur non connecté vers /login en conservant la destination", () => {
    setAuth(null);
    renderGuard();
    expect(screen.getByText("Page login")).toBeInTheDocument();
  });

  it("laisse entrer un utilisateur avec licence active et non expirée", async () => {
    setAuth({ id: "u1", role: "free", license_active: true, license_key: "BF-PRO-123456" });
    renderGuard();
    expect(await screen.findByText("Contenu dashboard")).toBeInTheDocument();
    expect(mocks.maybeSingle).toHaveBeenCalledTimes(1);
  });

  it("accepte une date d'expiration future", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: { status: "active", expires_at: new Date(Date.now() + 86_400_000).toISOString() },
      error: null,
    });
    setAuth({ id: "u2", role: "free", license_active: true, license_key: "BF-PRO-222222" });
    renderGuard();
    expect(await screen.findByText("Contenu dashboard")).toBeInTheDocument();
  });

  it.each(["expired", "revoked"])("refuse le statut %s même si license_active est vrai", async (status) => {
    mocks.maybeSingle.mockResolvedValue({ data: { status, expires_at: null }, error: null });
    setAuth({ id: "u3", role: "free", license_active: true, license_key: "BF-PRO-333333" });
    renderGuard();
    expect(await screen.findByText("Page activation")).toBeInTheDocument();
  });

  it("refuse une clé dont la date d'expiration est dépassée", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: { status: "active", expires_at: new Date(Date.now() - 86_400_000).toISOString() },
      error: null,
    });
    setAuth({ id: "u4", role: "free", license_active: true, license_key: "BF-PRO-444444" });
    renderGuard();
    expect(await screen.findByText("Page activation")).toBeInTheDocument();
  });

  it("refuse un profil dont la licence est inactive", async () => {
    setAuth({ id: "u5", role: "free", license_active: false, license_key: "BF-PRO-555555" });
    renderGuard();
    expect(await screen.findByText("Page activation")).toBeInTheDocument();
  });

  it("laisse entrer un admin d'après son rôle profil, sans licence active", () => {
    setAuth({ id: "admin-1", role: "admin", license_active: false });
    renderGuard();
    expect(screen.getByText("Contenu dashboard")).toBeInTheDocument();
    expect(mocks.maybeSingle).not.toHaveBeenCalled();
  });

  it("ne laisse pas un user_metadata.role='admin' contourner le guard", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { user_metadata: { role: "admin" } } } });
    setAuth({
      id: "escalade-1",
      role: "free",
      license_active: false,
      license_key: "BF-FREE-000000",
      user_metadata: { role: "admin" },
    });
    renderGuard();
    expect(await screen.findByText("Page activation")).toBeInTheDocument();
    expect(screen.queryByText("Contenu dashboard")).not.toBeInTheDocument();
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("refuse l'accès si la lecture de license_keys est refusée (fail-closed)", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: { message: "row-level security" } });
    setAuth({ id: "u6", role: "free", license_active: true, license_key: "BF-PRO-666666" });
    renderGuard();
    expect(await screen.findByText("Page activation")).toBeInTheDocument();
    expect(screen.queryByText("Contenu dashboard")).not.toBeInTheDocument();
  });

  it("laisse entrer le plan Free sans clé de licence", () => {
    setAuth({ id: "u7", role: "free", license_active: true });
    renderGuard();
    expect(screen.getByText("Contenu dashboard")).toBeInTheDocument();
    expect(mocks.maybeSingle).not.toHaveBeenCalled();
  });
});
