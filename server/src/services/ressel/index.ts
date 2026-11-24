import { supabaseAdmin } from "../../config/database.js";
import { NotFoundError } from "../../utils/errors.js";

function table(name: string) {
  return supabaseAdmin.from(name);
}

async function listTable(t: string, userId: string, order = "created_at") {
  const { data } = await table(t).select("*").eq("user_id", userId).order(order, { ascending: false });
  return data || [];
}

async function getTable(t: string, id: string, userId: string) {
  // Le filtre user_id est obligatoire : service_role contourne RLS, donc sans
  // ce filtre n'importe quel utilisateur pourrait lire la ressource d'un autre.
  const { data, error } = await table(t).select("*").eq("id", id).eq("user_id", userId).single();
  if (error || !data) throw new NotFoundError(t, id);
  return data;
}

async function createTable(t: string, userId: string, insertData: any) {
  // user_id est imposé APRÈS la donnée client : même si un champ parasite
  // « user_id » arrive dans le payload, il ne peut pas écraser l'identité JWT.
  const payload = { ...insertData, user_id: userId, id: undefined };
  const { data, error } = await table(t).insert(payload).select().single();
  if (error) throw error;
  return data;
}

async function updateTable(t: string, id: string, userId: string, updateData: any) {
  // Champs jamais contrôlés par le client : identité et clé primaire.
  const safeData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(updateData || {})) {
    if (key !== "user_id" && key !== "id") safeData[key] = value;
  }
  if (Object.keys(safeData).length === 0) throw new NotFoundError(t, id);
  const { data, error } = await table(t).update(safeData).eq("id", id).eq("user_id", userId).select().single();
  if (error) throw new NotFoundError(t, id);
  return data;
}

async function deleteTable(t: string, id: string, userId: string) {
  const { error } = await table(t).delete().eq("id", id).eq("user_id", userId);
  if (error) throw new NotFoundError(t, id);
}

export const resselService = {
  // Stats
  async getStats(userId: string) {
    const [orders, products] = await Promise.all([
      table("ressel_orders").select("amount,profit").eq("user_id", userId),
      table("ressel_products").select("id", { count: "exact", head: true }).eq("user_id", userId),
      table("ressel_revenue_monthly").select("revenue,profit").eq("user_id", userId),
    ]);
    const totalRevenue = ((orders.data as any[]) || []).reduce((s, o) => s + Number(o.amount || 0), 0);
    const totalProfit = ((orders.data as any[]) || []).reduce((s, o) => s + Number(o.profit || 0), 0);
    const totalOrders = orders.data?.length || 0;
    return { totalRevenue, totalProfit, totalOrders, totalProducts: products.count || 0 };
  },

  // Orders
  listOrders: (userId: string) => listTable("ressel_orders", userId, "date"),
  getOrder: (id: string, userId: string) => getTable("ressel_orders", id, userId),
  createOrder: (userId: string, data: any) => createTable("ressel_orders", userId, data),
  updateOrder: (id: string, userId: string, data: any) => updateTable("ressel_orders", id, userId, data),
  deleteOrder: (id: string, userId: string) => deleteTable("ressel_orders", id, userId),

  // Products
  listProducts: (userId: string) => listTable("ressel_products", userId),
  getProduct: (id: string, userId: string) => getTable("ressel_products", id, userId),
  createProduct: (userId: string, data: any) => createTable("ressel_products", userId, data),
  updateProduct: (id: string, userId: string, data: any) => updateTable("ressel_products", id, userId, data),
  deleteProduct: (id: string, userId: string) => deleteTable("ressel_products", id, userId),

  // Suppliers
  listSuppliers: (userId: string) => listTable("ressel_suppliers", userId),
  createSupplier: (userId: string, data: any) => createTable("ressel_suppliers", userId, data),
  updateSupplier: (id: string, userId: string, data: any) => updateTable("ressel_suppliers", id, userId, data),
  deleteSupplier: (id: string, userId: string) => deleteTable("ressel_suppliers", id, userId),

  // Shipments
  listShipments: (userId: string) => listTable("ressel_shipments", userId),
  createShipment: (userId: string, data: any) => createTable("ressel_shipments", userId, data),

  // Returns
  listReturns: (userId: string) => listTable("ressel_returns", userId),
  createReturn: (userId: string, data: any) => createTable("ressel_returns", userId, data),
  updateReturn: (id: string, userId: string, data: any) => updateTable("ressel_returns", id, userId, data),

  // Clients
  listClients: (userId: string) => listTable("ressel_clients", userId),
  createClient: (userId: string, data: any) => createTable("ressel_clients", userId, data),

  // Alerts
  listAlerts: (userId: string) => listTable("ressel_alerts", userId, "date"),
  markAlertRead: async (id: string, userId: string) => {
    const { data } = await table("ressel_alerts").update({ read: true }).eq("id", id).eq("user_id", userId).select().single();
    return data;
  },
  markAllAlertsRead: async (userId: string) => {
    await table("ressel_alerts").update({ read: true }).eq("user_id", userId).eq("read", false);
  },
  dismissAlert: async (id: string, userId: string) => {
    await table("ressel_alerts").delete().eq("id", id).eq("user_id", userId);
  },

  // Platform Connections
  listPlatformConnections: (userId: string) => listTable("ressel_platform_connections", userId),

  // Notification Rules
  listNotificationRules: (userId: string) => listTable("ressel_notification_rules", userId),

  // Revenue
  getMonthlyRevenue: async (userId: string) => {
    const { data } = await table("ressel_revenue_monthly").select("*").eq("user_id", userId).order("month", { ascending: false });
    return data || [];
  },

  // Tax Reports
  listTaxReports: (userId: string) => listTable("ressel_tax_reports", userId),

  // Pricing / Competitors / Stock Forecasts
  listPricingSuggestions: (userId: string) => listTable("ressel_pricing_suggestions", userId),
  listCompetitors: (userId: string) => listTable("ressel_competitors", userId),
  listStockForecasts: (userId: string) => listTable("ressel_stock_forecasts", userId, "created_at"),
  listMargins: (userId: string) => listTable("ressel_margin_by_platform", userId),
};
