export interface Badge {
  id: string;
  key: string;
  name: string;
  description: string;
  icon: string;
  condition: string;
  unlocked_at?: string;
  progress?: number;
  target?: number;
}

export interface Challenge {
  id: string;
  key: string;
  name: string;
  description: string;
  type: "stores_created" | "revenue" | "referrals" | "products_added" | "orders";
  target: number;
  progress: number;
  reward_type: "credits" | "badge";
  reward_value: number | string;
  period_start: string;
  period_end: string;
  completed: boolean;
  reward_claimed: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  password?: string;
  license_active: boolean;
  license_key?: string;
  role: "admin" | "user";
  subscription?: Subscription;
  referral_code?: string;
  referred_by?: string;
  referral_credits?: number;
  trial_end?: string;
  /** Date d'inscription, telle que retournée par `profiles.created_at`. */
  created_at?: string;
  badges?: Badge[];
  challenges?: Challenge[];
  total_ai_credits_earned?: number;
}

export interface UserPurchase {
  id: string;
  user_id: string;
  type: "pack" | "subscription";
  item_name: string;
  item_id: string;
  amount: number;
  date: string;
  status: "completed" | "pending";
  license_key?: string;
}

export interface Store {
  id: string;
  name: string;
  tagline: string;
  niche: string;
  description: string;
  logo_concept: string;
  primary_color: string;
  secondary_color: string;
  font_style: string;
  subdomain: string;
  custom_domain?: string;
  status: "generating" | "draft" | "active" | "paused";
  ai_generated: boolean;
  total_sales: number;
  total_orders: number;
  total_revenue: number;
  cover_image_url?: string;
  pricing_strategy: string;
  target_audience: string;
  currency?: string;
  country?: string;
  deploy_status?: "none" | "deploying" | "deployed" | "error";
  deploy_url?: string | null;
  deployed_at?: string | null;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  description: string;
  price: number;
  compare_at_price?: number;
  cost_price?: number;
  category: string;
  image_url?: string;
  stock: number;
  low_stock_threshold?: number;
  sku: string;
  status: "active" | "draft" | "archived";
  ai_generated: boolean;
  is_physical: boolean;
  weight?: number;
  tags: string[];
}

export interface OrderItem {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface Order {
  id: string;
  store_id: string;
  customer_name: string;
  customer_email: string;
  customer_address: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled" | "refunded";
  payment_status: "pending" | "paid" | "failed" | "refunded";
  created_at?: string;
  payment_mode?: string;
  idempotency_key?: string;
  stripe_payment_id?: string;
  notes?: string;
}

export interface Subscription {
  plan: PlanId;
  status: "active" | "inactive" | "cancelled" | "past_due" | "trialing";
  stripe_subscription_id?: string;
  stripe_customer_id?: string;
  current_period_start: string;
  current_period_end: string;
  ai_credits_used: number;
  ai_credits_limit: number;
  stores_count: number;
  stores_limit: number;
}

export interface LicenseKey {
  id: string;
  key: string;
  plan: "starter" | "pro" | "enterprise" | "pack_fashion" | "pack_tech" | "pack_wellness" | "pack_home";
  plan_label: string;
  price_paid: number;
  is_lifetime: boolean;
  status: "available" | "active" | "pending" | "expired" | "revoked";
  activated_at?: string;
  expires_at?: string;
  email_sent: boolean;
  activated_by?: string;
  /** Date de création de la clé, telle que retournée par `license_keys.created_at`. */
  created_at?: string;
}

export interface PackSupplier {
  name: string;
  website: string;
  contact_email?: string;
  description: string;
}

export interface PackResource {
  name: string;
  url: string;
  type: "pdf" | "doc" | "spreadsheet" | "image" | "template" | "link";
  description: string;
}

export interface ProductPack {
  id: string;
  name: string;
  description: string;
  niche: string;
  price: number;
  is_lifetime: boolean;
  image_url?: string;
  badge: string;
  features: string[];
  products_included: number;
  status: "active" | "draft";
  pack_data: {
    niche_strategy: string;
    target_audience: string;
    pricing_strategy: string;
    products: Product[];
  };
  suppliers: PackSupplier[];
  resources: PackResource[];
}

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
  joined_at: string;
}

