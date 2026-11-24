/**
 * Inférences administratives déterministes.
 *
 * Aucune clé IA, aucun appel réseau et aucune donnée inventée : toutes les
 * réponses sont calculées à partir des tables déjà autorisées dans le contexte
 * admin (profiles, orders, license_keys, purchases, tickets, webhook_logs,
 * stores). Les chiffres financiers passent par `paidSales.ts`, donc les
 * commandes de test et les remboursements sont exclus du chiffre d'affaires.
 */
import { isPaidOrder, sumPaidOrders } from "./paidSales";
import type { LicenseKey, Ticket, User, WebhookLog } from "./types";

export interface InsightOrder {
  id?: string;
  customer_email?: string | null;
  store_id?: string | null;
  total?: number | string | null;
  status?: string | null;
  payment_status?: string | null;
  payment_mode?: string | null;
  stripe_payment_id?: string | null;
  created_at?: string | null;
}

export interface InsightPurchase {
  code: string;
  email: string;
  plan: string;
  discount: number;
  date: string;
}

export interface InsightStore {
  id: string;
  user_id?: string | null;
  name?: string | null;
  status?: string | null;
  deploy_status?: string | null;
  deployed_at?: string | null;
  created_at?: string | null;
}

export type AlertSeverity = "critical" | "warning" | "info";

export interface AdminAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  tab: string;
  customerEmail?: string;
  createdAt?: string;
}

const SEVERITY_WEIGHT: Record<AlertSeverity, number> = { critical: 3, warning: 2, info: 1 };

export function formatAdminEuro(amount: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);
}

function ageInDays(value: string | null | undefined, now: Date): number {
  if (!value) return -1;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return -1;
  return Math.max(0, (now.getTime() - timestamp) / 86_400_000);
}

function formatDay(value?: string | null): string {
  if (!value) return "date inconnue";
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "date inconnue";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(timestamp));
}

function isRefunded(order: InsightOrder): boolean {
  return order.payment_status === "refunded" || order.status === "refunded";
}

/* ───────────────────────────── Centre « À traiter » ─────────────────────── */

export interface ActionCenterInput {
  users: User[];
  orders: InsightOrder[];
  licenses: LicenseKey[];
  tickets: Ticket[];
  webhookLogs: WebhookLog[];
  now?: Date;
}

