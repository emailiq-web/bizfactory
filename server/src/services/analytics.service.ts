import { supabaseAdmin } from "../config/database.js";
import { ownedStoreIds } from "../middleware/ownership.js";

export const analyticsService = {
  async getDashboardStats(userId: string) {
    // service_role contourne RLS : les compteurs doivent être filtrés
    // explicitement sur les boutiques du marchand.
    const storeIds = await ownedStoreIds(userId);
    const [storesRes, ordersRes, productsRes] = await Promise.all([
      supabaseAdmin.from("stores").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabaseAdmin.from("orders").select("total", { count: "exact", head: true }).in("store_id", storeIds),
      supabaseAdmin.from("products").select("id", { count: "exact", head: true }).in("store_id", storeIds),
    ]);
    return {
      totalStores: storesRes.count || 0,
      totalOrders: ordersRes.count || 0,
      totalProducts: productsRes.count || 0,
    };
  },

  async getAdminStats() {
    const [usersRes, storesRes, ordersRes, productsRes] = await Promise.all([
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("stores").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("orders").select("total"),
      supabaseAdmin.from("products").select("id", { count: "exact", head: true }),
    ]);
    const totalRevenue = ((ordersRes.data as any[]) || []).reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);
    return {
      totalUsers: usersRes.count || 0,
      totalStores: storesRes.count || 0,
      totalOrders: ordersRes.count || 0,
      totalRevenue,
      totalProducts: productsRes.count || 0,
    };
  },
};
