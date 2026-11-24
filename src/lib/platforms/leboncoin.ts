import { BasePlatformService } from "./base";
import type { PlatformListing, PlatformOrder, PlatformUserConnection, PlatformAnalytics } from "./types";

export class LeboncoinService extends BasePlatformService {
  readonly platformId = "leboncoin";

  async connect(config: Record<string, string>) {
    await new Promise((r) => setTimeout(r, 800));
    if (!config.email || !config.password) return { success: false, error: "Email et mot de passe requis" };
    return { success: true, data: { email: config.email, connected: true, syncStatus: "idle" as const } };
  }

  async disconnect() { return true; }
  async refreshToken(c: PlatformUserConnection) { return c; }
  async validateCredentials() { return true; }

  async syncListings(): Promise<PlatformListing[]> {
    return [
      { id: "l_list_1", platformId: "leboncoin", externalId: "l-3001", title: "Organisateur Bureau en Bambou", description: "Neuf, jamais utilisé", price: 19.99, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 30, createdAt: "2026-02-20", updatedAt: "2026-05-10" },
      { id: "l_list_2", platformId: "leboncoin", externalId: "l-3002", title: "Table pliante ikea", description: "Bon état, légère usure", price: 25, currency: "EUR", imageUrl: "", url: "", status: "sold", stock: 0, createdAt: "2026-03-15", updatedAt: "2026-05-05" },
    ];
  }

  async syncOrders(): Promise<PlatformOrder[]> {
    return [
      { id: "l_ord_1", platformId: "leboncoin", externalId: "l-ord-001", listingId: "l_list_2", listingTitle: "Table pliante ikea", buyerUsername: "jerome_lbc", quantity: 1, totalPrice: 25, currency: "EUR", shippingCost: 0, platformFee: 0, netAmount: 25, status: "completed", createdAt: "2026-05-05", updatedAt: "2026-05-06" },
    ];
  }

  async getAnalytics(): Promise<PlatformAnalytics> {
    return { platformId: "leboncoin", totalListings: 2, activeListings: 1, totalSales: 1, totalRevenue: 25, totalFees: 0, conversionRate: 2.9, averageRating: 4.0, periodStart: "2026-04-01", periodEnd: "2026-05-15" };
  }
}
