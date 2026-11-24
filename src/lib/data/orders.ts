import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockOrders } from "./mock-data";
import type { Order } from "../types";

export const orders = {
  async list(storeId?: string): Promise<Order[]> {
    if (sb()) {
      const params = storeId ? `?store_id=${storeId}` : "";
      return api.get<Order[]>(`/orders${params}`);
    }
    if (!storeId) return mockOrders;
    return mockOrders.filter((o) => o.store_id === storeId);
  },

  async get(id: string): Promise<Order> {
    if (sb()) {
      return api.get<Order>(`/orders/${id}`);
    }
    const order = mockOrders.find((o) => o.id === id);
    if (!order) return Promise.reject("Not found");
    return order;
  },

  async create(orderData: Partial<Order>): Promise<Order> {
    if (sb()) {
      return api.post<Order>("/orders", orderData);
    }
    const order: Order = {
      id: `ord_${generateId()}`,
      store_id: orderData.store_id || "",
      customer_name: orderData.customer_name || "",
      customer_email: orderData.customer_email || "",
      customer_address: orderData.customer_address || "",
      items: orderData.items || [],
      subtotal: orderData.subtotal || 0,
      shipping: orderData.shipping || 0,
      total: orderData.total || 0,
      status: "pending",
      payment_status: "pending",
    };
    mockOrders.push(order);
    return order;
  },

  async update(id: string, updateData: Partial<Order>): Promise<Order> {
    if (sb()) {
      return api.patch<Order>(`/orders/${id}`, updateData);
    }
    const idx = mockOrders.findIndex((o) => o.id === id);
    if (idx === -1) return Promise.reject("Order not found");
    mockOrders[idx] = { ...mockOrders[idx], ...updateData };
    return mockOrders[idx];
  },

  async delete(id: string): Promise<void> {
    if (sb()) {
      await api.delete(`/orders/${id}`);
      return;
    }
    const idx = mockOrders.findIndex((o) => o.id === id);
    if (idx > -1) mockOrders.splice(idx, 1);
  },
};
