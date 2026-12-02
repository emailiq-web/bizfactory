import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { useAuth } from "../context/AuthContext";
import type { Store, Product, Favorite } from "./types";
import {
  buildSalesMargin,
  isRefundedOrder,
  orderToSale,
  type ResselSale as ResselSaleFromSales,
  type ResselSalesMarginResult,
} from "./resselSales";
import { resselCacheKey } from "./resselAccess";
import { activateLicenseKey, activatePackKey } from "./licenses";
import { publishAndVerifyStore, pauseStoreCatalog } from "./storePublication";
export type {
  ResselSaleMarginRow,
  ResselSalesMarginTotals,
  ResselSalesMarginResult,
} from "./resselSales";

function qKey(...args: (string | number | undefined | null)[]) {
  return args.filter(Boolean) as string[];
}

// ── Stores ──
export function useStores() {
  return useQuery({
    queryKey: qKey("stores"),
    queryFn: async () => {
      const { data, error } = await supabase.from("stores").select("*");
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

export function useStore(id: string) {
  return useQuery({
    queryKey: qKey("stores", id),
    queryFn: async () => {
      const { data, error } = await supabase.from("stores").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCreateStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Store>) => {
      const { data: inserted, error } = await supabase.from("stores").insert(data).select().single();
      if (error) throw error;
      return inserted;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("stores") }); },
  });
}

export function useUpdateStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Store> }) => {
      const { data: updated, error } = await supabase.from("stores").update(data).eq("id", id).select().single();
      if (error) throw error;
      return updated;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("stores") }); },
  });
}

export function useDeleteStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("stores").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("stores") }); },
  });
}

// ── Publication vérifiée (vitrine BizFactory) ──
// La publication passe par une RPC puis par une lecture publique confirmée.
// Aucun état de déploiement ni URL n'est fabriqué côté client : le lien n'est
// renvoyé qu'après vérification réelle de la vitrine. Le déploiement Vercel du
// builder reste un parcours distinct (lib/deploy/vercel.ts).
export function usePublishStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => publishAndVerifyStore(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("stores") }); },
  });
}

export function usePauseStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => pauseStoreCatalog(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("stores") }); },
  });
}

// ── Products ──
export function useProducts(storeId?: string) {
  return useQuery({
    queryKey: qKey("products", storeId),
    queryFn: async () => {
      let query = supabase.from("products").select("*");
      if (storeId) query = query.eq("store_id", storeId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: qKey("products", id),
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Product>) => {
      const { data: inserted, error } = await supabase.from("products").insert(data).select().single();
      if (error) throw error;
      return inserted;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("products") }); },
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Product> }) => {
      const { data: updated, error } = await supabase.from("products").update(data).eq("id", id).select().single();
      if (error) throw error;
      return updated;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("products") }); },
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("products") }); },
  });
}

// ── Orders ──
export function useOrders(storeId?: string) {
  return useQuery({
    queryKey: qKey("orders", storeId),
    queryFn: async () => {
      let query = supabase.from("orders").select("*");
      if (storeId) query = query.eq("store_id", storeId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

// ── Packs ──
export function usePacks() {
  return useQuery({
    queryKey: qKey("packs"),
    queryFn: async () => {
      const { data, error } = await supabase.from("packs").select("*");
      if (error) throw error;
      return data || [];
    },
    staleTime: 60_000,
  });
}

export function usePack(id: string) {
  return useQuery({
    queryKey: qKey("packs", id),
    queryFn: async () => {
      const { data, error } = await supabase.from("packs").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

// ── Purchases ──
export function useMyPacks() {
  return useQuery({
    queryKey: qKey("my-packs"),
    queryFn: async () => {
      const { data, error } = await supabase.from("purchases").select("*").eq("type", "pack");
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

export function useActivatePack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (key: string) => activatePackKey(key),
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("my-packs") }); },
  });
}

// ── Favorites ──
export function useFavorites() {
  return useQuery({
    queryKey: qKey("favorites"),
    queryFn: async () => {
      const { data, error } = await supabase.from("favorites").select("*");
      if (error) throw error;
      return data || [];
    },
    staleTime: 10_000,
  });
}

export function useAddFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fav: Favorite) => {
      const { data, error } = await supabase.from("favorites").insert(fav).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("favorites") }); },
  });
}

export function useRemoveFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (packId: string) => {
      const { error } = await supabase.from("favorites").delete().eq("pack_id", packId);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("favorites") }); },
  });
}

