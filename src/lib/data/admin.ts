import { api } from "../api/client";
import { sb } from "./helpers";
import { mockActivityLogs } from "./mock-data";
import type { User, ActivityLog, AdminStats, SiteSettings } from "../types";

export const admin = {
  async getStats(): Promise<AdminStats> {
    if (sb()) {
      return api.get<AdminStats>("/admin/stats");
    }
    return { totalUsers: 0, totalStores: 0, totalOrders: 0, totalRevenue: 0, totalProducts: 0, totalLicenseKeys: 0, activeSubscriptions: 0 };
  },

  async listUsers(): Promise<User[]> {
    if (sb()) {
      return api.get<User[]>("/admin/users");
    }
    return [];
  },

  async getUser(id: string): Promise<User> {
    if (sb()) {
      return api.get<User>(`/admin/users/${id}`);
    }
    throw "Not found";
  },

  async updateUser(id: string, data: Partial<User>): Promise<User> {
    if (sb()) {
      return api.patch<User>(`/admin/users/${id}`, data);
    }
    throw "Not found";
  },

  async updateUserPassword(userId: string, newPassword: string): Promise<{ success: boolean }> {
    if (sb()) {
      return api.post(`/admin/users/${userId}/password`, { password: newPassword });
    }
    throw "Not found";
  },

  async getSiteSettings(): Promise<SiteSettings> {
    if (sb()) {
      return api.get<SiteSettings>("/admin/settings");
    }
    return {} as SiteSettings;
  },

  async updateSettings(settings: Partial<SiteSettings>): Promise<SiteSettings> {
    if (sb()) {
      return api.put<SiteSettings>("/admin/settings", settings);
    }
    return {} as SiteSettings;
  },

  async getLogs(): Promise<ActivityLog[]> {
    if (sb()) {
      return api.get<ActivityLog[]>("/admin/logs");
    }
    return mockActivityLogs;
  },
};

export function addLog(action: string, details: string, userEmail?: string, userName?: string) {
  if (sb()) {
    api.post("/admin/logs", { action, details, userEmail, userName }).catch(() => {});
    return;
  }
  mockActivityLogs.unshift({
    id: `log_${Date.now()}`,
    action,
    details,
    user_email: userEmail || "",
    user_name: userName || "",
    created_at: new Date().toISOString(),
  });
}