export function buildActionCenter(input: ActionCenterInput): AdminAlert[] {
  const now = input.now ?? new Date();
  const alerts: AdminAlert[] = [];

  for (const order of input.orders) {
    if (order.payment_mode === "test") continue;
    if (order.payment_status === "failed") {
      alerts.push({
        id: `payment-failed:${order.id ?? order.customer_email ?? "unknown"}`,
        severity: "critical",
        title: "Paiement échoué",
        detail: `Commande ${order.id ?? "sans référence"} — ${formatAdminEuro(Number(order.total) || 0)}.`,
        tab: "payments",
        customerEmail: order.customer_email ?? undefined,
        createdAt: order.created_at ?? undefined,
      });
    }
    if (order.payment_status === "pending" && ageInDays(order.created_at, now) >= 2) {
      alerts.push({
        id: `payment-pending:${order.id ?? order.customer_email ?? "unknown"}`,
        severity: "warning",
        title: "Paiement en attente depuis plus de 48 h",
        detail: `Commande ${order.id ?? "sans référence"} — ${formatAdminEuro(Number(order.total) || 0)}.`,
        tab: "payments",
        customerEmail: order.customer_email ?? undefined,
        createdAt: order.created_at ?? undefined,
      });
    }
    if (isRefunded(order)) {
      alerts.push({
        id: `refund:${order.id ?? order.customer_email ?? "unknown"}`,
        severity: "warning",
        title: "Remboursement enregistré",
        detail: `Commande ${order.id ?? "sans référence"} — vérifier la cause et le suivi client.`,
        tab: "payments",
        customerEmail: order.customer_email ?? undefined,
        createdAt: order.created_at ?? undefined,
      });
    }
  }

  for (const license of input.licenses) {
    const expiredByDate = Boolean(license.expires_at && Date.parse(license.expires_at) < now.getTime());
    if (!license.is_lifetime && (license.status === "expired" || expiredByDate)) {
      alerts.push({
        id: `license-expired:${license.id}`,
        severity: "warning",
        title: "Licence expirée",
        detail: `${license.plan_label || license.plan} — à renouveler ou à régulariser.`,
        tab: "licenses",
        createdAt: license.expires_at ?? license.activated_at,
      });
    }
    if (license.status === "pending" && ageInDays(license.created_at, now) >= 7) {
      alerts.push({
        id: `license-pending:${license.id}`,
        severity: "info",
        title: "Licence en attente d'activation",
        detail: `${license.plan_label || license.plan} — créée le ${formatDay(license.created_at)}.`,
        tab: "licenses",
        createdAt: license.created_at,
      });
    }
  }

  for (const ticket of input.tickets) {
    if (ticket.status === "closed") continue;
    if (ticket.priority === "high") {
      alerts.push({
        id: `ticket-high:${ticket.id}`,
        severity: "critical",
        title: "Ticket prioritaire ouvert",
        detail: ticket.subject || "Sans objet",
        tab: "tickets",
        customerEmail: ticket.customer_email || undefined,
        createdAt: ticket.created_at,
      });
    } else if (ageInDays(ticket.created_at, now) >= 7) {
      alerts.push({
        id: `ticket-old:${ticket.id}`,
        severity: "warning",
        title: "Ticket ouvert depuis plus de 7 jours",
        detail: ticket.subject || "Sans objet",
        tab: "tickets",
        customerEmail: ticket.customer_email || undefined,
        createdAt: ticket.created_at,
      });
    }
  }

  for (const webhook of input.webhookLogs) {
    if (webhook.status !== "failed") continue;
    alerts.push({
      id: `webhook:${webhook.id}`,
      severity: "critical",
      title: "Webhook en échec",
      detail: `${webhook.provider} · ${webhook.event}`,
      tab: "webhooks",
      createdAt: webhook.created_at,
    });
  }

  for (const user of input.users) {
    if (user.role === "admin" || user.license_active || ageInDays(user.created_at, now) < 7) continue;
    alerts.push({
      id: `user-nolicense:${user.id}`,
      severity: "info",
      title: "Compte sans licence active",
      detail: `${user.name || user.email} — inscrit le ${formatDay(user.created_at)}.`,
      tab: "customers",
      customerEmail: user.email,
      createdAt: user.created_at,
    });
  }

  return alerts
    .sort((a, b) => {
      const severity = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
      if (severity !== 0) return severity;
      return Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? "") || 0;
    })
    .slice(0, 30);
}

/* ───────────────────────────── Suivi des paiements ──────────────────────── */

export interface PaymentOverview {
  total: number;
  paidCount: number;
  paidRevenue: number;
  pendingCount: number;
  failedCount: number;
  refundedCount: number;
  testCount: number;
  verifiedWithStripe: number;
}

export function buildPaymentOverview(orders: InsightOrder[]): PaymentOverview {
  const realOrders = orders.filter((order) => order.payment_mode !== "test");
  const paidOrders = realOrders.filter(isPaidOrder);
  return {
    total: orders.length,
    paidCount: paidOrders.length,
    paidRevenue: sumPaidOrders(realOrders),
    pendingCount: realOrders.filter((order) => order.payment_status === "pending").length,
    failedCount: realOrders.filter((order) => order.payment_status === "failed").length,
    refundedCount: realOrders.filter(isRefunded).length,
    testCount: orders.length - realOrders.length,
    verifiedWithStripe: paidOrders.filter((order) => Boolean(order.stripe_payment_id)).length,
  };
}

export type PaymentFilter = "all" | "paid" | "pending" | "failed" | "refunded" | "test";

export function filterPaymentOrders(orders: InsightOrder[], filter: PaymentFilter): InsightOrder[] {
  if (filter === "test") return orders.filter((order) => order.payment_mode === "test");
  if (filter === "all") return orders;
  return orders.filter((order) => {
    if (order.payment_mode === "test") return false;
    if (filter === "paid") return isPaidOrder(order);
    if (filter === "refunded") return isRefunded(order);
    return order.payment_status === filter;
  });
}

