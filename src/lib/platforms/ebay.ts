import { BasePlatformService } from "./base";
import type { PlatformListing, PlatformOrder, PlatformUserConnection, PlatformAnalytics } from "./types";

export class EbayService extends BasePlatformService {
  readonly platformId = "ebay";

  async connect(config: Record<string, string>) {
    await new Promise((r) => setTimeout(r, 1200));
    if (!config.clientId || !config.clientSecret) return { success: false, error: "Client ID et Client Secret requis" };
    return { success: true, data: { email: config.email || "vendeur@ebay.com", connected: true, syncStatus: "idle" as const } };
  }

  async disconnect() { return true; }
  async refreshToken(c: PlatformUserConnection) { return { ...c, tokenExpiresAt: new Date(Date.now() + 86400000).toISOString() }; }
  async validateCredentials() { return true; }

  async syncListings(): Promise<PlatformListing[]> {
    return [
      { id: "e_list_1", platformId: "ebay", externalId: "e-2001", title: "Smartwatch Pro - Édition Limitée", description: "Neuf sous blister", price: 94.99, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 12, createdAt: "2026-04-15", updatedAt: "2026-05-14" },
      { id: "e_list_2", platformId: "ebay", externalId: "e-2002", title: "Casque Bluetooth Sony WH-1000XM5", description: "Comme neuf", price: 249, currency: "EUR", imageUrl: "", url: "", status: "active", stock: 3, createdAt: "2026-03-20", updatedAt: "2026-05-13" },
      { id: "e_list_3", platformId: "ebay", externalId: "e-2003", title: "Enceinte JBL Flip 6", description: "Testée, parfait état", price: 59.99, currency: "EUR", imageUrl: "", url: "", status: "sold", stock: 0, createdAt: "2026-04-01", updatedAt: "2026-05-08" },
    ];
  }

  async syncOrders(): Promise<PlatformOrder[]> {
    return [
      { id: "e_ord_1", platformId: "ebay", externalId: "e-ord-001", listingId: "e_list_3", listingTitle: "Enceinte JBL Flip 6", buyerUsername: "audiophile_99", quantity: 1, totalPrice: 59.99, currency: "EUR", shippingCost: 4.99, platformFee: 5.99, netAmount: 49.01, status: "paid", createdAt: "2026-05-08", updatedAt: "2026-05-10" },
      { id: "e_ord_2", platformId: "ebay", externalId: "e-ord-002", listingId: "e_list_1", listingTitle: "Smartwatch Pro", buyerUsername: "tech_plus", quantity: 1, totalPrice: 94.99, currency: "EUR", shippingCost: 0, platformFee: 9.50, netAmount: 85.49, status: "pending", createdAt: "2026-05-14", updatedAt: "2026-05-14" },
    ];
  }

  async getAnalytics(): Promise<PlatformAnalytics> {
    return { platformId: "ebay", totalListings: 3, activeListings: 2, totalSales: 1, totalRevenue: 59.99, totalFees: 5.99, conversionRate: 33, averageRating: 4.5, periodStart: "2026-04-01", periodEnd: "2026-05-15" };
  }
}
