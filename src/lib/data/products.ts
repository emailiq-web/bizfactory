import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockProducts } from "./mock-data";
import type { Product } from "../types";

export const products = {
  async list(storeId?: string): Promise<Product[]> {
    if (sb()) {
      const params = storeId ? `?store_id=${storeId}` : "";
      return api.get<Product[]>(`/products${params}`);
    }
    if (!storeId) return mockProducts;
    return mockProducts.filter((p) => p.store_id === storeId);
  },

  async get(id: string): Promise<Product> {
    if (sb()) {
      return api.get<Product>(`/products/${id}`);
    }
    const product = mockProducts.find((p) => p.id === id);
    if (!product) return Promise.reject("Not found");
    return product;
  },

  async create(productData: Partial<Product>): Promise<Product> {
    if (sb()) {
      return api.post<Product>("/products", productData);
    }
    const product: Product = {
      id: `prod_${generateId()}`,
      store_id: productData.store_id || "",
      name: productData.name || "",
      description: productData.description || "",
      price: productData.price || 0,
      category: productData.category || "",
      stock: productData.stock ?? 0,
      sku: productData.sku || "",
      status: "draft",
      ai_generated: true,
      is_physical: false,
      tags: [],
    };
    mockProducts.push(product);
    return product;
  },

  async update(id: string, updateData: Partial<Product>): Promise<Product> {
    if (sb()) {
      return api.patch<Product>(`/products/${id}`, updateData);
    }
    const idx = mockProducts.findIndex((p) => p.id === id);
    if (idx === -1) return Promise.reject("Product not found");
    mockProducts[idx] = { ...mockProducts[idx], ...updateData };
    return mockProducts[idx];
  },

  async delete(id: string): Promise<void> {
    if (sb()) {
      await api.delete(`/products/${id}`);
      return;
    }
    const idx = mockProducts.findIndex((p) => p.id === id);
    if (idx > -1) mockProducts.splice(idx, 1);
  },
};