/* ──────────────────────── Fiche client et parcours ──────────────────────── */

export interface JourneyStep {
  key: string;
  label: string;
  state: "done" | "pending" | "info";
  detail: string;
  date?: string;
}

export interface JourneyInput {
  user: User;
  orders: InsightOrder[];
  purchases: InsightPurchase[];
  licenses: LicenseKey[];
  tickets: Ticket[];
  stores: InsightStore[];
}

/** Le parcours est déduit des dates existantes, sans nouvel événement. */
export function buildCustomerJourney(input: JourneyInput): JourneyStep[] {
  const { user, orders, purchases, licenses, tickets, stores } = input;
  const ownStores = stores.filter((store) => store.user_id === user.id);
  const storeIds = new Set(ownStores.map((store) => store.id));
  const relatedOrders = orders.filter(
    (order) => order.customer_email === user.email || (order.store_id && storeIds.has(order.store_id)),
  );
  const relatedLicenses = licenses.filter(
    (license) => license.activated_by === user.id || license.key === user.license_key,
  );
  const relatedTickets = tickets.filter((ticket) => ticket.customer_email === user.email);
  const relatedPurchases = purchases.filter((purchase) => purchase.email === user.id || purchase.email === user.email);
  const paidOrders = relatedOrders.filter(isPaidOrder);
  const firstPaid = [...paidOrders].sort((a, b) => Date.parse(a.created_at ?? "") - Date.parse(b.created_at ?? ""))[0];

  const steps: JourneyStep[] = [
    user.created_at
      ? { key: "signup", label: "Compte créé", state: "done", date: user.created_at, detail: `Inscription le ${formatDay(user.created_at)}.` }
      : { key: "signup", label: "Compte créé", state: "pending", detail: "Date d'inscription indisponible." },
    user.license_active || relatedLicenses.some((license) => Boolean(license.activated_at))
      ? {
          key: "license",
          label: "Licence activée",
          state: "done",
          date: relatedLicenses.find((license) => license.activated_at)?.activated_at,
          detail: user.license_key ? "Une clé active est associée au compte." : "Licence active sur le compte.",
        }
      : { key: "license", label: "Licence activée", state: "pending", detail: "Aucune licence active pour ce compte." },
    ownStores.length > 0
      ? {
          key: "store",
          label: "Boutique créée",
          state: "done",
          date: ownStores[0].created_at ?? undefined,
          detail: `${ownStores.length} boutique(s) associée(s) au compte.`,
        }
      : { key: "store", label: "Boutique créée", state: "pending", detail: "Aucune boutique associée au compte." },
    firstPaid
      ? { key: "sale", label: "Première vente encaissée", state: "done", date: firstPaid.created_at ?? undefined, detail: `${formatAdminEuro(sumPaidOrders(paidOrders))} encaissés au total.` }
      : { key: "sale", label: "Première vente encaissée", state: "pending", detail: "Aucune commande payée et non simulée." },
  ];

  if (relatedOrders.length > 0) {
    steps.push({
      key: "order",
      label: "Première commande reçue",
      state: "info",
      date: relatedOrders[0].created_at ?? undefined,
      detail: `${relatedOrders.length} commande(s) au total (tous statuts).`,
    });
  }
  if (relatedPurchases.length > 0) {
    steps.push({
      key: "purchase",
      label: "Achat ou pack lié",
      state: "info",
      date: relatedPurchases[0].date,
      detail: `${relatedPurchases.length} achat(s) enregistré(s).`,
    });
  }
  if (relatedTickets.length > 0) {
    steps.push({
      key: "support",
      label: "Support contacté",
      state: "info",
      date: relatedTickets[0].created_at,
      detail: `${relatedTickets.length} ticket(s), dont ${relatedTickets.filter((ticket) => ticket.status !== "closed").length} ouvert(s).`,
    });
  }
  if (relatedOrders.some(isRefunded)) {
    steps.push({ key: "refund", label: "Remboursement", state: "info", detail: "Au moins une commande a été remboursée." });
  }
  return steps;
}

