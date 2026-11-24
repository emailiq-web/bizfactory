import { supabaseAdmin } from "../config/database.js";
import { NotFoundError } from "../utils/errors.js";

export const adminService = {
  async listUsers() {
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("*, subscriptions(*)")
      .order("created_at", { ascending: false });
    return data || [];
  },

  async getUser(id: string) {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("*, subscriptions(*)")
      .eq("id", id)
      .single();
    if (error || !data) throw new NotFoundError("User", id);
    return data;
  },

  async updateUser(id: string, updateData: any) {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new NotFoundError("User", id);
    return data;
  },

  async updateUserPassword(userId: string, newPassword: string) {
    if (newPassword.length < 6) {
      throw new Error("Le mot de passe doit contenir au moins 6 caractères");
    }
    
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      { password: newPassword }
    );
    
    if (error) {
      throw new Error(`Échec de la mise à jour du mot de passe: ${error.message}`);
    }
    
    return { success: true, user: data.user };
  },

  async getSiteSettings() {
    const { data } = await supabaseAdmin.from("site_settings").select("*").single();
    return data || {};
  },

  async updateSiteSettings(settings: any) {
    const { data, error } = await supabaseAdmin.from("site_settings").upsert(settings).select().single();
    if (error) throw error;
    return data;
  },

  async getActivityLogs(limit = 50) {
    const { data } = await supabaseAdmin
      .from("activity_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    return data || [];
  },

  async listDeployedStores() {
    const { data } = await supabaseAdmin
      .from("stores")
      .select("*, profiles!inner(email, name)")
      .eq("deploy_status", "deployed")
      .order("deployed_at", { ascending: false });
    return data || [];
  },

  async listStoresWithStats() {
    const [storesRes, productsRes, ordersRes] = await Promise.all([
      supabaseAdmin.from("stores").select("*, profiles!inner(email, name)").order("created_at", { ascending: false }),
      supabaseAdmin.from("products").select("store_id, id"),
      supabaseAdmin.from("orders").select("store_id, total, status"),
    ]);
    const stores = (storesRes.data as any[]) || [];
    const products = (productsRes.data as any[]) || [];
    const orders = (ordersRes.data as any[]) || [];

    const productCounts: Record<string, number> = {};
    products.forEach((p: any) => { productCounts[p.store_id] = (productCounts[p.store_id] || 0) + 1; });

    const orderCounts: Record<string, number> = {};
    const revenueByStore: Record<string, number> = {};
    orders.forEach((o: any) => {
      if (o.status !== "cancelled" && o.status !== "refunded") {
        orderCounts[o.store_id] = (orderCounts[o.store_id] || 0) + 1;
        revenueByStore[o.store_id] = (revenueByStore[o.store_id] || 0) + Number(o.total || 0);
      }
    });

    return stores.map((s: any) => ({
      id: s.id, name: s.name, subdomain: s.subdomain, status: s.status,
      deploy_status: s.deploy_status, deploy_url: s.deploy_url,
      deployed_at: s.deployed_at, primary_color: s.primary_color,
      currency: s.currency, niche: s.niche,
      user_email: (s as any).profiles?.email || "",
      user_name: (s as any).profiles?.name || "",
      products_count: productCounts[s.id] || 0,
      orders_count: orderCounts[s.id] || 0,
      revenue: revenueByStore[s.id] || 0,
      created_at: s.created_at,
    }));
  },

  async addLog(action: string, details: string, userEmail?: string, userName?: string) {
    const { error } = await supabaseAdmin.from("activity_logs").insert({
      action, details, user_email: userEmail || "", user_name: userName || "",
    });
    if (error) console.error("Log error:", error);
  },
};