// ── Purchases ──
export function usePurchases(userId?: string) {
  return useQuery({
    queryKey: qKey("purchases", userId),
    queryFn: async () => {
      let query = supabase.from("purchases").select("*");
      if (userId) query = query.eq("user_id", userId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!userId,
    staleTime: 30_000,
  });
}

// ── Tickets ──
export function useMyTickets() {
  return useQuery({
    queryKey: qKey("my-tickets"),
    queryFn: async () => {
      const { data, error } = await supabase.from("tickets").select("*");
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

// ── Teams ──
export function useTeamMembers() {
  return useQuery({
    queryKey: qKey("team-members"),
    queryFn: async () => {
      const { data, error } = await supabase.from("team_members").select("*");
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

export function useAddTeamMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => {
      const { data: inserted, error } = await supabase.from("team_members").insert(data).select().single();
      if (error) throw error;
      return inserted;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("team-members") }); },
  });
}

export function useRemoveTeamMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("team_members").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("team-members") }); },
  });
}

export function useTeamInvites() {
  return useQuery({
    queryKey: qKey("team-invites"),
    queryFn: async () => {
      const { data, error } = await supabase.from("team_invites").select("*");
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

export function useCreateTeamInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await supabase.from("team_invites").insert({ email }).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: qKey("team-invites") }); },
  });
}

// ── User ──
export function useCurrentUser() {
  const { user } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: qKey("current-user") });
    window.addEventListener("auth-cleared", handler);
    return () => window.removeEventListener("auth-cleared", handler);
  }, [qc]);
  return useQuery({
    queryKey: qKey("current-user"),
    queryFn: async () => user,
    staleTime: 60_000,
    enabled: !!user,
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// RESSEL QUERIES
// ═════════════════════════════════════════════════════════════════════════════

function useResselQuery<T>(key: string[], fn: () => Promise<T>, stale = 15_000) {
  const { user } = useAuth();
  return useQuery({ queryKey: resselCacheKey(user?.id, key), queryFn: fn, staleTime: stale });
}

function useResselMutation<TData, TArgs>(fn: (args: TArgs) => Promise<TData>, invalidateKeys: string[][]) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      invalidateKeys.forEach((k) => qc.invalidateQueries({ queryKey: resselCacheKey(user?.id, k) }));
    },
  });
}

// ── Stats / Overview ──
/**
 * Source unique des ventes affichées dans Ressel.
 *
 * - `orders` : vraies commandes de la boutique (payées uniquement). C'est le
 *   flux de la démo « publier → commander → voir sa marge ».
 * - `ressel_orders` : ventes importées des places de marché. Les remboursées
 *   sont exclues.
 *
 * Le gain net des commandes boutique est calculé exactement comme dans
 * `useResselSalesMargin` (même coûts, mêmes frais), pour éviter deux chiffres
 * divergents sur le même écran. Aucun montant n'est inventé : sans coût d'achat
 * connu, `profit` vaut null.
 */
type ResselSale = ResselSaleFromSales;

/**
 * Sélectionne les commandes payées en demandant les frais vendeur réels quand
 * la colonne existe. Sur une installation où la migration `seller_fees` n'a pas
 * été appliquée, Postgres renvoie 42703 : on retombe sur les colonnes présentes
 * partout et `computeMargin` marque alors les frais comme *estimés* — jamais
 * présentés comme un montant réel, jamais inventés.
 */
async function selectPaidOrders(select: string, orderBy = false) {
  const run = (columns: string) => {
    let query = supabase.from("orders").select(columns).eq("payment_status", "paid");
    if (orderBy) query = query.order("created_at", { ascending: false });
    return query;
  };

  let result = await run(select);
  if (result.error?.code === "42703" && select.includes("seller_fees")) {
    result = await run(select.replace(", seller_fees", ""));
  }
  return result;
}