/* ───────────────────────── Radar clients à aider ───────────────────────── */

export interface CustomerRadarEntry {
  userId: string;
  email: string;
  name: string;
  score: number;
  severity: "high" | "medium" | "low";
  reasons: string[];
  nextAction: string;
}

export interface CustomerRadarInput extends ActionCenterInput {
  purchases: InsightPurchase[];
  stores: InsightStore[];
}

export function buildCustomerRadar(input: CustomerRadarInput): CustomerRadarEntry[] {
  const now = input.now ?? new Date();
  const entries: CustomerRadarEntry[] = [];

  for (const user of input.users) {
    if (user.role === "admin") continue;
    const ownStores = input.stores.filter((store) => store.user_id === user.id);
    const storeIds = new Set(ownStores.map((store) => store.id));
    const relatedOrders = input.orders.filter(
      (order) => order.customer_email === user.email || (order.store_id && storeIds.has(order.store_id)),
    );
    const relatedTickets = input.tickets.filter((ticket) => ticket.customer_email === user.email && ticket.status !== "closed");
    const relatedLicenses = input.licenses.filter(
      (license) => license.activated_by === user.id || license.key === user.license_key,
    );
    const accountAge = ageInDays(user.created_at, now);
    const reasons: string[] = [];
    let score = 0;

    if (!user.license_active && accountAge >= 7) {
      score += 25;
      reasons.push(`Compte de ${Math.floor(accountAge)} jours sans licence active`);
    }
    if (relatedLicenses.some((license) => !license.is_lifetime && license.status === "expired")) {
      score += 15;
      reasons.push("Licence expirée");
    }
    if (relatedTickets.some((ticket) => ticket.priority === "high")) {
      score += 30;
      reasons.push("Ticket prioritaire en attente");
    } else if (relatedTickets.length > 0) {
      score += 10;
      reasons.push(`${relatedTickets.length} ticket(s) ouvert(s)`);
    }
    if (relatedOrders.some((order) => order.payment_mode !== "test" && order.payment_status === "failed")) {
      score += 25;
      reasons.push("Paiement échoué");
    }
    if (relatedOrders.some((order) => order.payment_mode !== "test" && order.payment_status === "pending" && ageInDays(order.created_at, now) >= 2)) {
      score += 15;
      reasons.push("Paiement en attente depuis plus de 48 h");
    }
    if (relatedOrders.some(isRefunded)) {
      score += 10;
      reasons.push("Commande remboursée");
    }
    if (accountAge >= 30 && !relatedOrders.some(isPaidOrder)) {
      score += 15;
      reasons.push("Aucune vente encaissée après 30 jours");
    }
    if (accountAge >= 7 && ownStores.length === 0) {
      score += 10;
      reasons.push("Aucune boutique créée");
    }

    if (score === 0) continue;
    const nextAction = reasons.some((reason) => reason.includes("Ticket"))
      ? "Répondre au ticket en attente"
      : reasons.some((reason) => reason.includes("Paiement"))
        ? "Vérifier le paiement et relancer le client"
        : reasons.some((reason) => reason.includes("licence"))
          ? "Proposer l'activation ou le renouvellement de licence"
          : reasons.some((reason) => reason.includes("boutique"))
            ? "Accompagner la création de boutique"
            : "Relancer le client";

    entries.push({
      userId: user.id,
      email: user.email,
      name: user.name || user.email,
      score,
      severity: score >= 40 ? "high" : score >= 20 ? "medium" : "low",
      reasons: reasons.slice(0, 4),
      nextAction,
    });
  }

  return entries.sort((a, b) => b.score - a.score || a.email.localeCompare(b.email)).slice(0, 20);
}

/* ─────────────────────── Assistant admin Bizia ─────────────────────────── */

export interface BiziaAdminAnswer {
  answer: string;
  bullets: string[];
  period: string;
  tab?: string;
}

export type BiziaAdminInput = CustomerRadarInput;

