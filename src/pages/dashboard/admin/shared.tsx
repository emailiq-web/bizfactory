import { Check, Ban, Wrench, Sparkles, Beaker, Activity } from "lucide-react";
import { GlassCard } from "../../../components/GlassCard";
import type { FeatureStatus, PlanId, PlanFeature } from "../../../lib/types";

// Une seule implementation de l'export CSV, avec neutralisation des formules.
export { exportCSV } from "../../../lib/export";

export const STATUS_CONFIG: Record<FeatureStatus, { label: string; color: string; bg: string; icon: any }> = {
  active: { label: "Active", color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20", icon: Check },
  blocked: { label: "Bloquée", color: "text-red-400", bg: "bg-red-500/10 border-red-500/20", icon: Ban },
  maintenance: { label: "Maintenance", color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20", icon: Wrench },
  new: { label: "Nouveau", color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20", icon: Sparkles },
  beta: { label: "Beta", color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20", icon: Beaker },
};

export const STATUS_OPTIONS: { value: FeatureStatus; label: string; icon: any }[] = [
  { value: "active", label: "Active", icon: Check },
  { value: "blocked", label: "Bloquée", icon: Ban },
  { value: "maintenance", label: "Maintenance", icon: Wrench },
  { value: "new", label: "Nouveau", icon: Sparkles },
  { value: "beta", label: "Beta", icon: Activity },
];

export const ALL_FEATURES: { key: string; labelKey: string }[] = [
  { key: "ai_generator", labelKey: "admin.feature_ai_gen" },
  { key: "ai_image_gen", labelKey: "admin.feature_ai_image" },
  { key: "ai_builder", labelKey: "AI Builder" },
  { key: "app_builder", labelKey: "App Builder" },
  { key: "aliexpress_import", labelKey: "AliExpress Import" },
  { key: "store_builder", labelKey: "Gestion Boutique" },
  { key: "product_manager", labelKey: "Gestion Produits" },
  { key: "order_manager", labelKey: "Gestion Commandes" },
  { key: "custom_domain", labelKey: "admin.feature_custom_domain" },
  { key: "custom_checkout", labelKey: "admin.feature_custom_checkout" },
  { key: "multi_currency", labelKey: "admin.feature_multi_currency" },
  { key: "dropshipping", labelKey: "admin.feature_dropshipping" },
  { key: "barcode_scanner", labelKey: "admin.feature_barcode" },
  { key: "analytics_advanced", labelKey: "admin.feature_analytics" },
  { key: "analytics_realtime", labelKey: "admin.feature_analytics_realtime" },
  { key: "marketing", labelKey: "admin.feature_marketing" },
  { key: "email_marketing", labelKey: "admin.feature_email_marketing" },
  { key: "social_selling", labelKey: "admin.feature_social_selling" },
  { key: "seo_tools", labelKey: "admin.feature_seo" },
  { key: "ab_testing", labelKey: "admin.feature_ab_testing" },
  { key: "abandoned_cart", labelKey: "admin.feature_abandoned_cart" },
  { key: "coupons_discounts", labelKey: "admin.feature_coupons" },
  { key: "subscription_products", labelKey: "admin.feature_subscriptions" },
  { key: "reviews", labelKey: "admin.feature_reviews" },
  { key: "affiliate_program", labelKey: "admin.feature_affiliate" },
  { key: "payouts", labelKey: "admin.feature_payouts" },
  { key: "inventory_automation", labelKey: "admin.feature_inventory" },
  { key: "order_routing", labelKey: "admin.feature_order_routing" },
  { key: "team_members", labelKey: "admin.feature_team" },
  { key: "chat_support", labelKey: "admin.feature_chat" },
  { key: "priority_support", labelKey: "admin.feature_priority_support" },
  { key: "dedicated_manager", labelKey: "admin.feature_dedicated_manager" },
  { key: "pack_access", labelKey: "admin.feature_pack_access" },
  { key: "pack_comparison", labelKey: "Comparateur Packs" },
  { key: "white_label", labelKey: "admin.feature_white_label" },
  { key: "api_access", labelKey: "admin.feature_api" },
  { key: "webhooks", labelKey: "admin.feature_webhooks" },
  { key: "bulk_export", labelKey: "admin.feature_bulk_export" },
  { key: "unlimited_stores", labelKey: "admin.feature_unlimited_stores" },
  { key: "unlimited_credits", labelKey: "admin.feature_unlimited_credits" },
  { key: "achievements", labelKey: "Achievements" },
  { key: "leaderboard", labelKey: "Leaderboard" },
  { key: "calendar", labelKey: "Calendrier" },
  { key: "favorites", labelKey: "Favoris" },
];

export const DEFAULT_FEATURES: Record<PlanId, PlanFeature[]> = {
  free: ALL_FEATURES.map(f => ({ ...f, enabled: ["ai_generator", "seo_tools"].includes(f.key) })),
  starter: ALL_FEATURES.map(f => ({ ...f, enabled: ["ai_generator", "custom_domain", "analytics_advanced", "marketing", "payouts", "seo_tools", "coupons_discounts", "chat_support", "custom_checkout", "subscription_products", "abandoned_cart"].includes(f.key) })),
  pro: ALL_FEATURES.map(f => ({ ...f, enabled: !["white_label"].includes(f.key) })),
  enterprise: ALL_FEATURES.map(f => ({ ...f, enabled: true })),
  ressel: ALL_FEATURES.map(f => ({ ...f, enabled: true })),
  admin: ALL_FEATURES.map(f => ({ ...f, enabled: true })),
};

export const planColors: Record<PlanId, string> = {
  free: "text-green-400", starter: "text-purple-400", pro: "text-purple-400",
  enterprise: "text-orange-400", ressel: "text-emerald-400", admin: "text-red-400",
};

export function StatsCard({ icon: Icon, label, value }: { icon: any; label: string; value: string | number }) {
  return (
    <GlassCard className="p-5 flex items-center gap-4">
      <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
        <Icon className="w-6 h-6 text-purple-400" />
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-foreground/50">{label}</p>
      </div>
    </GlassCard>
  );
}
