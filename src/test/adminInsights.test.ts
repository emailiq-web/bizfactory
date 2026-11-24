import { describe, expect, it } from "vitest";

import {
  answerAdminQuestion,
  buildActionCenter,
  buildCustomerJourney,
  buildCustomerRadar,
  buildPaymentOverview,
  filterPaymentOrders,
  type InsightOrder,
  type InsightPurchase,
  type InsightStore,
} from "../lib/adminInsights";
import type { LicenseKey, Ticket, User, WebhookLog } from "../lib/types";

const NOW = new Date("2026-11-24T12:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

const user = (overrides: Partial<User> = {}): User => ({
  id: "u1",
  email: "client@example.com",
  name: "Client",
  role: "user",
  license_active: false,
  created_at: daysAgo(10),
  ...overrides,
});

const license = (overrides: Partial<LicenseKey> = {}): LicenseKey => ({
  id: "l1",
  key: "BF-TEST-TEST-TEST",
  plan: "pro",
  plan_label: "Pro",
  price_paid: 79,
  is_lifetime: false,
  status: "active",
  email_sent: true,
  activated_by: "u1",
  created_at: daysAgo(10),
  ...overrides,
});

const ticket = (overrides: Partial<Ticket> = {}): Ticket => ({
  id: "t1",
  subject: "Besoin d'aide",
  message: "Message",
  customer_name: "Client",
  customer_email: "client@example.com",
  status: "open",
  priority: "medium",
  created_at: daysAgo(1),
  updated_at: daysAgo(1),
  replies: [],
  ...overrides,
});

const webhook = (overrides: Partial<WebhookLog> = {}): WebhookLog => ({
  id: "w1",
  provider: "stripe",
  event: "payment_intent.succeeded",
  payload: "{}",
  status: "processed",
  created_at: daysAgo(1),
  ...overrides,
});

const order = (overrides: Partial<InsightOrder> = {}): InsightOrder => ({
  id: "o1",
  customer_email: "client@example.com",
  total: 100,
  payment_status: "paid",
  payment_mode: "card",
  stripe_payment_id: "pi_123",
  created_at: daysAgo(7),
  ...overrides,
});

const store = (overrides: Partial<InsightStore> = {}): InsightStore => ({
  id: "s1",
  user_id: "u1",
  name: "Boutique",
  status: "active",
  created_at: daysAgo(9),
  ...overrides,
});

const purchase = (overrides: Partial<InsightPurchase> = {}): InsightPurchase => ({
  code: "p1",
  email: "client@example.com",
  plan: "Fashion Empire Pro",
  discount: 0,
  date: daysAgo(8),
  ...overrides,
});

describe("centre « À traiter »", () => {
  it("signale un paiement échoué réel mais ignore les simulations", () => {
    const alerts = buildActionCenter({
      users: [],
      orders: [
        order({ id: "real", payment_status: "failed" }),
        order({ id: "simulation", payment_status: "failed", payment_mode: "test", total: 999 }),
      ],
      licenses: [],
      tickets: [],
      webhookLogs: [],
      now: NOW,
    });
    expect(alerts.map((a) => a.id)).toEqual(["payment-failed:real"]);
    expect(alerts[0].severity).toBe("critical");
    expect(alerts[0].tab).toBe("payments");
  });

  it("détecte les licences expirées, sauf les packs à vie", () => {
    const alerts = buildActionCenter({
      users: [],
      orders: [],
      licenses: [
        license({ id: "expired", status: "expired", expires_at: daysAgo(2) }),
        license({ id: "lifetime", status: "expired", expires_at: daysAgo(2), is_lifetime: true }),
        license({ id: "pending", status: "pending", created_at: daysAgo(9) }),
      ],
      tickets: [],
      webhookLogs: [],
      now: NOW,
    });
    const ids = alerts.map((a) => a.id);
    expect(ids).toContain("license-expired:expired");
    expect(ids).not.toContain("license-expired:lifetime");
    expect(ids).toContain("license-pending:pending");
  });

  it("remonte tickets prioritaires et webhooks en échec avant les informations", () => {
    const alerts = buildActionCenter({
      users: [user()],
      orders: [],
      licenses: [],
      tickets: [
        ticket({ id: "high", priority: "high" }),
        ticket({ id: "closed", priority: "high", status: "closed" }),
        ticket({ id: "old", priority: "low", created_at: daysAgo(9) }),
      ],
      webhookLogs: [webhook({ id: "failed", status: "failed" })],
      now: NOW,
    });
    const ids = alerts.map((a) => a.id);
    expect(ids).toContain("ticket-high:high");
    expect(ids).toContain("ticket-old:old");
    expect(ids).toContain("webhook:failed");
    expect(ids).not.toContain("ticket-high:closed");
    expect(ids.indexOf("ticket-high:high")).toBeLessThan(ids.indexOf("user-nolicense:u1"));
  });

  it("exclut le compte admin et les comptes avec licence des relances", () => {
    const alerts = buildActionCenter({
      users: [user(), user({ id: "admin", role: "admin" }), user({ id: "licensed", license_active: true })],
      orders: [],
      licenses: [],
      tickets: [],
      webhookLogs: [],
      now: NOW,
    });
    expect(alerts.map((a) => a.id)).toEqual(["user-nolicense:u1"]);
  });
});

describe("paiements réels", () => {
  it("ne comptabilise que les encaissements prouvés, hors simulations", () => {
    const overview = buildPaymentOverview([
      order({ id: "paid", total: 100 }),
      order({ id: "simulation", total: 999, payment_mode: "test" }),
      order({ id: "pending", payment_status: "pending", total: 50 }),
      order({ id: "failed", payment_status: "failed", total: 30 }),
      order({ id: "refunded", payment_status: "refunded", total: 20 }),
    ]);
    expect(overview).toMatchObject({
      total: 5,
      paidCount: 1,
      paidRevenue: 100,
      pendingCount: 1,
      failedCount: 1,
      refundedCount: 1,
      testCount: 1,
      verifiedWithStripe: 1,
    });
  });

  it("filtre les simulations même dans la vue « tous » et « payés »", () => {
    const orders = [
      order({ id: "paid" }),
      order({ id: "test", payment_mode: "test" }),
      order({ id: "refunded", payment_status: "refunded" }),
    ];
    expect(filterPaymentOrders(orders, "all")).toHaveLength(3);
    expect(filterPaymentOrders(orders, "paid").map((o) => o.id)).toEqual(["paid"]);
    expect(filterPaymentOrders(orders, "test").map((o) => o.id)).toEqual(["test"]);
    expect(filterPaymentOrders(orders, "refunded").map((o) => o.id)).toEqual(["refunded"]);
  });
});

describe("parcours client déduit des données existantes", () => {
  it("reconstruit les étapes à partir des dates sans inventer d'événement", () => {
    const steps = buildCustomerJourney({
      user: user({ license_active: true, license_key: "BF-TEST-TEST-TEST" }),
      orders: [order()],
      purchases: [purchase()],
      licenses: [license({ activated_at: daysAgo(9) })],
      tickets: [ticket()],
      stores: [store()],
    });
    const byKey = Object.fromEntries(steps.map((step) => [step.key, step]));
    expect(byKey.signup.state).toBe("done");
    expect(byKey.license.state).toBe("done");
    expect(byKey.store.state).toBe("done");
    expect(byKey.sale.state).toBe("done");
    expect(byKey.purchase.state).toBe("info");
    expect(byKey.support.state).toBe("info");
    expect(byKey.signup.date).toBe(daysAgo(10));
    expect(byKey.sale.date).toBe(daysAgo(7));
  });

  it("marque comme en attente les étapes sans donnée et lie un achat par user_id", () => {
    const steps = buildCustomerJourney({
      user: user(),
      orders: [],
      purchases: [purchase({ email: "u1" })],
      licenses: [],
      tickets: [],
      stores: [],
    });
    const byKey = Object.fromEntries(steps.map((step) => [step.key, step]));
    expect(byKey.license.state).toBe("pending");
    expect(byKey.store.state).toBe("pending");
    expect(byKey.sale.state).toBe("pending");
    expect(byKey.purchase.state).toBe("info");
    expect(steps).toHaveLength(5);
  });
});

describe("radar clients", () => {
  it("ignore les admins et classe les signaux par score décroissant", () => {
    const entries = buildCustomerRadar({
      users: [
        user(),
        user({ id: "admin", email: "admin@bizfactory.fr", role: "admin" }),
        user({ id: "quiet", email: "calme@example.com", license_active: true, created_at: daysAgo(2) }),
      ],
      orders: [order({ payment_status: "failed" })],
      licenses: [],
      tickets: [ticket({ priority: "high" })],
      webhookLogs: [],
      purchases: [],
      stores: [],
      now: NOW,
    });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ userId: "u1", severity: "high" });
    expect(entries[0].reasons).toContain("Ticket prioritaire en attente");
    expect(entries[0].reasons).toContain("Paiement échoué");
    expect(entries[0].nextAction).toBe("Répondre au ticket en attente");
  });

  it("ne renvoie aucune entrée quand aucun signal réel n'existe", () => {
    expect(
      buildCustomerRadar({
        users: [user({ license_active: true, created_at: daysAgo(2) })],
        orders: [],
        licenses: [],
        tickets: [],
        webhookLogs: [],
        purchases: [],
        stores: [store()],
        now: NOW,
      }),
    ).toEqual([]);
  });
});

