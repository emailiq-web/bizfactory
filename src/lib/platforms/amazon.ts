import { BasePlatformService } from "./base";
import type { PlatformListing, PlatformOrder, PlatformUserConnection, PlatformAnalytics } from "./types";

export class AmazonService extends BasePlatformService {
  readonly platformId = "amazon";

  async connect(config: Record<string, string>) {
    await new Promise((r) => setTimeout(r, 1500));
    if (!config.sellerId || !config.authToken) return { success: false, error: "Seller ID et jeton d'authentification requis" };
    return { success: true, data: { email: config.email || "seller@amazon.com", connected: true, syncStatus: "idle" as const } };
  }

  async disconnect() { return true; }
  async refreshToken(c: PlatformUserConnection) { return { ...c, tokenExpiresAt: new Date(Date.now() + 86400000).toISOString() }; }
  async validateCredentials() { return true; }

  async syncListings(): Promise<PlatformListing[]> {
    return [
      { id: "a_list_1", platformId: "amazon", externalId: "B0ABC12345", title: "Lampe LED Intelligence Artificielle", description: "Ampoule connectée WiFi 2200K-6500K", price: 34.99, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 40, createdAt: "2026-02-10", updatedAt: "2026-05-14" },
      { id: "a_list_2", platformId: "amazon", externalId: "B0DEF67890", title: "Chargeur Solaire 20W Pliable", description: "Panel solaire haute efficacité", price: 44.99, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 8, createdAt: "2026-04-01", updatedAt: "2026-05-14" },
      { id: "a_list_3", platformId: "amazon", externalId: "B0GHI11121", title: "Montre Fitness Connectée", description: "Cardio, GPS, SpO2, 14 jours autonomie", price: 79.99, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 6, createdAt: "2026-04-22", updatedAt: "2026-05-13" },
    ];
  }

  async syncOrders(): Promise<PlatformOrder[]> {
    return [
      { id: "a_ord_1", platformId: "amazon", externalId: "202-1234567-8901234", listingId: "a_list_1", listingTitle: "Lampe LED", buyerUsername: "client_amazon_01", quantity: 2, totalPrice: 69.98, currency: "EUR", shippingCost: 0, platformFee: 10.50, netAmount: 59.48, status: "shipped", createdAt: "2026-05-12", updatedAt: "2026-05-13" },
      { id: "a_ord_2", platformId: "amazon", externalId: "202-2345678-9012345", listingId: "a_list_2", listingTitle: "Chargeur Solaire", buyerUsername: "eco_warrior", quantity: 1, totalPrice: 44.99, currency: "EUR", shippingCost: 0, platformFee: 6.75, netAmount: 38.24, status: "pending", createdAt: "2026-05-14", updatedAt: "2026-05-14" },
    ];
  }

  async getAnalytics(): Promise<PlatformAnalytics> {
    return { platformId: "amazon", totalListings: 3, activeListings: 3, totalSales: 2, totalRevenue: 114.97, totalFees: 17.25, conversionRate: 4.8, averageRating: 4.3, periodStart: "2026-04-01", periodEnd: "2026-05-15" };
  }
}
