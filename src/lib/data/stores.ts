import { api } from "../api/client";
import { ROOT_DOMAIN } from "../hostname";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockStores } from "./mock-data";
import type { Store } from "../types";

export const stores = {
  async list(): Promise<Store[]> {
    if (sb()) {
      return api.get<Store[]>("/stores");
    }
    return mockStores;
  },

  async listByUser(_userId: string): Promise<Store[]> {
    void _userId; // Le backend filtre via la session authentifiée.
    if (sb()) {
      return api.get<Store[]>("/stores");
    }
    return mockStores;
  },

  async get(id: string): Promise<Store> {
    if (sb()) {
      return api.get<Store>(`/stores/${id}`);
    }
    const store = mockStores.find((s) => s.id === id);
    if (!store) return Promise.reject("Not found");
    return store;
  },

  async getBySubdomain(subdomain: string): Promise<Store | null> {
    if (sb()) {
      try {
        return await api.get<Store>(`/stores/by-subdomain/${subdomain}`);
      } catch {
        return null;
      }
    }
    return mockStores.find((s) => s.subdomain === subdomain) || null;
  },

  async create(storeData: Partial<Store>): Promise<Store> {
    if (sb()) {
      return api.post<Store>("/stores", storeData);
    }
    const store: Store = {
      id: `store_${generateId()}`, name: storeData.name || "", tagline: storeData.tagline || "",
      niche: storeData.niche || "", description: storeData.description || "",
      logo_concept: storeData.logo_concept || "", primary_color: storeData.primary_color || "#6366f1",
      secondary_color: storeData.secondary_color || "#8b5cf6", font_style: storeData.font_style || "Inter",
      subdomain: storeData.subdomain || "", status: "draft", ai_generated: true,
      total_sales: 0, total_orders: 0, total_revenue: 0,
      pricing_strategy: storeData.pricing_strategy || "", target_audience: storeData.target_audience || "",
    };
    mockStores.push(store);
    return store;
  },

  async update(id: string, updateData: Partial<Store>): Promise<Store> {
    if (sb()) {
      return api.patch<Store>(`/stores/${id}`, updateData);
    }
    const idx = mockStores.findIndex((s) => s.id === id);
    if (idx === -1) return Promise.reject("Store not found");
    mockStores[idx] = { ...mockStores[idx], ...updateData };
    return mockStores[idx];
  },

  async delete(id: string): Promise<void> {
    if (sb()) {
      await api.delete(`/stores/${id}`);
      return;
    }
    const idx = mockStores.findIndex((s) => s.id === id);
    if (idx > -1) mockStores.splice(idx, 1);
  },

  async deploy(id: string): Promise<{ url: string; status: string }> {
    if (sb()) {
      return api.post<{ url: string; status: string }>(`/stores/${id}/deploy`);
    }
    const store = mockStores.find((s) => s.id === id);
    if (!store) return Promise.reject("Store not found");
    store.deploy_status = "deployed";
    store.deploy_url = `https://${store.subdomain}.${ROOT_DOMAIN}`;
    store.deployed_at = new Date().toISOString();
    return { url: store.deploy_url, status: "deployed" };
  },

  async deployStatus(id: string): Promise<{ deployed: boolean; url?: string }> {
    if (sb()) {
      return api.get<{ deployed: boolean; url?: string }>(`/stores/${id}/deploy-status`);
    }
    const store = mockStores.find((s) => s.id === id);
    return { deployed: store?.deploy_status === "deployed", url: store?.deploy_url ?? undefined };
  },
};