async function fetchResselSales(): Promise<ResselSale[]> {
  const [storeRes, marketplaceRes] = await Promise.all([
    // Seules les commandes réellement payées comptent comme ventes, et jamais
    // une simulation (payment_mode « test ») : elle ne doit pas gonfler le CA.
    selectPaidOrders("id, total, created_at, status, payment_status, payment_mode, seller_fees, items, customer_name"),
    supabase.from("ressel_orders").select("id, product, customer, amount, profit, status, platform, date"),
  ]);

  // `orderToSale` applique exactement les mêmes règles (remboursement, coût,
  // frais) que le calcul de marge détaillé, pour éviter deux chiffres divergents.
  const storeSales: ResselSale[] = (storeRes.data || [])
    .filter((o: any) => o?.payment_mode !== "test")
    .map((o: any) => orderToSale(o))
    .filter((s: ResselSale | null): s is ResselSale => s != null);

  const marketplaceSales: ResselSale[] = (marketplaceRes.data || [])
    .filter((o: any) => !isRefundedOrder(o))
    .map((o: any) => ({
      id: String(o.id),
      date: String(o.date || o.created_at || ""),
      product: String(o.product || "Article"),
      customer: String(o.customer || "Client"),
      amount: Number(o.amount) || 0,
      profit: typeof o.profit === "number" ? Math.round(o.profit * 100) / 100 : null,
      status: String(o.status || ""),
      platform: String(o.platform || "Place de marché"),
      source: "marketplace",
    }));

  return [...storeSales, ...marketplaceSales].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Statistiques calculées à partir des ventes et données réellement présentes.
 * Aucun chiffre n'est inventé : tables vides = 0, gain sans coût connu = null.
 */
export function useResselStats() {
  return useResselQuery(qKey("ressel", "stats"), async () => {
    const [sales, productsRes, alertsRes, connectionsRes] = await Promise.all([
      fetchResselSales(),
      supabase.from("ressel_products").select("stock, sell_price, status"),
      supabase.from("ressel_alerts").select("read"),
      supabase.from("ressel_platform_connections").select("id"),
    ]);
    const error = productsRes.error || alertsRes.error || connectionsRes.error;
    if (error) throw error;
    const products = productsRes.data || [];
    const alerts = alertsRes.data || [];
    const connections = connectionsRes.data || [];
    const withProfit = sales.filter((s) => s.profit != null);
    return {
      total_revenue: Math.round(sales.reduce((s, o) => s + o.amount, 0) * 100) / 100,
      total_orders: sales.length,
      active_products: products.filter((p: any) => p.status === "active" || p.status === "actif").length,
      total_profit: withProfit.length ? Math.round(withProfit.reduce((s, o) => s + (o.profit || 0), 0) * 100) / 100 : null,
      pending_orders: sales.filter((s) => /attente|pending/i.test(s.status)).length,
      low_stock: products.filter((p: any) => (Number(p.stock) || 0) > 0 && (Number(p.stock) || 0) <= 3).length,
      recent_orders: sales.length,
      active_alerts: alerts.filter((a: any) => !a.read).length,
      platform_count: connections.length,
    };
  }, 15_000);
}
export function useResselRecentOrders() { return useResselQuery(qKey("ressel", "recent-orders"), async () => (await fetchResselSales()).slice(0, 10), 15_000); }
export function useResselBestProducts() { return useResselQuery(qKey("ressel", "best-products"), async () => { const { data } = await supabase.from("ressel_products").select("*").order("sell_price", { ascending: false }).limit(5); return data || []; }, 15_000); }

/**
 * Articles en stock mais pas encore présents dans la boutique publique : le
 * travail « à publier » de la journée. La publication est matérialisée par
 * `public_product_id` (voir `resselPublish.ts`), pas par le statut interne
 * `ressel_products.status` qui ne décrit que l'état du stock privé.
 */
export function useResselProductsToPublish() {
  return useResselQuery(qKey("ressel", "products-to-publish"), async () => {
    const { data, error } = await supabase
      .from("ressel_products")
      .select("id, name, sell_price, cost_price, stock, status, public_product_id")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []).filter((p: any) => {
      const stock = Number(p?.stock) || 0;
      return p?.public_product_id == null && stock > 0 && p?.status !== "archivé";
    });
  }, 15_000);
}

/**
 * Commandes payées en attente de préparation : boutique (`pending`/`confirmed`)
 * et places de marché (`en attente`). Une simulation « test » est exclue.
 */