export interface TeamInvite {
  id: string;
  email: string;
  invited_by: string;
  invited_at: string;
  status: "pending" | "accepted" | "declined";
}

export interface Favorite {
  pack_id: string;
  pack_name: string;
  pack_price: number;
  pack_badge: string;
  pack_niche: string;
  pack_desc: string;
  pack_products: number;
}

export interface Coupon {
  id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  min_amount?: number;
  max_uses: number;
  used_count: number;
  expires_at: string;
  active: boolean;
  plan_ids: PlanId[];
}

export interface Referral {
  id: string;
  referrer_id: string;
  referred_email: string;
  referred_name?: string;
  status: "pending" | "converted" | "expired";
  reward_credited: boolean;
  created_at: string;
  converted_at?: string;
  reward_amount: number;
}

export interface CalendarEvent {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  date: string;
  start_time: string;
  end_time: string;
  color?: string;
  type: "event" | "call";
  call_id?: string;
  created_at: string;
}

export interface CallBooking {
  id: string;
  user_id: string;
  with_name: string;
  with_email?: string;
  with_role: "team" | "client" | "support";
  title: string;
  description?: string;
  date: string;
  start_time: string;
  end_time: string;
  meeting_link: string;
  status: "scheduled" | "completed" | "cancelled";
  created_at: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  details: string;
  user_email: string;
  user_name: string;
  created_at: string;
}

export type PlanId = "free" | "starter" | "pro" | "enterprise" | "ressel" | "admin";

export type FeatureStatus = "active" | "blocked" | "maintenance" | "new" | "beta";

export interface PlanFeature {
  key: string;
  label?: string;
  labelKey?: string;
  enabled: boolean;
  status?: FeatureStatus;
}

export interface FeatureFlag {
  featureKey: string;
  status: FeatureStatus;
  label: string;
  description?: string;
  updatedAt?: string;
  updatedBy?: string;
}

/**
 * Configuration de la liste d'attente, stockée dans `global_feature_flags`
 * (colonne JSON existante) afin d'éviter toute migration SQL.
 */
export interface WaitlistConfig {
  enabled: boolean;
  title: string;
  description: string;
  /** Format datetime-local : "YYYY-MM-DDTHH:mm" */
  targetDate: string;
  betaLabel: string;
}

export interface WaitlistFlag extends FeatureFlag {
  config?: WaitlistConfig;
}

export interface GlobalFeatureFlags {
  [featureKey: string]: FeatureFlag | undefined;
  waitlist?: WaitlistFlag;
}

export interface AdminStats {
  totalUsers: number;
  totalStores: number;
  totalOrders: number;
  totalRevenue: number;
  totalProducts: number;
  totalLicenseKeys: number;
  activeSubscriptions: number;
}

export interface SiteSettings {
  maintenance_mode: boolean;
  maintenance_message: string;
  maintenance_end?: string;
  opening_timer?: string;
  opening_message?: string;
  registration_open: boolean;
  site_name: string;
  site_description: string;
  global_feature_flags?: GlobalFeatureFlags;
  announcement?: string;
  announcement_type?: "info" | "warning" | "success" | "danger";
  api_keys?: ApiKey[];
  system_health?: SystemHealth;
  last_backup?: string;
  uptime?: string;
}

export interface ApiKey {
  id: string;
  name: string;
  key: string;
  permissions: string[];
  created_at: string;
  last_used?: string;
  enabled: boolean;
}

export interface SystemHealth {
  status: "healthy" | "degraded" | "down";
  uptime: number;
  lastChecked: string;
  services: { name: string; status: "up" | "down"; latency: number }[];
  databaseSize?: string;
  cacheHitRate?: number;
  activeUsers?: number;
}