describe("Bizia admin déterministe", () => {
  const input = () => ({
    users: [user()],
    orders: [order(), order({ id: "simulation", total: 999, payment_mode: "test" })],
    licenses: [license()],
    tickets: [ticket()],
    webhookLogs: [webhook()],
    purchases: [purchase()],
    stores: [store()],
    now: NOW,
  });

  it("répond en français avec des chiffres et une période pour les paiements", () => {
    const answer = answerAdminQuestion("Combien de paiements ont été encaissés sur 30 jours ?", input(), NOW);
    expect(answer.answer).toContain("1 paiement(s) réellement encaissé(s)");
    expect(answer.answer).toMatch(/100,00\s*€/);
    expect(answer.period).toBe("30 derniers jours");
    expect(answer.tab).toBe("payments");
    expect(answer.bullets.join(" ")).toContain("1 simulation(s) exclue(s)");
  });

  it("gère les accents et borne les questions aux données autorisées", () => {
    const licenses = answerAdminQuestion("Quelles licences sont expirées ?", input(), NOW);
    expect(licenses.answer).toContain("1 clé(s) de licence");
    expect(licenses.tab).toBe("licenses");
    const unknown = answerAdminQuestion("Quel est le prix de l'action Tesla ?", input(), NOW);
    expect(unknown.period).toBe("non applicable");
    expect(unknown.answer).toContain("données admin autorisées");
  });
});
