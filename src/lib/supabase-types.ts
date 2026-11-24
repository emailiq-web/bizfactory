export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          name: string;
          role: "admin" | "user";
          license_active: boolean;
          license_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["profiles"]["Row"], "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          plan: "starter" | "pro" | "enterprise" | "admin";
          status: "active" | "cancelled" | "past_due" | "trialing";
          stripe_subscription_id: string | null;
          stripe_customer_id: string | null;
          current_period_start: string;
          current_period_end: string;
          ai_credits_used: number;
          ai_credits_limit: number;
          stores_count: number;
          stores_limit: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["subscriptions"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["subscriptions"]["Row"]>;
      };
      stores: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          tagline: string;
          niche: string;
          description: string;
          logo_concept: string;
          primary_color: string;
          secondary_color: string;
          font_style: string;
          subdomain: string;
          custom_domain: string | null;
          custom_domain_verified: boolean;
          status: "generating" | "draft" | "active" | "paused";
          ai_generated: boolean;
          total_sales: number;
          total_orders: number;
          total_revenue: number;
          cover_image_url: string | null;
          pricing_strategy: string;
          target_audience: string;
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["stores"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["stores"]["Row"]>;
      };
      products: {
        Row: {
          id: string;
          store_id: string;
          name: string;
          description: string;
          price: number;
          compare_at_price: number | null;
          category: string;
          image_url: string | null;
          stock: number;
          sku: string;
          status: "active" | "draft" | "archived";
          ai_generated: boolean;
          is_physical: boolean;
          weight: number | null;
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["products"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["products"]["Row"]>;
      };
      orders: {
        Row: {
          id: string;
          store_id: string;
          customer_name: string;
          customer_email: string;
          customer_address: string;
          subtotal: number;
          shipping: number;
          total: number;
          status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled" | "refunded";
          payment_status: "pending" | "paid" | "failed" | "refunded";
          stripe_payment_id: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["orders"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["orders"]["Row"]>;
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          product_name: string;
          quantity: number;
          unit_price: number;
          total: number;
        };
        Insert: Omit<Database["public"]["Tables"]["order_items"]["Row"], "id">;
        Update: Partial<Database["public"]["Tables"]["order_items"]["Row"]>;
      };
      product_packs: {
        Row: {
          id: string;
          name: string;
          description: string;
          niche: string;
          price: number;
          is_lifetime: boolean;
          image_url: string | null;
          badge: string;
          features: string[];
          products_included: number;
          status: "active" | "draft";
          pack_data: Record<string, unknown>;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["product_packs"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["product_packs"]["Row"]>;
      };
      license_keys: {
        Row: {
          id: string;
          key: string;
          plan: string;
          plan_label: string;
          price_paid: number;
          is_lifetime: boolean;
          status: "active" | "pending" | "expired" | "revoked";
          expires_at: string | null;
          email_sent: boolean;
          activated_by: string | null;
          activated_at: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["license_keys"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["license_keys"]["Row"]>;
      };
      purchases: {
        Row: {
          id: string;
          user_id: string;
          type: "pack" | "subscription";
          item_name: string;
          item_id: string;
          amount: number;
          status: "completed" | "pending" | "refunded";
          license_key: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["purchases"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["purchases"]["Row"]>;
      };
      carts: {
        Row: {
          id: string;
          store_id: string;
          customer_email: string;
          customer_name: string;
          items: Record<string, unknown>;
          total: number;
          recovered: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["carts"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["carts"]["Row"]>;
      };
      // ── Ressel Tables ──
      ressel_orders: {
        Row: {
          id: string; user_id: string; product: string; customer: string; email: string;
          amount: number; profit: number; status: string; platform: string; date: string; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_orders"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_orders"]["Row"]>;
      };
      ressel_products: {
        Row: {
          id: string; user_id: string; name: string; image: string; cost_price: number; sell_price: number;
          stock: number; platform: string; category: string; status: string; margin: number; added_date: string; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_products"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_products"]["Row"]>;
      };
      ressel_suppliers: {
        Row: {
          id: string; user_id: string; name: string; logo: string; contact: string; email: string;
          phone: string; categories: string[]; lead_time: string; min_order: number; payment_terms: string;
          rating: number; total_orders: number; total_spent: number; status: string; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_suppliers"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_suppliers"]["Row"]>;
      };
      ressel_shipments: {
        Row: {
          id: string; user_id: string; carrier: string; carrier_logo: string; tracking_number: string;
          product: string; destination: string; weight: string; cost: number; status: string;
          estimated_date: string; actual_date: string | null; origin: string; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_shipments"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_shipments"]["Row"]>;
      };
      ressel_returns: {
        Row: {
          id: string; user_id: string; order_id: string; product: string; customer: string;
          reason: string; amount: number; status: string; condition: string;
          date_requested: string; date_processed: string | null; notes: string; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_returns"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_returns"]["Row"]>;
      };
      ressel_clients: {
        Row: {
          id: string; user_id: string; name: string; email: string; avatar: string; location: string;
          total_orders: number; total_spent: number; last_order: string; joined_date: string;
          status: string; favorite_platform: string; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_clients"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_clients"]["Row"]>;
      };
      ressel_alerts: {
        Row: {
          id: string; user_id: string; type: string; message: string; product: string; date: string; read: boolean; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_alerts"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_alerts"]["Row"]>;
      };
      ressel_notification_rules: {
        Row: {
          id: string; user_id: string; name: string; type: string; condition: string; enabled: boolean; channel: string[]; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_notification_rules"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_notification_rules"]["Row"]>;
      };
      ressel_platform_connections: {
        Row: {
          id: string; user_id: string; name: string; logo: string; connected: boolean; email: string;
          sync_status: string; last_sync: string; total_listings: number; total_sales: number;
          api_calls_used: number; api_calls_limit: number; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_platform_connections"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_platform_connections"]["Row"]>;
      };
      ressel_revenue_monthly: {
        Row: {
          id: string; user_id: string; month: string; revenue: number; profit: number; orders: number; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_revenue_monthly"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_revenue_monthly"]["Row"]>;
      };
      ressel_tax_reports: {
        Row: {
          id: string; user_id: string; period: string; gross_revenue: number; commission_fees: number;
          shipping_costs: number; product_costs: number; net_profit: number; estimated_tva: number;
          estimated_social_charges: number; estimated_income_tax: number; net_after_tax: number; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["ressel_tax_reports"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["ressel_tax_reports"]["Row"]>;
      };
    };
  };
}
