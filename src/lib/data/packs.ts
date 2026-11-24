import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockPacks } from "./mock-data";
import type { ProductPack } from "../types";

export const packs = {
  async list(): Promise<ProductPack[]> {
    if (sb()) {
      return api.get<ProductPack[]>("/packs");
    }
    return mockPacks;
  },

  async get(id: string): Promise<ProductPack> {
    if (sb()) {
      return api.get<ProductPack>(`/packs/${id}`);
    }
    const pack = mockPacks.find((p) => p.id === id);
    if (!pack) return Promise.reject("Not found");
    return pack;
  },

  async create(packData: Partial<ProductPack>): Promise<ProductPack> {
    if (sb()) {
      return api.post<ProductPack>("/packs", packData);
    }
    const pack: ProductPack = {
      id: `pack_${generateId()}`,
      name: packData.name || "",
      description: packData.description || "",
      niche: packData.niche || "",
      price: packData.price || 0,
      is_lifetime: packData.is_lifetime || false,
      badge: packData.badge || "",
      features: packData.features || [],
      products_included: packData.products_included || 0,
      status: "draft",
      pack_data: { niche_strategy: "", target_audience: "", pricing_strategy: "", products: [] },
      suppliers: [],
      resources: [],
    };
    mockPacks.push(pack);
    return pack;
  },

  async update(id: string, updateData: Partial<ProductPack>): Promise<ProductPack> {
    if (sb()) {
      return api.patch<ProductPack>(`/packs/${id}`, updateData);
    }
    const idx = mockPacks.findIndex((p) => p.id === id);
    if (idx === -1) return Promise.reject("Pack not found");
    mockPacks[idx] = { ...mockPacks[idx], ...updateData };
    return mockPacks[idx];
  },

  async delete(id: string): Promise<void> {
    if (sb()) {
      await api.delete(`/packs/${id}`);
      return;
    }
    const idx = mockPacks.findIndex((p) => p.id === id);
    if (idx > -1) mockPacks.splice(idx, 1);
  },
};