export function answerAdminQuestion(question: string, input: BiziaAdminInput, now = new Date()): BiziaAdminAnswer {
  const normalized = question
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const recentOrders = input.orders.filter((order) => {
    const age = ageInDays(order.created_at, now);
    return age >= 0 && age <= 30;
  });
  const payments = buildPaymentOverview(recentOrders);
  const recentUsers = input.users.filter((user) => {
    const age = ageInDays(user.created_at, now);
    return age >= 0 && age <= 30;
  });

  if (/paiement|encaiss|revenu|chiffre|ca$|vente|abonnement/.test(normalized)) {
    return {
      answer: `Sur les 30 derniers jours, ${payments.paidCount} paiement(s) réellement encaissé(s), soit ${formatAdminEuro(payments.paidRevenue)}.`,
      bullets: [
        `${payments.pendingCount} paiement(s) en attente`,
        `${payments.failedCount} échec(s) de paiement`,
        `${payments.refundedCount} remboursement(s)`,
        `${payments.testCount} simulation(s) exclue(s) du chiffre d'affaires`,
      ],
      period: "30 derniers jours",
      tab: "payments",
    };
  }

  if (/licence|activation|expir|clé|key/.test(normalized)) {
    const count = (status: string) => input.licenses.filter((license) => license.status === status).length;
    return {
      answer: `Le parc compte ${input.licenses.length} clé(s) de licence : ${count("active")} active(s), ${count("pending")} en attente, ${count("expired")} expirée(s) et ${count("revoked")} révoquée(s).`,
      bullets: ["Les écritures de licence passent par RPC protégée", "Aucune révocation n'est possible sans preuve 2FA récente"],
      period: "depuis le début",
      tab: "licenses",
    };
  }

  if (/client|utilisateur|inscri|compte|radar|aider|relancer|priorit/.test(normalized)) {
    const radar = buildCustomerRadar(input);
    return {
      answer: `${recentUsers.length} nouveau(x) compte(s) sur 30 jours, ${input.users.length} au total. ${radar.length} compte(s) présentent un signal à traiter.`,
      bullets: radar.slice(0, 3).map((entry) => `${entry.name} — ${entry.score}/100 : ${entry.nextAction}`),
      period: "30 derniers jours",
      tab: radar.length > 0 ? "radar" : "customers",
    };
  }

  if (/ticket|support|demande|plainte/.test(normalized)) {
    const open = input.tickets.filter((ticket) => ticket.status !== "closed");
    const high = open.filter((ticket) => ticket.priority === "high");
    return {
      answer: `${open.length} ticket(s) ouvert(s), dont ${high.length} prioritaire(s).`,
      bullets: high.slice(0, 3).map((ticket) => `${ticket.subject || "Sans objet"} — ${ticket.customer_email || "client inconnu"}`),
      period: "depuis le début",
      tab: "tickets",
    };
  }

  if (/webhook|erreur|echec|incident|sante|service/.test(normalized)) {
    const failed = input.webhookLogs.filter((webhook) => webhook.status === "failed");
    return {
      answer: `${failed.length} webhook(s) en échec enregistré(s).`,
      bullets: failed.slice(0, 3).map((webhook) => `${webhook.provider} · ${webhook.event}`),
      period: "depuis le début",
      tab: "webhooks",
    };
  }

  if (/parcours|journey|etape|boutique/.test(normalized)) {
    return {
      answer: "Le parcours client est déduit des dates et achats déjà présents : compte créé, licence activée, boutique créée, première vente encaissée.",
      bullets: ["Aucun nouvel événement n'est instrumenté", "Sélectionnez un client dans la fiche 360° pour voir son parcours"],
      period: "depuis le début",
      tab: "customers",
    };
  }

  return {
    answer: "Je peux répondre uniquement à partir des données admin autorisées : paiements, licences, clients à aider, support, webhooks et parcours client.",
    bullets: [
      "Combien de paiements ont été encaissés sur 30 jours ?",
      "Quelles licences sont expirées ?",
      "Quels clients faut-il aider en priorité ?",
      "Y a-t-il des tickets prioritaires ?",
    ],
    period: "non applicable",
  };
}