export function useResselOrdersToShip() {
  return useResselQuery(qKey("ressel", "orders-to-ship"), async () => {
    const [storeRes, marketplaceRes] = await Promise.all([
      supabase
        .from("orders")
        .select("id, total, status, created_at, customer_name, items, payment_mode")
        .eq("payment_status", "paid")
        .in("status", ["pending", "confirmed"]),
      supabase
        .from("ressel_orders")
        .select("id, product, customer, amount, status, date, platform")
        .eq("status", "en attente"),
    ]);
    if (storeRes.error) throw storeRes.error;
    if (marketplaceRes.error) throw marketplaceRes.error;

    const store = (storeRes.data || [])
      .filter((o: any) => o?.payment_mode !== "test")
      .map((o: any) => {
        const items: any[] = Array.isArray(o.items) ? o.items : [];
        return {
          id: String(o.id),
          product: items.map((i: any) => i?.product_name || "Article").join(", ") || "Commande boutique",
          customer: String(o.customer_name || "Client"),
          amount: Number(o.total) || 0,
          date: String(o.created_at || ""),
          source: "boutique",
        };
      });
    const marketplace = (marketplaceRes.data || []).map((o: any) => ({
      id: String(o.id),
      product: String(o.product || "Article"),
      customer: String(o.customer || "Client"),
      amount: Number(o.amount) || 0,
      date: String(o.date || o.created_at || ""),
      source: String(o.platform || "marketplace"),
    }));
    return [...store, ...marketplace]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, 15_000);
}

// ── Orders ──
export function useResselOrders() {
  return useResselQuery(qKey("ressel", "orders"), async () => {
    const { data, error } = await supabase.from("ressel_orders").select("*").retry(false);
    if (error) throw error;
    return data ?? [];
  });
}
export function useResselOrder(id: string) { return useResselQuery(qKey("ressel", "orders", id), async () => { const { data } = await supabase.from("ressel_orders").select("*").eq("id", id).maybeSingle(); return data || null; }, 30_000); }
export function useCreateResselOrder() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_orders").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "orders")]); }
export function useUpdateResselOrder() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_orders").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "orders")]); }
export function useDeleteResselOrder() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_orders").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "orders")]); }

// ── Products ──
export function useResselProducts() {
  return useResselQuery(qKey("ressel", "products"), async () => {
    const { data, error } = await supabase.from("ressel_products").select("*").retry(false);
    if (error) throw error;
    return data ?? [];
  });
}
export function useResselProduct(id: string) {
  return useResselQuery(qKey("ressel", "products", id), async () => {
    const { data, error } = await supabase.from("ressel_products").select("*").eq("id", id).maybeSingle().retry(false);
    if (error) throw error;
    return data ?? null;
  }, 30_000);
}
export function useCreateResselProduct() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_products").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "products")]); }
export function useUpdateResselProduct() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_products").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "products")]); }
export function useDeleteResselProduct() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_products").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "products")]); }

// ── Suppliers ──
export function useResselSuppliers() { return useResselQuery(qKey("ressel", "suppliers"), async () => { const { data } = await supabase.from("ressel_suppliers").select("*"); return data || []; }, 15_000); }
export function useCreateResselSupplier() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_suppliers").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "suppliers")]); }
export function useUpdateResselSupplier() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_suppliers").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "suppliers")]); }
export function useDeleteResselSupplier() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_suppliers").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "suppliers")]); }

// ── Shipments ──
export function useResselShipments() { return useResselQuery(qKey("ressel", "shipments"), async () => { const { data } = await supabase.from("ressel_shipments").select("*"); return data || []; }, 15_000); }

// ── Returns ──
export function useResselReturns() { return useResselQuery(qKey("ressel", "returns"), async () => { const { data } = await supabase.from("ressel_returns").select("*"); return data || []; }, 15_000); }

// ── Clients ──
export function useResselClients() { return useResselQuery(qKey("ressel", "clients"), async () => { const { data } = await supabase.from("ressel_clients").select("*"); return data || []; }, 15_000); }

// ── Alerts ──
export function useResselAlerts() { return useResselQuery(qKey("ressel", "alerts"), async () => { const { data, error } = await supabase.from("ressel_alerts").select("*"); if (error) throw error; return data || []; }, 15_000); }
export function useMarkResselAlertRead() { return useResselMutation(async (id: string) => { const { data, error } = await supabase.from("ressel_alerts").update({ read: true }).eq("id", id).select().single(); if (error) throw error; return data; }, [qKey("ressel", "alerts")]); }
export function useMarkAllResselAlertsRead() { return useResselMutation(async () => { const { error } = await supabase.from("ressel_alerts").update({ read: true }); if (error) throw error; }, [qKey("ressel", "alerts")]); }
export function useDismissResselAlert() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_alerts").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "alerts")]); }

// ── Notification Rules ──
export function useResselNotificationRules() { return useResselQuery(qKey("ressel", "notification-rules"), async () => { const { data } = await supabase.from("ressel_notification_rules").select("*"); return data || []; }, 15_000); }

// ── Platform Connections ──
export function useResselPlatformConnections() {
  return useResselQuery(qKey("ressel", "connections"), async () => {
    const { data, error } = await supabase.from("ressel_platform_connections").select("*");
    if (error) throw error;
    return data ?? [];
  });
}

// ── Revenue ──
/** Revenus et bénéfices réels, regroupés par mois à partir des ventes. */
export function useResselMonthlyRevenue() {
  return useResselQuery(qKey("ressel", "revenue"), async () => {
    const sales = await fetchResselSales();
    const byMonth = new Map<string, { month: string; revenue: number; profit: number; orders: number }>();
    for (const o of sales) {
      const month = o.date.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) continue;
      const row = byMonth.get(month) || { month, revenue: 0, profit: 0, orders: 0 };
      row.revenue += o.amount;
      row.profit += o.profit || 0;
      row.orders += 1;
      byMonth.set(month, row);
    }
    return [...byMonth.values()]
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-5)
      .map((r) => ({ ...r, revenue: Math.round(r.revenue * 100) / 100, profit: Math.round(r.profit * 100) / 100 }));
  }, 15_000);
}
/** Répartition réelle du chiffre d'affaires par canal de vente. */
export function useResselPlatformRevenue() {
  return useResselQuery(qKey("ressel", "platform-revenue"), async () => {
    const sales = await fetchResselSales();
    const byPlatform = new Map<string, { name: string; revenue: number; profit: number; change: string }>();
    for (const o of sales) {
      const row = byPlatform.get(o.platform) || { name: o.platform, revenue: 0, profit: 0, change: "" };
      row.revenue += o.amount;
      row.profit += o.profit || 0;
      byPlatform.set(o.platform, row);
    }
    return [...byPlatform.values()]
      .map((p) => ({ ...p, revenue: Math.round(p.revenue * 100) / 100, profit: Math.round(p.profit * 100) / 100 }))
      .sort((a, b) => b.revenue - a.revenue);
  }, 15_000);
}

