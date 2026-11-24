/**
 * supabase-check.ts
 * Script de vérification de la connexion Supabase.
 *
 * Utilisation :
 *   1. Importe cette fonction dans une page ou un composant pour tester.
 *   2. Ou exécute directement dans la console du navigateur après avoir chargé l'app.
 */

import { supabase, isSupabaseConfigured } from "./supabase";

export async function checkSupabaseConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  tables: string[];
  error: string | null;
}> {
  const result = {
    configured: isSupabaseConfigured,
    connected: false,
    tables: [] as string[],
    error: null as string | null,
  };

  if (!isSupabaseConfigured) {
    result.error = "Supabase n'est pas configuré (variables d'environnement manquantes).";
    return result;
  }

  // Tables principales à vérifier
  const tablesToCheck = [
    "profiles",
    "subscriptions",
    "stores",
    "products",
    "orders",
    "order_items",
    "product_packs",
    "license_keys",
    "purchases",
    "coupons",
    "referrals",
    "calendar_events",
    "call_bookings",
    "tickets",
    "ticket_replies",
    "team_members",
    "team_invites",
    "reviews",
    "webhook_logs",
    "activity_logs",
    "api_keys",
    "site_settings",
    "carts",
    "builder_projects",
    "builder_files",
    "builder_messages",
    "builder_deployments",
    "ressel_orders",
    "ressel_products",
    "ressel_suppliers",
    "ressel_shipments",
    "ressel_returns",
    "ressel_clients",
    "ressel_alerts",
    "ressel_notification_rules",
    "ressel_platform_connections",
    "ressel_revenue_monthly",
    "ressel_tax_reports",
    "ressel_pricing_suggestions",
    "ressel_competitors",
    "ressel_stock_forecasts",
    "ressel_margin_by_platform",
    "ressel_platform_revenue",
    "ressel_subscription_plans",
    "ressel_wishlist_items",
    "ressel_wishlist_searches",
    "ressel_wishlist_deals",
    "ressel_wishlist_brands",
    "bot_channels",
    "scraped_products",
  ];

  for (const table of tablesToCheck) {
    try {
      const { error } = await supabase.from(table).select("*").limit(1);
      if (!error) {
        result.tables.push(table);
      }
    } catch {
      // Table introuvable ou erreur — on ignore, on passe à la suivante
    }
  }

  result.connected = result.tables.length > 0;
  return result;
}

/**
 * Affichage rapide dans la console du navigateur
 */
export async function logSupabaseStatus() {
  const status = await checkSupabaseConnection();
  console.group("🔍 Supabase Connection Check");
  console.log("Configuré:", status.configured ? "✅" : "❌");
  console.log("Connecté:", status.connected ? "✅" : "❌");
  console.log("Tables détectées:", status.tables.length);
  if (status.tables.length > 0) {
    console.log("Tables:", status.tables.join(", "));
  }
  if (status.error) {
    console.error("Erreur:", status.error);
  }
  console.groupEnd();
  return status;
}
