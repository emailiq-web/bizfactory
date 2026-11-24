export interface PlatformConfig {
  id: string;
  name: string;
  logo: string;
  color: string;
  authType: "oauth" | "api_key" | "credentials";
  docsUrl: string;
  hasOfficialApi: boolean;
}

export interface PlatformUserConnection {
  id: string;
  platformId: string;
  userId: string;
  email: string;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: string;
  apiKey?: string;
  apiSecret?: string;
  connected: boolean;
  connectedAt: string;
  lastSyncAt: string | null;
  syncStatus: "idle" | "syncing" | "synced" | "error";
  syncError?: string;
  settings: Record<string, unknown>;
}

export interface PlatformListing {
  id: string;
  platformId: string;
  externalId: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  imageUrl: string;
  url: string;
  status: "active" | "inactive" | "sold" | "draft";
  stock: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformOrder {
  id: string;
  platformId: string;
  externalId: string;
  listingId: string;
  listingTitle: string;
  buyerUsername: string;
  buyerEmail?: string;
  quantity: number;
  totalPrice: number;
  currency: string;
  shippingCost: number;
  platformFee: number;
  netAmount: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformAnalytics {
  platformId: string;
  totalListings: number;
  activeListings: number;
  totalSales: number;
  totalRevenue: number;
  totalFees: number;
  conversionRate: number;
  averageRating: number;
  periodStart: string;
  periodEnd: string;
}

export const PLATFORM_CONFIGS: Record<string, PlatformConfig> = {
  vinted: { id: "vinted", name: "Vinted", logo: "👗", color: "#09B585", authType: "credentials", docsUrl: "https://developer.vinted.com", hasOfficialApi: false },
  ebay: { id: "ebay", name: "eBay", logo: "🛒", color: "#E53238", authType: "oauth", docsUrl: "https://developer.ebay.com", hasOfficialApi: true },
  amazon: { id: "amazon", name: "Amazon", logo: "📦", color: "#FF9900", authType: "oauth", docsUrl: "https://developer.amazon.com", hasOfficialApi: true },
  leboncoin: { id: "leboncoin", name: "Leboncoin", logo: "📋", color: "#FF6E14", authType: "credentials", docsUrl: "https://developer.leboncoin.fr", hasOfficialApi: false },
};

export type PlatformType = "amazon" | "leboncoin" | "ebay" | "vinted";

export interface PlatformConnection {
  platform: string;
  connected: boolean;
  lastSync: string | null;
  status: "connected" | "disconnected" | "syncing" | "error";
  error: string | null;
}

export interface SyncStatus {
  lastSync: string | null;
  inProgress: boolean;
  totalItems: number;
  syncedItems: number;
  errors: string[];
}
