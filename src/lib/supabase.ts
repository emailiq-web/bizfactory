import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY sont requis dans .env");
}

// PKCE obligatoire : les liens de réinitialisation et les retours OAuth ne
// doivent jamais transporter de jetons dans le fragment de l'URL (#access_token).
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
});

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; email: string; name: string; role: string; license_key: string | null; license_active: boolean; created_at: string };
        Insert: { id: string; email: string; name: string; role?: string; license_key?: string | null; license_active?: boolean };
        Update: { id?: string; email?: string; name?: string; role?: string; license_key?: string | null; license_active?: boolean };
      };
      stores: {
        Row: { id: string; name: string; tagline: string; niche: string; description: string; logo_concept: string; primary_color: string; secondary_color: string; font_style: string; subdomain: string; custom_domain: string | null; status: string; ai_generated: boolean; total_sales: number; total_orders: number; total_revenue: number; cover_image_url: string | null; pricing_strategy: string; target_audience: string; currency: string | null; country: string | null; deploy_status: string | null; deploy_url: string | null; deployed_at: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; name: string; tagline?: string; niche?: string; description?: string; logo_concept?: string; primary_color?: string; secondary_color?: string; font_style?: string; subdomain?: string; custom_domain?: string | null; status?: string; ai_generated?: boolean; total_sales?: number; total_orders?: number; total_revenue?: number; cover_image_url?: string | null; pricing_strategy?: string; target_audience?: string; currency?: string | null; country?: string | null; deploy_status?: string | null; deploy_url?: string | null; deployed_at?: string | null };
        Update: { id?: string; name?: string; tagline?: string; niche?: string; description?: string; logo_concept?: string; primary_color?: string; secondary_color?: string; font_style?: string; subdomain?: string; custom_domain?: string | null; status?: string; ai_generated?: boolean; total_sales?: number; total_orders?: number; total_revenue?: number; cover_image_url?: string | null; pricing_strategy?: string; target_audience?: string; currency?: string | null; country?: string | null; deploy_status?: string | null; deploy_url?: string | null; deployed_at?: string | null };
      };
      products: {
        Row: { id: string; store_id: string; name: string; description: string; price: number; compare_at_price: number | null; cost_price: number | null; category: string; image_url: string | null; stock: number; low_stock_threshold: number | null; sku: string; status: string; ai_generated: boolean; is_physical: boolean; weight: number | null; tags: string[]; created_at: string; updated_at: string };
        Insert: { id?: string; store_id: string; name: string; description?: string; price?: number; compare_at_price?: number | null; cost_price?: number | null; category?: string; image_url?: string | null; stock?: number; low_stock_threshold?: number | null; sku?: string; status?: string; ai_generated?: boolean; is_physical?: boolean; weight?: number | null; tags?: string[] };
        Update: { id?: string; store_id?: string; name?: string; description?: string; price?: number; compare_at_price?: number | null; cost_price?: number | null; category?: string; image_url?: string | null; stock?: number; low_stock_threshold?: number | null; sku?: string; status?: string; ai_generated?: boolean; is_physical?: boolean; weight?: number | null; tags?: string[] };
      };
      orders: {
        Row: { id: string; store_id: string; customer_name: string; customer_email: string; customer_address: string; items: any; subtotal: number; shipping: number; total: number; status: string; payment_status: string; stripe_payment_id: string | null; notes: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; store_id: string; customer_name: string; customer_email: string; customer_address: string; items?: any; subtotal?: number; shipping?: number; total?: number; status?: string; payment_status?: string; stripe_payment_id?: string | null; notes?: string | null };
        Update: { id?: string; store_id?: string; customer_name?: string; customer_email?: string; customer_address?: string; items?: any; subtotal?: number; shipping?: number; total?: number; status?: string; payment_status?: string; stripe_payment_id?: string | null; notes?: string | null };
      };
      packs: {
        Row: { id: string; name: string; description: string; niche: string; price: number; is_lifetime: boolean; image_url: string | null; badge: string; features: string[]; products_included: number; status: string; pack_data: any; suppliers: any[]; resources: any[]; created_at: string; updated_at: string };
        Insert: { id?: string; name: string; description?: string; niche?: string; price?: number; is_lifetime?: boolean; image_url?: string | null; badge?: string; features?: string[]; products_included?: number; status?: string; pack_data?: any; suppliers?: any[]; resources?: any[] };
        Update: { id?: string; name?: string; description?: string; niche?: string; price?: number; is_lifetime?: boolean; image_url?: string | null; badge?: string; features?: string[]; products_included?: number; status?: string; pack_data?: any; suppliers?: any[]; resources?: any[] };
      };
      favorites: {
        Row: { id: string; user_id: string; pack_id: string; pack_name: string; pack_price: number; pack_badge: string; pack_niche: string; pack_desc: string; pack_products: number; created_at: string };
        Insert: { id?: string; user_id: string; pack_id: string; pack_name: string; pack_price?: number; pack_badge?: string; pack_niche?: string; pack_desc?: string; pack_products?: number };
        Update: { id?: string; user_id?: string; pack_id?: string; pack_name?: string; pack_price?: number; pack_badge?: string; pack_niche?: string; pack_desc?: string; pack_products?: number };
      };
      license_keys: {
        Row: { id: string; key: string; plan: string; plan_label: string; price_paid: number; is_lifetime: boolean; status: string; expires_at: string | null; activated_at: string | null; email_sent: boolean; activated_by: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; key: string; plan?: string; plan_label?: string; price_paid?: number; is_lifetime?: boolean; status?: string; expires_at?: string | null; activated_at?: string | null; email_sent?: boolean; activated_by?: string | null };
        Update: { id?: string; key?: string; plan?: string; plan_label?: string; price_paid?: number; is_lifetime?: boolean; status?: string; expires_at?: string | null; activated_at?: string | null; email_sent?: boolean; activated_by?: string | null };
      };
      purchases: {
        Row: { id: string; user_id: string; type: string; item_name: string; item_id: string; amount: number; date: string; status: string; license_key: string | null; created_at: string };
        Insert: { id?: string; user_id: string; type: string; item_name: string; item_id: string; amount?: number; date?: string; status?: string; license_key?: string | null };
        Update: { id?: string; user_id?: string; type?: string; item_name?: string; item_id?: string; amount?: number; date?: string; status?: string; license_key?: string | null };
      };
      calendar_events: {
        Row: { id: string; user_id: string; title: string; description: string | null; date: string; start_time: string; end_time: string; color: string | null; type: string; call_id: string | null; created_at: string };
        Insert: { id?: string; user_id: string; title: string; description?: string | null; date: string; start_time: string; end_time: string; color?: string | null; type?: string; call_id?: string | null };
        Update: { id?: string; user_id?: string; title?: string; description?: string | null; date?: string; start_time?: string; end_time?: string; color?: string | null; type?: string; call_id?: string | null };
      };
      call_bookings: {
        Row: { id: string; user_id: string; with_name: string; with_email: string | null; with_role: string; title: string; description: string | null; date: string; start_time: string; end_time: string; meeting_link: string; status: string; created_at: string };
        Insert: { id?: string; user_id: string; with_name: string; with_email?: string | null; with_role?: string; title: string; description?: string | null; date: string; start_time: string; end_time: string; meeting_link: string; status?: string };
        Update: { id?: string; user_id?: string; with_name?: string; with_email?: string | null; with_role?: string; title?: string; description?: string | null; date?: string; start_time?: string; end_time?: string; meeting_link?: string; status?: string };
      };
      tickets: {
        Row: { id: string; subject: string; message: string; customer_name: string; customer_email: string; status: string; priority: string; created_at: string; updated_at: string };
        Insert: { id?: string; subject: string; message: string; customer_name: string; customer_email: string; status?: string; priority?: string };
        Update: { id?: string; subject?: string; message?: string; customer_name?: string; customer_email?: string; status?: string; priority?: string };
      };
      team_members: {
        Row: { id: string; email: string; name: string; role: string; joined_at: string; created_at: string };
        Insert: { id?: string; email: string; name: string; role?: string; joined_at?: string };
        Update: { id?: string; email?: string; name?: string; role?: string; joined_at?: string };
      };
      team_invites: {
        Row: { id: string; email: string; invited_by: string; invited_at: string; status: string; created_at: string };
        Insert: { id?: string; email: string; invited_by: string; invited_at?: string; status?: string };
        Update: { id?: string; email?: string; invited_by?: string; invited_at?: string; status?: string };
      };
      site_settings: {
        Row: { id: string; maintenance_mode: boolean; maintenance_message: string; maintenance_end: string | null; opening_timer: string | null; opening_message: string | null; registration_open: boolean; site_name: string; site_description: string; global_feature_flags: any; announcement: string | null; announcement_type: string | null; updated_at: string };
        Insert: { id?: string; maintenance_mode?: boolean; maintenance_message?: string; maintenance_end?: string | null; opening_timer?: string | null; opening_message?: string | null; registration_open?: boolean; site_name?: string; site_description?: string; global_feature_flags?: any; announcement?: string | null; announcement_type?: string | null };
        Update: { id?: string; maintenance_mode?: boolean; maintenance_message?: string; maintenance_end?: string | null; opening_timer?: string | null; opening_message?: string | null; registration_open?: boolean; site_name?: string; site_description?: string; global_feature_flags?: any; announcement?: string | null; announcement_type?: string | null };
      };
      activity_logs: {
        Row: { id: string; action: string; details: string; user_email: string; user_name: string; created_at: string };
        Insert: { id?: string; action: string; details: string; user_email: string; user_name: string };
        Update: { id?: string; action?: string; details?: string; user_email?: string; user_name?: string };
      };
      api_keys: {
        Row: { id: string; name: string; key: string; permissions: string[]; enabled: boolean; last_used: string | null; created_at: string };
        Insert: { id?: string; name: string; key: string; permissions?: string[]; enabled?: boolean; last_used?: string | null };
        Update: { id?: string; name?: string; key?: string; permissions?: string[]; enabled?: boolean; last_used?: string | null };
      };
      coupons: {
        Row: { id: string; code: string; type: string; value: number; min_amount: number | null; max_uses: number; used_count: number; expires_at: string; active: boolean; plan_ids: string[]; created_at: string };
        Insert: { id?: string; code: string; type?: string; value?: number; min_amount?: number | null; max_uses?: number; used_count?: number; expires_at?: string; active?: boolean; plan_ids?: string[] };
        Update: { id?: string; code?: string; type?: string; value?: number; min_amount?: number | null; max_uses?: number; used_count?: number; expires_at?: string; active?: boolean; plan_ids?: string[] };
      };
      referrals: {
        Row: { id: string; referrer_id: string; referred_email: string; referred_name: string | null; status: string; reward_credited: boolean; created_at: string; converted_at: string | null; reward_amount: number };
        Insert: { id?: string; referrer_id: string; referred_email: string; referred_name?: string | null; status?: string; reward_credited?: boolean; converted_at?: string | null; reward_amount?: number };
        Update: { id?: string; referrer_id?: string; referred_email?: string; referred_name?: string | null; status?: string; reward_credited?: boolean; converted_at?: string | null; reward_amount?: number };
      };
      ressel_orders: {
        Row: { id: string; product: string; customer: string; email: string; amount: number; profit: number; status: string; platform: string; date: string; created_at: string };
        Insert: { id?: string; product: string; customer: string; email: string; amount?: number; profit?: number; status?: string; platform?: string; date?: string };
        Update: { id?: string; product?: string; customer?: string; email?: string; amount?: number; profit?: number; status?: string; platform?: string; date?: string };
      };
      ressel_products: {
        Row: { id: string; name: string; image: string; cost_price: number; sell_price: number; stock: number; platform: string; category: string; status: string; margin: number; added_date: string; description: string | null; tags: string[]; weight: number | null; supplier: string | null; images: string[] | null; reviews: any | null; aliexpress_url: string | null; created_at: string };
        Insert: { id?: string; name: string; image?: string; cost_price?: number; sell_price?: number; stock?: number; platform?: string; category?: string; status?: string; margin?: number; added_date?: string; description?: string | null; tags?: string[]; weight?: number | null; supplier?: string | null; images?: string[] | null; reviews?: any | null; aliexpress_url?: string | null };
        Update: { id?: string; name?: string; image?: string; cost_price?: number; sell_price?: number; stock?: number; platform?: string; category?: string; status?: string; margin?: number; added_date?: string; description?: string | null; tags?: string[]; weight?: number | null; supplier?: string | null; images?: string[] | null; reviews?: any | null; aliexpress_url?: string | null };
      };
      ressel_suppliers: {
        Row: { id: string; name: string; logo: string | null; contact: string | null; email: string | null; phone: string | null; categories: string[]; lead_time: string; min_order: number; payment_terms: string; rating: number; total_orders: number; total_spent: number; status: string; created_at: string };
        Insert: { id?: string; name: string; logo?: string | null; contact?: string | null; email?: string | null; phone?: string | null; categories?: string[]; lead_time?: string; min_order?: number; payment_terms?: string; rating?: number; total_orders?: number; total_spent?: number; status?: string };
        Update: { id?: string; name?: string; logo?: string | null; contact?: string | null; email?: string | null; phone?: string | null; categories?: string[]; lead_time?: string; min_order?: number; payment_terms?: string; rating?: number; total_orders?: number; total_spent?: number; status?: string };
      };
      ressel_shipments: {
        Row: { id: string; carrier: string; carrier_logo: string | null; tracking_number: string | null; product: string; destination: string; weight: number | null; cost: number; status: string; estimated_date: string | null; actual_date: string | null; origin: string | null; created_at: string };
        Insert: { id?: string; carrier: string; carrier_logo?: string | null; tracking_number?: string | null; product: string; destination: string; weight?: number | null; cost?: number; status?: string; estimated_date?: string | null; actual_date?: string | null; origin?: string | null };
        Update: { id?: string; carrier?: string; carrier_logo?: string | null; tracking_number?: string | null; product?: string; destination?: string; weight?: number | null; cost?: number; status?: string; estimated_date?: string | null; actual_date?: string | null; origin?: string | null };
      };
      ressel_returns: {
        Row: { id: string; order_id: string; product: string; customer: string; reason: string; amount: number; status: string; condition: string | null; date_requested: string | null; date_processed: string | null; notes: string | null; created_at: string };
        Insert: { id?: string; order_id: string; product: string; customer: string; reason?: string; amount?: number; status?: string; condition?: string | null; date_requested?: string | null; date_processed?: string | null; notes?: string | null };
        Update: { id?: string; order_id?: string; product?: string; customer?: string; reason?: string; amount?: number; status?: string; condition?: string | null; date_requested?: string | null; date_processed?: string | null; notes?: string | null };
      };
      ressel_clients: {
        Row: { id: string; name: string; email: string; avatar: string | null; location: string | null; total_orders: number; total_spent: number; last_order: string | null; joined_date: string | null; status: string; favorite_platform: string | null; created_at: string };
        Insert: { id?: string; name: string; email: string; avatar?: string | null; location?: string | null; total_orders?: number; total_spent?: number; last_order?: string | null; joined_date?: string | null; status?: string; favorite_platform?: string | null };
        Update: { id?: string; name?: string; email?: string; avatar?: string | null; location?: string | null; total_orders?: number; total_spent?: number; last_order?: string | null; joined_date?: string | null; status?: string; favorite_platform?: string | null };
      };
      ressel_alerts: {
        Row: { id: string; title: string; message: string; read: boolean; created_at: string };
        Insert: { id?: string; title: string; message?: string; read?: boolean };
        Update: { id?: string; title?: string; message?: string; read?: boolean };
      };
      ressel_notification_rules: {
        Row: { id: string; name: string; event: string; channel: string; enabled: boolean; created_at: string };
        Insert: { id?: string; name: string; event?: string; channel?: string; enabled?: boolean };
        Update: { id?: string; name?: string; event?: string; channel?: string; enabled?: boolean };
      };
      ressel_platform_connections: {
        Row: { id: string; name: string; logo: string | null; connected: boolean; email: string | null; sync_status: string | null; last_sync: string | null; total_listings: number; total_sales: number; api_calls_used: number; api_calls_limit: number; created_at: string };
        Insert: { id?: string; name: string; logo?: string | null; connected?: boolean; email?: string | null; sync_status?: string | null; last_sync?: string | null; total_listings?: number; total_sales?: number; api_calls_used?: number; api_calls_limit?: number };
        Update: { id?: string; name?: string; logo?: string | null; connected?: boolean; email?: string | null; sync_status?: string | null; last_sync?: string | null; total_listings?: number; total_sales?: number; api_calls_used?: number; api_calls_limit?: number };
      };
      ressel_monthly_revenue: {
        Row: { id: string; month: string; revenue: number; profit: number; orders: number; created_at: string };
        Insert: { id?: string; month: string; revenue?: number; profit?: number; orders?: number };
        Update: { id?: string; month?: string; revenue?: number; profit?: number; orders?: number };
      };
      ressel_tax_reports: {
        Row: { id: string; period: string; gross_revenue: number; commission_fees: number; shipping_costs: number; product_costs: number; net_profit: number; estimated_tva: number; estimated_social_charges: number; estimated_income_tax: number; net_after_tax: number; created_at: string };
        Insert: { id?: string; period: string; gross_revenue?: number; commission_fees?: number; shipping_costs?: number; product_costs?: number; net_profit?: number; estimated_tva?: number; estimated_social_charges?: number; estimated_income_tax?: number; net_after_tax?: number };
        Update: { id?: string; period?: string; gross_revenue?: number; commission_fees?: number; shipping_costs?: number; product_costs?: number; net_profit?: number; estimated_tva?: number; estimated_social_charges?: number; estimated_income_tax?: number; net_after_tax?: number };
      };
      ressel_pricing_suggestions: {
        Row: { id: string; product: string; image: string | null; current_price: number; suggested_price: number; min_price: number; max_price: number; confidence: number; trend: string; reason: string | null; demand: string | null; seasonality: string | null; created_at: string };
        Insert: { id?: string; product: string; image?: string | null; current_price?: number; suggested_price?: number; min_price?: number; max_price?: number; confidence?: number; trend?: string; reason?: string | null; demand?: string | null; seasonality?: string | null };
        Update: { id?: string; product?: string; image?: string | null; current_price?: number; suggested_price?: number; min_price?: number; max_price?: number; confidence?: number; trend?: string; reason?: string | null; demand?: string | null; seasonality?: string | null };
      };
      ressel_competitors: {
        Row: { id: string; name: string; platform: string; price: number; url: string | null; created_at: string };
        Insert: { id?: string; name: string; platform?: string; price?: number; url?: string | null };
        Update: { id?: string; name?: string; platform?: string; price?: number; url?: string | null };
      };
      ressel_stock_forecasts: {
        Row: { id: string; product: string; image: string | null; current_stock: number; reorder_point: number; optimal_stock: number; monthly_sales: number; lead_time_days: number; days_until_stockout: number; suggested_order: number; urgency: string; supplier: string | null; last_restock: string | null; created_at: string };
        Insert: { id?: string; product: string; image?: string | null; current_stock?: number; reorder_point?: number; optimal_stock?: number; monthly_sales?: number; lead_time_days?: number; days_until_stockout?: number; suggested_order?: number; urgency?: string; supplier?: string | null; last_restock?: string | null };
        Update: { id?: string; product?: string; image?: string | null; current_stock?: number; reorder_point?: number; optimal_stock?: number; monthly_sales?: number; lead_time_days?: number; days_until_stockout?: number; suggested_order?: number; urgency?: string; supplier?: string | null; last_restock?: string | null };
      };
      ressel_margins: {
        Row: { id: string; platform: string; gross_revenue: number; commission_rate: number; commission_amount: number; shipping_cost: number; fees: number; net_revenue: number; cost_price: number; gross_profit: number; net_margin: number; created_at: string };
        Insert: { id?: string; platform: string; gross_revenue?: number; commission_rate?: number; commission_amount?: number; shipping_cost?: number; fees?: number; net_revenue?: number; cost_price?: number; gross_profit?: number; net_margin?: number };
        Update: { id?: string; platform?: string; gross_revenue?: number; commission_rate?: number; commission_amount?: number; shipping_cost?: number; fees?: number; net_revenue?: number; cost_price?: number; gross_profit?: number; net_margin?: number };
      };
      ressel_subscription_plans: {
        Row: { id: string; name: string; price: number; interval: string; features: string[]; active: boolean; created_at: string };
        Insert: { id?: string; name: string; price?: number; interval?: string; features?: string[]; active?: boolean };
        Update: { id?: string; name?: string; price?: number; interval?: string; features?: string[]; active?: boolean };
      };
      scraped_products: {
        Row: { id: string; title: string; price: number; url: string | null; platform: string; category: string | null; created_at: string };
        Insert: { id?: string; title: string; price?: number; url?: string | null; platform?: string; category?: string | null };
        Update: { id?: string; title?: string; price?: number; url?: string | null; platform?: string; category?: string | null };
      };
    };
  };
};

// L'alias reflète le type réel du client exporté. Forcer `Database` ici ferait
// effondrer le schéma en `never` (la version installée de supabase-js exige
// `Relationships` sur chaque table), ce qui cassait `.from().insert()`.
export type SupabaseClient = typeof supabase;