export interface Review {
  id: string;
  store_id: string;
  product_id: string;
  product_name: string;
  customer_name: string;
  customer_email: string;
  rating: number;
  comment: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface WebhookLog {
  id: string;
  provider: string;
  event: string;
  payload: string;
  status: "received" | "processed" | "failed";
  created_at: string;
}

export interface Ticket {
  id: string;
  subject: string;
  message: string;
  customer_name: string;
  customer_email: string;
  status: "open" | "in_progress" | "closed";
  priority: "low" | "medium" | "high";
  created_at: string;
  updated_at: string;
  replies: TicketReply[];
}

export interface TicketReply {
  id: string;
  author: "admin" | "customer";
  message: string;
  created_at: string;
}

/* ═════════════════════════════════════════════════════════════════════
   RESSSEL EXTENSION — NOUVEAUX TYPES
   ═════════════════════════════════════════════════════════════════════ */

export interface ShippingZone {
  id: string;
  name: string;
  countries: string[];
  regions?: string[];
  base_price: number;
  price_per_kg: number;
  free_shipping_threshold?: number;
  active: boolean;
  created_at: string;
}

export interface Warehouse {
  id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  postal_code: string;
  manager_email?: string;
  active: boolean;
  created_at: string;
}

export interface WarehouseStock {
  id: string;
  product_id: string;
  warehouse_id: string;
  quantity: number;
  reserved: number;
  updated_at: string;
}

export interface PurchaseOrder {
  id: string;
  supplier_name: string;
  supplier_email?: string;
  status: "draft" | "sent" | "received" | "cancelled";
  total_amount: number;
  currency: string;
  ordered_at: string;
  received_at?: string;
  notes?: string;
  created_at: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchase_order_id: string;
  product_name: string;
  sku?: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface CouponRessel {
  id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  min_amount?: number;
  max_uses: number;
  used_count: number;
  expires_at?: string;
  active: boolean;
  applies_to: "all" | "category" | "product";
  target_ids: string[];
  created_at: string;
}

export interface Affiliate {
  id: string;
  user_id: string;
  code: string;
  commission_rate: number;
  total_referrals: number;
  total_commission: number;
  paid_commission: number;
  status: "active" | "paused" | "banned";
  joined_at: string;
}

export interface AffiliateReferral {
  id: string;
  affiliate_id: string;
  referred_email: string;
  referred_name?: string;
  order_id?: string;
  commission_amount: number;
  status: "pending" | "converted" | "expired";
  created_at: string;
}

export interface ProductReviewRessel {
  id: string;
  product_id: string;
  product_name: string;
  customer_name: string;
  customer_email: string;
  rating: number;
  title?: string;
  comment: string;
  status: "pending" | "approved" | "rejected";
  verified_purchase: boolean;
  created_at: string;
}

export interface NewsletterCampaign {
  id: string;
  name: string;
  subject: string;
  body: string;
  status: "draft" | "sending" | "sent" | "cancelled";
  recipient_count: number;
  sent_count: number;
  open_count: number;
  click_count: number;
  sent_at?: string;
  created_at: string;
}

export interface VatRate {
  id: string;
  country_code: string;
  country_name: string;
  rate: number;
  active: boolean;
}

export interface BankTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: "credit" | "debit";
  reference?: string;
  matched_order_id?: string;
  reconciled: boolean;
}

export interface EcommerceConnector {
  id: string;
  platform: "shopify" | "woocommerce" | "etsy" | "ebay" | "amazon";
  store_name: string;
  store_url?: string;
  api_key?: string;
  access_token?: string;
  status: "connected" | "disconnected" | "error";
  last_sync?: string;
  products_synced: number;
  orders_synced: number;
}

export interface PaymentTransaction {
  id: string;
  order_id?: string;
  provider: "stripe" | "paypal";
  amount: number;
  currency: string;
  status: "pending" | "completed" | "failed" | "refunded";
  payment_intent_id?: string;
  customer_email: string;
  created_at: string;
}

export interface AiProductDescription {
  id: string;
  product_id: string;
  product_name: string;
  original_description: string;
  generated_description: string;
  tone: "professional" | "casual" | "persuasive" | "luxury";
  language: string;
  seo_optimized: boolean;
  created_at: string;
}

export interface RepricingRule {
  id: string;
  product_id: string;
  product_name: string;
  min_price: number;
  max_price: number;
  target_margin: number;
  competitor_price?: number;
  current_price: number;
  suggested_price: number;
  active: boolean;
  updated_at: string;
}

export interface SupportChatbot {
  id: string;
  session_id: string;
  customer_email?: string;
  messages: ChatbotMessage[];
  status: "open" | "resolved" | "escalated";
  created_at: string;
  updated_at: string;
}

export interface ChatbotMessage {
  id: string;
  author: "customer" | "agent" | "bot";
  message: string;
  created_at: string;
}