/**
 * Marge des ventes réellement encaissées.
 *
 * Les données proviennent de `orders` (et non de `ressel_platform_connections`,
 * qui ne contient aucun chiffre de vente). Aucun montant n'est inventé : quand
 * le coût d'achat est absent, `computeMargin` renvoie un net `null` et la vente
 * est comptée dans `missingCount`. Le calcul est centralisé dans `resselSales.ts`
 * et partagé avec les tests et les autres écrans.
 */
export function useResselSalesMargin() {
  return useResselQuery<ResselSalesMarginResult>(qKey("ressel", "sales-margin"), async () => {
    const { data, error } = await selectPaidOrders(
      "id, items, total, payment_status, payment_mode, seller_fees, created_at",
      true,
    );

    if (error) throw error;

    // Toutes les lignes sont conservées : lorsqu'on clique sur un montant du
    // dashboard, la somme des ventes affichées doit correspondre exactement au
    // montant cliqué. Tronquer à 10 lignes casserait cette garantie.
    return buildSalesMargin(data || []);
  }, 15_000);
}

// ── Tax Reports ──
export function useResselTaxReports() { return useResselQuery(qKey("ressel", "tax-reports"), async () => { const { data } = await supabase.from("ressel_tax_reports").select("*"); return data || []; }, 15_000); }

// ── Analytics / AI ──
export function useResselPricingSuggestions() { return useResselQuery(qKey("ressel", "pricing"), async () => { const { data } = await supabase.from("ressel_pricing_suggestions").select("*"); return data || []; }, 60_000); }
export function useResselCompetitors() { return useResselQuery(qKey("ressel", "competitors"), async () => { const { data } = await supabase.from("ressel_competitors").select("*"); return data || []; }, 60_000); }
export function useResselStockForecasts() { return useResselQuery(qKey("ressel", "stock-forecasts"), async () => { const { data } = await supabase.from("ressel_stock_forecasts").select("*"); return data || []; }, 60_000); }
export function useResselMargins() { return useResselQuery(qKey("ressel", "margins"), async () => { const { data } = await supabase.from("ressel_margins").select("*"); return data || []; }, 60_000); }
export function useResselProductFinder() { return useResselQuery(qKey("ressel", "product-finder"), async () => { const { data } = await supabase.from("ressel_products").select("*"); return data || []; }, 60_000); }
export function useResselEstimator() { return useResselQuery(qKey("ressel", "estimator"), async () => ({ tips: [], estimated_revenue: 0 }), 60_000); }
export function useResselSubscriptionPlans() { return useResselQuery(qKey("ressel", "subscription-plans"), async () => { const { data } = await supabase.from("ressel_subscription_plans").select("*"); return data || []; }, 120_000); }

