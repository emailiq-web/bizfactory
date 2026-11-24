import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockCoupons } from "./mock-data";
import type { Coupon } from "../types";

export const coupons = {
  async list(): Promise<Coupon[]> {
    if (sb()) {
      return api.get<Coupon[]>("/coupons");
    }
    return mockCoupons;
  },

  async validate(code: string): Promise<Coupon> {
    if (sb()) {
      return api.get<Coupon>(`/coupons/validate/${code}`);
    }
    const coupon = mockCoupons.find((c) => c.code === code.toUpperCase());
    if (!coupon) return Promise.reject("Coupon invalide");
    if (!coupon.active) return Promise.reject("Ce coupon est désactivé");
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) return Promise.reject("Ce coupon a expiré");
    if (coupon.max_uses > 0 && coupon.used_count >= coupon.max_uses) return Promise.reject("Ce coupon a atteint sa limite");
    return coupon;
  },

  async create(data: Partial<Coupon>): Promise<Coupon> {
    if (sb()) {
      return api.post<Coupon>("/coupons", data);
    }
    const coupon: Coupon = {
      id: `cpn_${generateId()}`,
      code: (data.code || "").toUpperCase(),
      type: (data.type as "percentage" | "fixed") || "percentage",
      value: data.value || 0,
      max_uses: data.max_uses || 0,
      used_count: 0,
      expires_at: data.expires_at || "",
      active: true,
      plan_ids: data.plan_ids || [],
    };
    mockCoupons.push(coupon);
    return coupon;
  },

  async update(id: string, updateData: Partial<Coupon>): Promise<Coupon> {
    if (sb()) {
      return api.patch<Coupon>(`/coupons/${id}`, updateData);
    }
    const idx = mockCoupons.findIndex((c) => c.id === id);
    if (idx === -1) return Promise.reject("Coupon not found");
    mockCoupons[idx] = { ...mockCoupons[idx], ...updateData };
    return mockCoupons[idx];
  },

  async delete(id: string): Promise<void> {
    if (sb()) {
      await api.delete(`/coupons/${id}`);
      return;
    }
    const idx = mockCoupons.findIndex((c) => c.id === id);
    if (idx > -1) mockCoupons.splice(idx, 1);
  },
};
