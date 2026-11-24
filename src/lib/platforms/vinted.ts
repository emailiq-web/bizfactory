import { BasePlatformService } from "./base";
import type { PlatformListing, PlatformOrder, PlatformUserConnection, PlatformAnalytics } from "./types";

export class VintedService extends BasePlatformService {
  readonly platformId = "vinted";

  async connect(config: Record<string, string>) {
    await new Promise((r) => setTimeout(r, 1000));
    if (!config.email || !config.password) return { success: false, error: "Email et mot de passe requis" };
    return { success: true, data: { email: config.email, connected: true, syncStatus: "idle" as const } };
  }

  async disconnect() { return true; }
  async refreshToken(c: PlatformUserConnection) { return c; }
  async validateCredentials() { return true; }

  async syncListings(): Promise<PlatformListing[]> {
    return [
      { id: "v_list_1", platformId: "vinted", externalId: "v-1001", title: "Jean Levi's 501 taille 32", description: "Très bon état", price: 35, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 1, createdAt: "2026-05-01", updatedAt: "2026-05-14" },
      { id: "v_list_2", platformId: "vinted", externalId: "v-1002", title: "Robe Zara M", description: "Portée 1 fois", price: 25, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 1, createdAt: "2026-05-03", updatedAt: "2026-05-14" },
      { id: "v_list_3", platformId: "vinted", externalId: "v-1003", title: "Sac à main Tommy Hilfiger", description: "Neuf avec étiquette", price: 89, currency: "EUR", imageUrl: "", url: "", status: "sold", stock: 0, createdAt: "2026-04-20", updatedAt: "2026-05-10" },
      { id: "v_list_4", platformId: "vinted", externalId: "v-1004", title: "Pokémon carte rare", description: "Collection", price: 150, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 1, createdAt: "2026-05-05", updatedAt: "2026-05-14" },
    ];
  }

  async syncOrders(): Promise<PlatformOrder[]> {
    return [
      { id: "v_ord_1", platformId: "vinted", externalId: "v-ord-001", listingId: "v_list_3", listingTitle: "Sac à main Tommy Hilfiger", buyerUsername: "sophie_92", quantity: 1, totalPrice: 89, currency: "EUR", shippingCost: 3.5, platformFee: 4.45, netAmount: 81.05, status: "delivered", createdAt: "2026-05-10", updatedAt: "2026-05-12" },
      { id: "v_ord_2", platformId: "vinted", externalId: "v-ord-002", listingId: "v_list_1", listingTitle: "Jean Levi's 501", buyerUsername: "marco_style", quantity: 1, totalPrice: 35, currency: "EUR", shippingCost: 3.5, platformFee: 1.75, netAmount: 29.75, status: "pending", createdAt: "2026-05-14", updatedAt: "2026-05-14" },
    ];
  }

  async getAnalytics(): Promise<PlatformAnalytics> {
    return { platformId: "vinted", totalListings: 4, activeListings: 3, totalSales: 1, totalRevenue: 89, totalFees: 4.45, conversionRate: 25, averageRating: 4.7, periodStart: "2026-04-01", periodEnd: "2026-05-15" };
  }
}