// ── Telegram Scraper ──
export function useScrapedProducts(options?: { authenticity?: string; brand?: string; category?: string; minPrice?: number; maxPrice?: number; search?: string; limit?: number }) {
  return useQuery({
    queryKey: qKey("scraped", JSON.stringify(options)),
    queryFn: async () => {
      const limit = Math.max(1, Math.min(options?.limit ?? 200, 1_000));
      let query = supabase.from("scraped_products")
        .select("id, brand, model, category, price, currency, best_offer, source_channel, source_message_id, source_url, scraped_at, condition, description, raw_text, images, tags, authenticity, size, location")
        .order("scraped_at", { ascending: false }).limit(limit);
      if (options?.authenticity) query = query.eq("authenticity", options.authenticity);
      if (options?.brand) query = query.ilike("brand", `%${options.brand}%`);
      if (options?.category) query = query.ilike("category", `%${options.category}%`);
      if (options?.minPrice != null) query = query.gte("price", options.minPrice);
      if (options?.maxPrice != null) query = query.lte("price", options.maxPrice);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
    refetchInterval: 15_000,
  });
}

export interface ScrapedStats {
  total: number;
  byPlatform: Record<string, number>;
  authentique: number;
  best_replica: number;
  faux: number;
  avgPrice: number;
}

export interface ScrapedAlert {
  id: string;
  type: string;
  message: string;
  title: string;
  date: string;
  read: boolean;
  source_url?: string;
}

export function useScrapedStats() {
  return useQuery({
    queryKey: qKey("scraped", "stats"),
    queryFn: async (): Promise<ScrapedStats> => ({
      total: 0,
      byPlatform: {},
      authentique: 0,
      best_replica: 0,
      faux: 0,
      avgPrice: 0,
    }),
    staleTime: 30_000,
    refetchInterval: 15_000,
  });
}

export function useScrapedAlerts() {
  return useQuery({
    queryKey: qKey("scraped", "alerts"),
    queryFn: async (): Promise<ScrapedAlert[]> => [],
    staleTime: 15_000,
    refetchInterval: 15_000,
  });
}

/* ══════════════════════════════════════════════════════════════════════
   RESSSEL EXTENSION — NOUVELLES REQUÊTES SUPABASE
   ═════════════════════════════════════════════════════════════════════ */

// ── Shipping Zones ──
export function useResselShippingZones() { return useResselQuery(qKey("ressel", "shipping-zones"), async () => { const { data } = await supabase.from("ressel_shipping_zones").select("*"); return data || []; }, 30_000); }
export function useCreateResselShippingZone() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_shipping_zones").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "shipping-zones")]); }
export function useUpdateResselShippingZone() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_shipping_zones").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "shipping-zones")]); }
export function useDeleteResselShippingZone() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_shipping_zones").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "shipping-zones")]); }

// ── Warehouses ──
export function useResselWarehouses() { return useResselQuery(qKey("ressel", "warehouses"), async () => { const { data } = await supabase.from("ressel_warehouses").select("*"); return data || []; }, 30_000); }
export function useCreateResselWarehouse() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_warehouses").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "warehouses")]); }
export function useUpdateResselWarehouse() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_warehouses").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "warehouses")]); }
export function useDeleteResselWarehouse() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_warehouses").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "warehouses")]); }

// ── Warehouse Stock ──
export function useResselWarehouseStock() { return useResselQuery(qKey("ressel", "warehouse-stock"), async () => { const { data } = await supabase.from("ressel_warehouse_stock").select("*"); return data || []; }, 30_000); }
export function useUpdateResselWarehouseStock() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_warehouse_stock").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "warehouse-stock")]); }

// ── Purchase Orders ──
export function useResselPurchaseOrders() { return useResselQuery(qKey("ressel", "purchase-orders"), async () => { const { data } = await supabase.from("ressel_purchase_orders").select("*"); return data || []; }, 30_000); }
export function useCreateResselPurchaseOrder() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_purchase_orders").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "purchase-orders")]); }
export function useUpdateResselPurchaseOrder() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_purchase_orders").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "purchase-orders")]); }
export function useDeleteResselPurchaseOrder() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_purchase_orders").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "purchase-orders")]); }

export function useResselPurchaseOrderItems() { return useResselQuery(qKey("ressel", "purchase-order-items"), async () => { const { data } = await supabase.from("ressel_purchase_order_items").select("*"); return data || []; }, 30_000); }
export function useCreateResselPurchaseOrderItem() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_purchase_order_items").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "purchase-order-items")]); }

// ── Coupons (Ressel) ──
export function useResselCoupons() { return useResselQuery(qKey("ressel", "coupons"), async () => { const { data } = await supabase.from("ressel_coupons").select("*"); return data || []; }, 30_000); }
export function useCreateResselCoupon() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_coupons").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "coupons")]); }
export function useUpdateResselCoupon() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_coupons").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "coupons")]); }
export function useDeleteResselCoupon() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_coupons").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "coupons")]); }

// ── Affiliates ──
export function useResselAffiliates() { return useResselQuery(qKey("ressel", "affiliates"), async () => { const { data } = await supabase.from("ressel_affiliates").select("*"); return data || []; }, 30_000); }
export function useCreateResselAffiliate() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_affiliates").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "affiliates")]); }
export function useUpdateResselAffiliate() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_affiliates").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "affiliates")]); }
export function useDeleteResselAffiliate() { return useResselMutation(async (id: string) => { const { error } = await supabase.from("ressel_affiliates").delete().eq("id", id); if (error) throw error; }, [qKey("ressel", "affiliates")]); }

export function useResselAffiliateReferrals() { return useResselQuery(qKey("ressel", "affiliate-referrals"), async () => { const { data } = await supabase.from("ressel_affiliate_referrals").select("*"); return data || []; }, 30_000); }

// ── Product Reviews ──
export function useResselProductReviews() { return useResselQuery(qKey("ressel", "product-reviews"), async () => { const { data } = await supabase.from("ressel_product_reviews").select("*"); return data || []; }, 30_000); }
export function useCreateResselProductReview() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_product_reviews").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "product-reviews")]); }
export function useUpdateResselProductReview() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_product_reviews").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "product-reviews")]); }

// ── Newsletter Campaigns ──
export function useResselNewsletterCampaigns() { return useResselQuery(qKey("ressel", "newsletter-campaigns"), async () => { const { data, error } = await supabase.from("ressel_newsletter_campaigns").select("*"); if (error) throw error; return data || []; }, 30_000); }
export function useCreateResselNewsletterCampaign() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_newsletter_campaigns").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "newsletter-campaigns")]); }
export function useUpdateResselNewsletterCampaign() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_newsletter_campaigns").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "newsletter-campaigns")]); }

// ── VAT Rates ──
export function useResselVatRates() { return useResselQuery(qKey("ressel", "vat-rates"), async () => { const { data } = await supabase.from("ressel_vat_rates").select("*"); return data || []; }, 60_000); }
export function useUpsertResselVatRate() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_vat_rates").upsert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "vat-rates")]); }

// ── Bank Transactions ──
export function useResselBankTransactions() { return useResselQuery(qKey("ressel", "bank-transactions"), async () => { const { data, error } = await supabase.from("ressel_bank_transactions").select("*").order("created_at", { ascending: false }); if (error) throw error; return data || []; }, 30_000); }
export function useCreateResselBankTransaction() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_bank_transactions").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "bank-transactions")]); }
export function useCreateResselBankTransactions() { return useResselMutation(async (rows: Record<string, unknown>[]) => { const { data, error } = await supabase.from("ressel_bank_transactions").insert(rows).select(); if (error) throw error; return data || []; }, [qKey("ressel", "bank-transactions")]); }
export function useUpdateResselBankTransaction() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_bank_transactions").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "bank-transactions")]); }

// ── Ecommerce Connectors ──
export function useResselEcommerceConnectors() { return useResselQuery(qKey("ressel", "ecommerce-connectors"), async () => { const { data } = await supabase.from("ressel_ecommerce_connectors").select("*"); return data || []; }, 30_000); }
export function useCreateResselEcommerceConnector() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_ecommerce_connectors").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "ecommerce-connectors")]); }
export function useUpdateResselEcommerceConnector() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_ecommerce_connectors").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "ecommerce-connectors")]); }

// ── Payment Transactions ──
export function useResselPaymentTransactions() { return useResselQuery(qKey("ressel", "payment-transactions"), async () => { const { data } = await supabase.from("ressel_payment_transactions").select("*"); return data || []; }, 30_000); }
export function useCreateResselPaymentTransaction() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_payment_transactions").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "payment-transactions")]); }

// ── AI Product Descriptions ──
export function useResselAiDescriptions() { return useResselQuery(qKey("ressel", "ai-descriptions"), async () => { const { data } = await supabase.from("ressel_ai_descriptions").select("*"); return data || []; }, 30_000); }
export function useCreateResselAiDescription() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_ai_descriptions").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "ai-descriptions")]); }

// ── Repricing Rules ──
export function useResselRepricingRules() { return useResselQuery(qKey("ressel", "repricing-rules"), async () => { const { data } = await supabase.from("ressel_repricing_rules").select("*"); return data || []; }, 30_000); }
export function useCreateResselRepricingRule() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_repricing_rules").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "repricing-rules")]); }
export function useUpdateResselRepricingRule() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_repricing_rules").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "repricing-rules")]); }

// ── Support Chatbot ──
export function useResselSupportChatbots() { return useResselQuery(qKey("ressel", "support-chatbots"), async () => { const { data } = await supabase.from("ressel_support_chatbots").select("*"); return data || []; }, 30_000); }
export function useCreateResselSupportChatbot() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_support_chatbots").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "support-chatbots")]); }
export function useUpdateResselSupportChatbot() { return useResselMutation(async ({ id, data }: { id: string; data: any }) => { const { data: updated, error } = await supabase.from("ressel_support_chatbots").update(data).eq("id", id).select().single(); if (error) throw error; return updated; }, [qKey("ressel", "support-chatbots")]); }
export function useCreateResselChatbotMessage() { return useResselMutation(async (data: any) => { const { data: inserted, error } = await supabase.from("ressel_chatbot_messages").insert(data).select().single(); if (error) throw error; return inserted; }, [qKey("ressel", "support-chatbots")]); }
// -- License Keys --
export function useLicenseKeys() {
  return useQuery({
    queryKey: qKey("license_keys"),
    queryFn: async () => {
      const { data, error } = await supabase.from("license_keys").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    staleTime: 30_000,
  });
}

export function useGenerateLicenseKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { plan: string; plan_label: string; price_paid: number; is_lifetime: boolean }) => {
      // La clé est générée côté base par une RPC admin (hasard serveur, rôle
      // vérifié depuis profiles). Le navigateur n'écrit plus dans license_keys.
      const { data, error } = await supabase.rpc("admin_generate_license_key", {
        p_plan: payload.plan,
        p_plan_label: payload.plan_label,
        p_price_paid: payload.price_paid,
        p_is_lifetime: payload.is_lifetime,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qKey("license_keys") }),
  });
}

export function useActivateLicenseKey() {
  const qc = useQueryClient();
  return useMutation({
    // Le navigateur ne fait plus confiance à son propre état : la clé est envoyée
    // au RPC atomique `activate_license_key`, qui décide de l'identité (auth.uid())
    // et écrit license_keys + profiles dans la même transaction.
    mutationFn: async (key: string) => activateLicenseKey(key),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qKey("license_keys") });
      qc.invalidateQueries({ queryKey: qKey("profile") });
    },
  });
}

// ── Temps réel (nécessite Supabase connecté) ──
export function useRealtimeOrders(onNewOrder?: (order: any) => void) {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase.channel("realtime-orders");
    channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, (payload) => {
        qc.invalidateQueries({ queryKey: qKey("orders") });
        onNewOrder?.(payload.new);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [qc, onNewOrder]);
}

export function useRealtimeLicenses(onChange?: (license: any) => void) {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase.channel("realtime-licenses");
    channel
      .on("postgres_changes", { event: "*", schema: "public", table: "license_keys" }, (payload) => {
        qc.invalidateQueries({ queryKey: qKey("license_keys") });
        onChange?.(payload.new || payload.old);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [qc, onChange]);
}
