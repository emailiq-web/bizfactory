import { createContext, useContext, type ReactNode } from "react";
import type { User, PlanId, PlanFeature, LicenseKey, Coupon, SiteSettings, ActivityLog, Review, WebhookLog, Ticket } from "../../../lib/types";
import type { InsightStore } from "../../../lib/adminInsights";

/** Action administrative sensible : toujours confirmée, puis prouvée par TOTP. */
export type SensitiveAdminAction =
  | { kind: "plan"; userId: string; plan: string }
  | { kind: "revokeLicense"; keyId: string }
  | { kind: "clearLogs" }
  | { kind: "clearWebhooks" };

export interface AdminContextValue {
  t: (key: string) => string;
  toast: (type: any, title: string, message?: string) => void;
  user: User | null;
  users: User[];
  setUsers: (v: User[]) => void;
  licenses: LicenseKey[];
  setLicenses: (v: LicenseKey[]) => void;
  allOrders: any[];
  setAllOrders: (v: any[]) => void;
  stores: InsightStore[];
  setStores: (v: InsightStore[]) => void;
  focusedCustomerId: string | null;
  setFocusedCustomerId: (v: string | null) => void;
  stats: any;
  dataState?: { loading: boolean; failures: string[] };
  features: Record<PlanId, PlanFeature[]>;
  setFeatures: (v: Record<PlanId, PlanFeature[]>) => void;
  featuresRev: number;
  setFeaturesRev: (v: number | ((n: number) => number)) => void;
  coupons: Coupon[];
  setCoupons: (v: Coupon[]) => void;
  redemptions: any[];
  setRedemptions: (v: any[]) => void;
  siteSettings: SiteSettings;
  setSiteSettings: (v: SiteSettings | ((prev: SiteSettings) => SiteSettings)) => void;
  logs: ActivityLog[];
  setLogs: (v: ActivityLog[]) => void;
  reviews: Review[];
  setReviews: (v: Review[]) => void;
  webhookLogs: WebhookLog[];
  setWebhookLogs: (v: WebhookLog[]) => void;
  tickets: Ticket[];
  setTickets: (v: Ticket[]) => void;
  /** Demande une action sensible : confirmation explicite puis preuve 2FA récente. */
  requestSensitiveAction: (action: SensitiveAdminAction, description: string) => void;
  changeUserPlan: (userId: string, plan: string) => void;
  revokeLicense: (keyId: string) => void;
  toggleUserSubStatus: (userId: string, status: string) => void;
  refresh: (name: string) => void;
  adminMsg: string;
  setAdminMsg: (v: string) => void;
  newAdmin: { name: string; email: string; password: string };
  setNewAdmin: (v: any) => void;
  showNewCoupon: boolean;
  setShowNewCoupon: (v: boolean) => void;
  newCoupon: { code: string; type: "percentage" | "fixed"; value: number; max_uses: number; expires_at: string; min_amount: number; plan_ids: string[] };
  setNewCoupon: (v: any) => void;
  newsletterSubject: string;
  setNewsletterSubject: (v: string) => void;
  newsletterBody: string;
  setNewsletterBody: (v: string) => void;
  newsletterSending: boolean;
  setNewsletterSending: (v: boolean) => void;
  newsletterSent: boolean;
  setNewsletterSent: (v: boolean) => void;
  // TOTP 2FA
  totpStep: "idle" | "setup" | "confirm" | "done";
  setTotpStep: (v: any) => void;
  totpSecret: string;
  setTotpSecret: (v: string) => void;
  totpQR: string;
  setTotpQR: (v: string) => void;
  totpConfirmCode: string;
  setTotpConfirmCode: (v: string) => void;
  totpError: string;
  setTotpError: (v: string) => void;
  totpEnabled: boolean;
  setTotpEnabled: (v: boolean) => void;
  /** Preuve TOTP récente, nécessaire aux écritures administratives sensibles. */
  adminVerified: boolean;
  totpLoading: boolean;
  setTotpLoading: (v: boolean) => void;
  handleTotpSetup: () => void;
  handleTotpEnable: () => void;
  handleTotpDisable: () => void;
}

export const AdminContext = createContext<AdminContextValue>(null!);
export function useAdmin() { return useContext(AdminContext); }
export function AdminProvider({ value, children }: { value: AdminContextValue; children: ReactNode }) {
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}


