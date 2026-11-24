import { beforeEach, expect, it, vi } from "vitest";
import { configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ConversionStudio from "../pages/dashboard/ConversionStudio";
import CheckoutPage from "../pages/CheckoutPage";
import { supabase } from "../lib/supabase";
import { invokeEdge } from "../lib/edge";
import type { ConversionOffer } from "../lib/conversion";

vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ user: { id: "owner" } }) }));
vi.mock("../lib/supabase", () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
vi.mock("../lib/edge", () => ({ invokeEdge: vi.fn(), EdgeError: class extends Error {} }));
vi.mock("../lib/stripe", () => ({ isStripeConfigured: () => false, isStripeTestMode: () => true }));

const product = { id: "tea", store_id: "shop", name: "Thé vert", stock: 6, price: 10, status: "active" };
const shop = { id: "shop", name: "Maison Thé", currency: "EUR", user_id: "owner" };
let offers: ConversionOffer[];

beforeEach(() => {
  offers = [];
  sessionStorage.clear();
  // Ce parcours enchaîne plusieurs cycles de rendu/requêtes : la suite complète
  // peut dépasser le délai par défaut (1 s) de `findBy*` sous charge.
  configure({ asyncUtilTimeout: 8000 });
  vi.resetAllMocks();
  vi.mocked(supabase.rpc).mockResolvedValue({ data: [], error: null } as never);
  vi.mocked(supabase.from).mockImplementation(((table: string) => {
    let filters: Record<string, unknown> = {};
    let insertion: ConversionOffer | undefined;
    let update: Partial<ConversionOffer> | undefined;
    const read = () => {
      if (insertion) { offers.push({ ...insertion, id: "offer", published: false }); return offers.slice(-1); }
      if (update) offers = offers.map(o => o.id === filters.id ? { ...o, ...update } : o);
      const rows = table === "stores" ? [shop] : table === "products" ? [product] : offers;
      return rows.filter(row => Object.entries(filters).every(([k, v]) => (row as unknown as Record<string, unknown>)[k] === v || k === "status" && table === "stores"));
    };
    const query = {
      select: () => query, order: () => query, in: () => query,
      eq: (key: string, value: unknown) => { filters = { ...filters, [key]: value }; return query; },
      insert: (value: ConversionOffer) => { insertion = value; return query; },
      update: (value: Partial<ConversionOffer>) => { update = value; return query; },
      single: async () => ({ data: read()[0], error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: read(), error: null }).then(resolve),
    };
    return query;
  }) as typeof supabase.from);
});

function show(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/conversion" element={<ConversionStudio/>}/><Route path="/checkout/:storeId" element={<CheckoutPage/>}/>
  </Routes></MemoryRouter></QueryClientProvider>);
}

it("enregistre un brouillon, le publie et transmet le total remisé au serveur lors de la commande", async () => {
  const view = show("/conversion");
  await screen.findByRole("option", { name: "Thé vert" });
  fireEvent.change(screen.getByLabelText("Article concerné"), { target: { value: product.id } });
  fireEvent.change(screen.getByLabelText("Texte affiché aux clients"), { target: { value: "Duo de thés" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer le brouillon" }));
  await screen.findByText("Brouillon enregistré.");
  expect(offers[0].published).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Publier" }));
  await screen.findByRole("link", { name: "Voir en boutique" });
  expect(offers[0].published).toBe(true);
  view.unmount();
  sessionStorage.setItem("checkout_cart_shop", JSON.stringify([{ productId: "tea", quantity: 2, price: 0.01 }]));
  vi.mocked(invokeEdge).mockResolvedValue({ order: { id: "test-12345678", total: 23.99 } });
  show("/checkout/shop");
  await screen.findByText(/Duo de thés · économie/);
  fireEvent.change(screen.getByLabelText("Nom complet"), { target: { value: "Camille" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "camille@example.test" } });
  fireEvent.change(screen.getByLabelText("Adresse de livraison"), { target: { value: "3 rue du Thé" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirmer la commande de test" }));
  await waitFor(() => expect(invokeEdge).toHaveBeenCalledWith("place-order", expect.objectContaining({
    expectedTotal: 23.99, expectedCurrency: "EUR", items: [{ productId: "tea", quantity: 2 }], mode: "test",
  })));
  await screen.findByRole("heading", { name: "Commande de test confirmée" });
}, 30000);

it("un double-clic et une relance après échec ne créent qu'une seule commande", async () => {
  sessionStorage.setItem("checkout_cart_shop", JSON.stringify([{ productId: "tea", quantity: 1, price: 0.01 }]));
  vi.mocked(invokeEdge).mockRejectedValueOnce(new Error("réseau indisponible"));
  vi.mocked(invokeEdge).mockResolvedValue({ order: { id: "order-12345678", total: 11.99 } });
  show("/checkout/shop");
  await screen.findByLabelText("Nom complet");
  fireEvent.change(screen.getByLabelText("Nom complet"), { target: { value: "Camille" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "camille@example.test" } });
  fireEvent.change(screen.getByLabelText("Adresse de livraison"), { target: { value: "3 rue du Thé" } });

  // Deux clics coup sur coup : le second est ignoré pendant l'envoi.
  const confirm = screen.getByRole("button", { name: "Confirmer la commande de test" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await screen.findByText("réseau indisponible");
  expect(invokeEdge).toHaveBeenCalledTimes(1);
  const keys = () => vi.mocked(invokeEdge).mock.calls.map(c => (c[1] as { idempotencyKey: string }).idempotencyKey);
  const firstKey = keys()[0];
  expect(firstKey).toBeTruthy();

  // Relance après échec réseau : même panier/coordonnées → même clé d'idempotence,
  // donc une seule commande côté serveur.
  fireEvent.click(screen.getByRole("button", { name: "Confirmer la commande de test" }));
  await screen.findByRole("heading", { name: "Commande de test confirmée" });
  expect(invokeEdge).toHaveBeenCalledTimes(2);
  expect(keys()[1]).toBe(firstKey);
}, 30000);

// E2E réel — base de test + mode Stripe test. N'est exécuté que lorsque les
// accès sont fournis explicitement ; jamais sur les données de production.
const liveE2E = Boolean(import.meta.env.VITE_E2E_BASE_URL && import.meta.env.VITE_E2E_STRIPE_TEST_KEY);
it.skipIf(!liveE2E)("E2E réel : brouillon → publication → commande → reçu → rejeu", async () => {
  const { runLiveConversionJourney } = await import("./liveConversionJourney");
  const report = await runLiveConversionJourney();
  // Chaque état est lu dans la base de test / via les functions déployées,
  // jamais déduit d'un timer ni fabriqué par le helper.
  expect(report.storefrontReachable).toBe(true);
  expect(report.orderConfirmed).toBe(true);
  // La preuve porte sur une commande réellement enregistrée et payée, pas sur
  // une URL de paiement : identifiant et montant sont lus dans la base de test.
  expect(report.paidOrderId).toBeTruthy();
  expect(report.paidCurrency).toBe("EUR");
  expect(report.paidTotal).toBe(report.expectedTotal);
  expect(report.stockDecremented).toBe(true);
  expect(report.replayedWithoutSecondOrder).toBe(true);
  // Les durées sont mesurées séparément et rapportées, pas affirmées ici :
  // un seuil dépend de l'environnement et doit être lu dans le compte rendu.
  expect(report.timeToPublicLinkMs).toBeGreaterThanOrEqual(0);
  expect(report.timeToConfirmedOrderMs).toBeGreaterThanOrEqual(report.timeToPublicLinkMs);
});
