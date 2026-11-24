import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockPurchases, mockLicenseKeys, mockFavorites } from "./mock-data";
import type { UserPurchase, LicenseKey, Favorite } from "../types";

export type NewLicenseKey = Pick<LicenseKey, "plan" | "plan_label" | "price_paid" | "is_lifetime"> &
  Partial<Pick<LicenseKey, "id" | "key" | "status" | "email_sent" | "activated_at" | "activated_by">>;

export const purchases = {
  async list(userId?: string): Promise<UserPurchase[]> {
    if (sb()) {
      return api.get<UserPurchase[]>("/purchases");
    }
    if (!userId) return mockPurchases;
    return mockPurchases.filter((p) => p.user_id === userId);
  },

  async getMyPacks(): Promise<any[]> {
    if (sb()) {
      return api.get<any[]>("/purchases/my-packs");
    }
    return mockPurchases;
  },
};

export const licenseKeys = {
  async list(): Promise<LicenseKey[]> {
    if (sb()) {
      return api.get<LicenseKey[]>("/purchases/licenses");
    }
    return mockLicenseKeys;
  },
};

export const favorites = {
  async list(): Promise<Favorite[]> {
    if (sb()) {
      return api.get<Favorite[]>("/purchases/favorites");
    }
    return mockFavorites;
  },

  async add(fav: Favorite): Promise<void> {
    if (sb()) {
      await api.post("/purchases/favorites", fav);
      return;
    }
    mockFavorites.push(fav);
  },

  async remove(packId: string): Promise<void> {
    if (sb()) {
      await api.delete(`/purchases/favorites/${packId}`);
      return;
    }
    const idx = mockFavorites.findIndex((f) => f.pack_id === packId);
    if (idx > -1) mockFavorites.splice(idx, 1);
  },
};

export async function buyPack(userId: string, packId: string, packName: string, price: number): Promise<any> {
  if (sb()) {
    return api.post("/purchases/buy-pack", { packId, packName, price });
  }
  const purchase: UserPurchase = {
    id: `pur_${generateId()}`,
    user_id: userId,
    type: "pack",
    item_name: packName,
    item_id: packId,
    amount: price,
    date: new Date().toISOString(),
    status: "completed",
    license_key: `BF-${generateId().toUpperCase()}`,
  };
  mockPurchases.push(purchase);
  return purchase;
}
