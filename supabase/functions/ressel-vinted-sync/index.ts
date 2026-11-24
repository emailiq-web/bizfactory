import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.105.4";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

// Publishable (ex-"anon") key — used ONLY to verify the caller's Supabase JWT.
// Never verify an untrusted token with the service role key.
const publishableKey =
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
  "sb_publishable_cAZK0wtC1ud4DzM7wlvr-Q_7rcynWOW";

// Admin client: service role, bypasses RLS. Every write below is explicitly
// scoped with the user_id resolved from the verified JWT (never from the body).
const supabase = createClient(supabaseUrl, serviceRoleKey);

// Auth client: publishable key, strictly for auth.getUser(jwt).
const authClient = createClient(supabaseUrl, publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

/**
 * CORS — never a wildcard.
 * The caller is a browser extension: chrome-extension://<32 letters>,
 * moz-extension://<uuid> or edge-extension://<32 letters>.
 * Set BF_EXTENSION_ORIGIN to a comma-separated allowlist once the extension ID
 * is final; until then any browser-extension origin is accepted. Configured
 * values must themselves be extension origins — an ordinary web origin is
 * always rejected.
 */
function isExtensionOriginValue(value: string): boolean {
  return (
    /^(chrome|edge)-extension:\/\/[a-p]{32}$/.test(value) ||
    /^moz-extension:\/\/[0-9a-f-]{36}$/.test(value)
  );
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  const configured = (Deno.env.get("BF_EXTENSION_ORIGIN") || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const isExtensionOrigin = isExtensionOriginValue(origin);
  const allowed =
    isExtensionOrigin &&
    (configured.length === 0 ||
      configured.some((o) => isExtensionOriginValue(o) && o === origin));

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (allowed) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function bearerFrom(req: Request): string {
  const match = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

// ─────────────────────────────────────────────────────────────────────────────
// Ownership helpers
//
// 8 core tables expose `user_id` (made nullable by 02_ressel_sync_ownerless.sql)
// → we write the verified user id into every row.
//
// The wishlist tables have NO `user_id` column in the originally deployed
// schema (migration 05 adds one). Until then, deterministic ids are namespaced
// with the user's UUID. Core sync tables also use globally-unique text ids,
// so their ids are namespaced too: otherwise two users syncing the same Vinted
// item would overwrite each other despite the explicit `user_id` write.
// ─────────────────────────────────────────────────────────────────────────────
function scopedId(userId: string, suffix: string): string {
  return `vint_${userId}_${suffix}`;
}

function wishId(userId: string, suffix: string): string {
  return scopedId(userId, suffix);
}

function wishItemId(userId: string, raw: unknown): string {
  const value = String(raw ?? "");
  const bare = value.startsWith("vint_fav_") ? value.slice("vint_fav_".length) : value;
  return wishId(userId, `fav_${bare}`);
}

function wishBrandId(userId: string, name: string): string {
  return wishId(userId, `brand_${String(name).toLowerCase().replace(/[^a-z0-9]/g, "_")}`);
}

// Migration 05 added `user_id` (NOT NULL) to the 4 wishlist tables. Detect it
// once so this function works both before and after that migration:
//  - column present → write the verified user_id on every wishlist row;
//  - column absent  → deterministic ids stay namespaced with userId (wishId).
let wishlistHasUserId: boolean | null = null;
async function supportsWishlistOwner(): Promise<boolean> {
  if (wishlistHasUserId !== null) return wishlistHasUserId;
  const { error } = await supabase.from("ressel_wishlist_items").select("user_id").limit(1);
  const message = error?.message || "";
  const missing =
    !!error &&
    (/42703/.test(message) ||
      /could not find.*user_id|user_id.*(does not exist|not exist)|schema cache/i.test(message));
  wishlistHasUserId = !missing;
  return wishlistHasUserId;
}

function mapItem(item: any, userId: string) {
  const price = parseFloat(item.price) || 0;
  return {
    id: scopedId(userId, `product_${item.id}`),
    user_id: userId,
    name: item.title || "Article sans titre",
    image: item.photos?.[0]?.url || item.photo?.url || "👗",
    // Le flux Vinted ne fournit PAS de coût d'achat. On écrit NULL, jamais un
    // pourcentage inventé : la marge n'est calculée que côté lecture, une fois
    // que le marchand a réellement renseigné son coût (voir migration 06).
    cost_price: null,
    sell_price: price,
    stock: item.status === "sold" ? 0 : (item.status === "reserved" ? 0 : 1),
    platform: "Vinted",
    category: item.brand?.title || item.category?.name || "Mode",
    status: item.status === "sold" ? "archivé" : item.status === "reserved" ? "actif" : "actif",
    margin: null,
    added_date: item.created_at_ts
      ? new Date(item.created_at_ts * 1000).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
  };
}

function mapOrder(order: any, userId: string) {
  const amount = parseFloat(order.total) || (order.item ? parseFloat(order.item.price) : 0) || 0;
  return {
    id: scopedId(userId, `order_${order.id}`),
    user_id: userId,
    product: order.item?.title || order.title || "Article Vinted",
    customer: order.buyer?.login || order.buyer?.username || "Acheteur Vinted",
    email: order.buyer?.email || "",
    amount: Math.round(amount * 100) / 100,
    // Gain inconnu : aucun coût d'achat n'est transmis par Vinted. Les KPI
    // affichent « gain inconnu » au lieu d'un faux chiffre.
    profit: null,
    status: order.status === "paid" ? "livré" : order.status === "shipped" || order.status === "sent" ? "expédié" : "en attente",
    platform: "Vinted",
    date: order.updated_at_ts
      ? new Date(order.updated_at_ts * 1000).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
  };
}

function mapClient(order: any, userId: string) {
  const buyer = order.buyer || {};
  return {
    id: scopedId(userId, `buyer_${buyer.id || order.id}`),
    user_id: userId,
    name: buyer.login || buyer.username || "Acheteur Vinted",
    email: buyer.email || "",
    avatar: buyer.avatar || "",
    location: buyer.city || "",
    total_orders: 1,
    total_spent: parseFloat(order.total) || 0,
    last_order: order.updated_at_ts
      ? new Date(order.updated_at_ts * 1000).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
    joined_date: buyer.created_at_ts
      ? new Date(buyer.created_at_ts * 1000).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
    status: "régulier",
    favorite_platform: "Vinted",
  };
}

function mapShipment(order: any, userId: string) {
  const shipment = order.shipment || order.shipping || {};
  return {
    id: scopedId(userId, `shipment_${order.id}`),
    user_id: userId,
    carrier: shipment.carrier || shipment.carrier_name || "Vinted",
    carrier_logo: "📦",
    tracking_number: shipment.tracking_number || shipment.tracking_code || "",
    product: order.item?.title || "Article Vinted",
    destination: shipment.destination || order.buyer?.city || "",
    weight: "0.5 kg",
    cost: parseFloat(shipment.price || shipment.cost || 0),
    status: order.status === "paid" ? "livré" : order.status === "shipped" || order.status === "sent" ? "expédié" : "en préparation",
    estimated_date: shipment.estimated_delivery || shipment.delivery_date || "",
    actual_date: order.status === "paid" ? (order.updated_at_ts ? new Date(order.updated_at_ts * 1000).toISOString().split("T")[0] : "") : null,
    origin: "",
  };
}

function mapReturn(ret: any, userId: string) {
  return {
    id: scopedId(userId, `return_${ret.id}`),
    user_id: userId,
    order_id: scopedId(userId, `order_${ret.order_id || ret.id}`),
    product: ret.item?.title || "Article Vinted",
    customer: ret.buyer?.login || "Acheteur",
    reason: ret.reason || "Demande de retour",
    amount: parseFloat(ret.amount || ret.item?.price || 0),
    status: ret.status === "approved" ? "approuvé" : ret.status === "refunded" ? "remboursé" : ret.status === "rejected" ? "refusé" : "en attente",
    condition: ret.condition || "",
    date_requested: ret.created_at_ts ? new Date(ret.created_at_ts * 1000).toISOString().split("T")[0] : "",
    date_processed: ret.updated_at_ts ? new Date(ret.updated_at_ts * 1000).toISOString().split("T")[0] : null,
    notes: ret.details || ret.description || "",
  };
}

function mapAlert(conv: any, userId: string) {
  return {
    id: scopedId(userId, `conversation_alert_${conv.id}`),
    user_id: userId,
    type: "info",
    message: `${conv.last_message?.text?.slice(0, 100) || "Nouveau message"} (${conv.buyer?.login || "Inconnu"})`,
    product: conv.item?.title || "",
    date: conv.last_message?.created_at_ts
      ? new Date(conv.last_message.created_at_ts * 1000).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
    read: false,
  };
}

function mapRevenue(payouts: any[], userId: string) {
  const months: Record<string, { revenue: number; orders: number }> = {};
  for (const p of payouts) {
    const d = p.created_at_ts ? new Date(p.created_at_ts * 1000) : new Date();
    const key = d.toLocaleString("fr-FR", { month: "short" }).replace(".", "").slice(0, 3);
    const amount = parseFloat(p.amount || p.total || 0);
    if (!months[key]) months[key] = { revenue: 0, orders: 0 };
    months[key].revenue += amount;
    months[key].orders += 1;
  }
  return Object.entries(months).map(([month, data]) => ({
    user_id: userId,
    month,
    revenue: Math.round(data.revenue * 100) / 100,
    // Aucun coût transmis : le gain reste inconnu (migration 06).
    profit: null,
    orders: data.orders,
  }));
}

serve(async (req) => {
  const cors = corsHeaders(req);

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, cors);

  // ── Authentification OBLIGATOIRE ──────────────────────────────────────────
  // The extension must send its Supabase session JWT, NOT the Vinted bearer.
  const jwt = bearerFrom(req);
  if (!jwt) return json({ error: "Missing Supabase bearer token" }, 401, cors);

  const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
  if (authError || !authData?.user) {
    return json({ error: "Invalid or expired Supabase token" }, 401, cors);
  }
  const userId = authData.user.id;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400, cors);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Invalid JSON body" }, 400, cors);
  }

  // Identity never comes from the client: drop every spoofable field before
  // touching the database. userId above is the ONLY source of ownership.
  delete body.user_id;
  delete body.auth_token;
  delete body.access_token;
  delete body.vinted_token;
  delete body.bizfactory_access_token;

  try {
    const result: Record<string, number> = {};
    const wishOwner = await supportsWishlistOwner();
    const owned = <T extends Record<string, any>>(row: T): T =>
      wishOwner ? ({ ...row, user_id: userId } as T) : row;

    // Items → ressel_products
    if (body.items?.length) {
      const products = body.items.map((item: any) => mapItem(item, userId));
      const { error } = await supabase.from("ressel_products").upsert(products, { onConflict: "id" });
      if (error) throw error;
      result.products = products.length;
    }

    // Orders → ressel_orders, ressel_clients, ressel_shipments
    if (body.orders?.length) {
      const { error: oErr } = await supabase
        .from("ressel_orders")
        .upsert(body.orders.map((o: any) => mapOrder(o, userId)), { onConflict: "id" });
      if (oErr) throw oErr;
      result.orders = body.orders.length;

      const clients = body.orders.map((o: any) => mapClient(o, userId)).filter((c: any) => c.name !== "Acheteur Vinted");
      if (clients.length > 0) {
        const { error: cErr } = await supabase.from("ressel_clients").upsert(clients, { onConflict: "id" });
        if (cErr) throw cErr;
        result.clients = clients.length;
      }

      const shipments = body.orders.map((o: any) => mapShipment(o, userId)).filter((s: any) => s.tracking_number);
      if (shipments.length > 0) {
        const { error: sErr } = await supabase.from("ressel_shipments").upsert(shipments, { onConflict: "id" });
        if (sErr) throw sErr;
        result.shipments = shipments.length;
      }
    }

    // Returns → ressel_returns
    if (body.returns?.length) {
      const { error } = await supabase
        .from("ressel_returns")
        .upsert(body.returns.map((r: any) => mapReturn(r, userId)), { onConflict: "id" });
      if (error) throw error;
      result.returns = body.returns.length;
    }

    // Conversations → ressel_alerts
    if (body.conversations?.length) {
      const alerts = body.conversations.map((c: any) => mapAlert(c, userId)).slice(0, 20);
      const { error } = await supabase.from("ressel_alerts").upsert(alerts, { onConflict: "id" });
      if (error) throw error;
      result.alerts = body.conversations.length;
    }

    // Payouts/balance → ressel_revenue_monthly
    // unique(user_id, month) exists, so an atomic upsert is enough — no more
    // ownerless select-then-update path.
    if (body.payouts?.length) {
      const revenue = mapRevenue(body.payouts, userId);
      for (const row of revenue) {
        const { error } = await supabase
          .from("ressel_revenue_monthly")
          .upsert(row, { onConflict: "user_id,month" });
        if (error) throw error;
      }
      result.revenue = revenue.length;
    }

    // Platform revenue (computed from orders) — scoped to this user only.
    if (body.orders?.length) {
      const totalRevenue = body.orders.reduce((s: number, o: any) => s + (parseFloat(o.total) || 0), 0);
      const { error: delErr } = await supabase
        .from("ressel_platform_revenue")
        .delete()
        .eq("name", "Vinted")
        .eq("user_id", userId);
      if (delErr) throw delErr;

      const { error } = await supabase.from("ressel_platform_revenue").insert({
        name: "Vinted",
        user_id: userId,
        revenue: Math.round(totalRevenue * 100) / 100,
        // Aucun coût d'achat dans le flux : on ne peut pas déclarer de gain.
        profit: null,
        change: "+0%",
      });
      if (error) throw error;
    }

    // ===== WISHLIST / BOOKMARKS =====
    // No user_id column on these tables → ids are namespaced with userId.
    if (body.bookmarks?.length) {
      let wishlistCount = 0;

      for (const bm of body.bookmarks) {
        const id = wishItemId(userId, bm.id);
        const currentPrice = parseFloat(bm.price) || 0;
        const seller = bm.user || {};

        // Check if already tracked (only this user's row)
        const { data: existing } = await supabase.from("ressel_wishlist_items")
          .select("price, original_price, lowest_price, status")
          .eq("id", id)
          .maybeSingle();

        const now = new Date().toISOString();
        const itemStatus = bm.status === "sold" ? "vendu" : bm.status === "deleted" ? "supprimé" : "disponible";

        if (existing) {
          const oldPrice = parseFloat(existing.price) || currentPrice;
          const oldLowest = parseFloat(existing.lowest_price) || currentPrice;
          const priceDrop = oldPrice - currentPrice;

          const updates: Record<string, any> = {
            price: currentPrice,
            last_checked: now,
            updated_at: now,
          };

          if (priceDrop > 0) {
            updates.price_dropped = true;
            updates.price_drop_amount = Math.round(priceDrop * 100) / 100;
          }
          if (currentPrice < oldLowest) {
            updates.lowest_price = currentPrice;
          }
          if (itemStatus !== existing.status) {
            updates.status = itemStatus;
            if (itemStatus === "vendu") {
              const { error: alertErr } = await supabase.from("ressel_alerts").upsert({
                id: wishId(userId, `alert_sold_${bm.id}`),
                user_id: userId,
                type: "info",
                message: `💔 "${(bm.title || "Article").slice(0, 60)}" a été vendu !`,
                product: bm.title || "",
                date: now.split("T")[0],
                read: false,
              }, { onConflict: "id" });
              if (alertErr) throw alertErr;
              result.wishlist_alerts_sold = (result.wishlist_alerts_sold || 0) + 1;
            }
          }

          const { error: updErr } = await supabase.from("ressel_wishlist_items").update(owned(updates)).eq("id", id);
          if (updErr) throw updErr;
          wishlistCount++;

          // Generate alert for price drop
          if (priceDrop > 0) {
            const { error: alertErr } = await supabase.from("ressel_alerts").upsert({
              id: wishId(userId, `alert_drop_${bm.id}`),
              user_id: userId,
              type: "baisse_prix",
              message: `📉 "${(bm.title || "Article").slice(0, 50)}" a baissé de ${priceDrop.toFixed(2)} €`,
              product: bm.title || "",
              date: now.split("T")[0],
              read: false,
            }, { onConflict: "id" });
            if (alertErr) throw alertErr;
            result.wishlist_alerts_drop = (result.wishlist_alerts_drop || 0) + 1;
          }
        } else {
          // New bookmark → insert (id already namespaced with userId)
          const { error: insErr } = await supabase.from("ressel_wishlist_items").upsert(owned({
            id,
            item_id: String(bm.id),
            title: bm.title || "",
            image: bm.photos?.[0]?.url || bm.photo?.url || "⭐",
            price: currentPrice,
            original_price: currentPrice,
            lowest_price: currentPrice,
            seller_name: seller.login || "",
            seller_id: String(seller.id || ""),
            url: `https://www.vinted.com/items/${bm.id}`,
            status: itemStatus,
            category: bm.category?.title || bm.brand?.title || "",
            size: bm.size_title || "",
            brand: bm.brand?.title || "",
            condition: bm.status_comment || "",
            last_checked: now,
          }), { onConflict: "id" });
          if (insErr) throw insErr;
          wishlistCount++;
        }
      }

      result.wishlist = wishlistCount;
      if (result.wishlist_alerts_sold || result.wishlist_alerts_drop) {
        result.wishlist_alerts = (result.wishlist_alerts_sold || 0) + (result.wishlist_alerts_drop || 0);
      }
    }

    // ===== BRANDS (auto-détection des marques depuis les favoris) =====
    if (body.brands?.length) {
      const now = new Date().toISOString();
      let brandCount = 0;
      for (const b of body.brands) {
        const id = wishBrandId(userId, b.name);
        const { data: existing } = await supabase.from("ressel_wishlist_brands")
          .select("id, item_count, tracked")
          .eq("id", id)
          .maybeSingle();

        const isAuto = b.count >= 2;
        const avgPrice = b.items?.length > 0
          ? b.items.reduce((s: number, i: any) => s + (parseFloat(i.price) || 0), 0) / b.items.length
          : 0;
        void avgPrice; // conservé pour compatibilité avec l'ancien calcul

        if (existing) {
          const { error } = await supabase.from("ressel_wishlist_brands").update(owned({
            name: b.name,
            item_count: b.count,
            last_checked: now,
            tracked: existing.tracked || isAuto,
            auto_detected: true,
            updated_at: now,
          })).eq("id", id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("ressel_wishlist_brands").insert(owned({
            id,
            name: b.name,
            item_count: b.count,
            tracked: isAuto,
            auto_detected: true,
            last_checked: now,
          }));
          if (error) throw error;
          brandCount++;
        }
      }
      result.brands_tracked = brandCount;
    }

    // ===== DEALS (similar items at lower price) =====
    let totalDealCount = 0;

    // Per-item deals (from bookmarks)
    if (body.deals?.length) {
      for (const deal of body.deals) {
        const dealId = wishId(userId, `deal_${deal.wishlist_item_id}_${deal.matched_item_id}`);
        const { error } = await supabase.from("ressel_wishlist_deals").upsert(owned({
          id: dealId,
          wishlist_item_id: wishItemId(userId, deal.wishlist_item_id),
          matched_item_id: deal.matched_item_id,
          matched_item_title: deal.matched_item_title,
          matched_item_price: deal.matched_item_price,
          matched_item_url: deal.matched_item_url,
          matched_item_image: deal.matched_item_image,
          price_difference: deal.price_difference,
          similarity_score: deal.similarity_score || 85,
        }), { onConflict: "id" });
        if (error) throw error;
        totalDealCount++;
      }
    }

    // Brand-specific deals
    if (body.brand_deals?.length) {
      const now = new Date().toISOString();
      for (const deal of body.brand_deals) {
        const brandId = wishBrandId(userId, deal.brand || "unknown");
        const dealId = wishId(userId, `deal_brand_${deal.matched_item_id}`);
        const { error: dealErr } = await supabase.from("ressel_wishlist_deals").upsert(owned({
          id: dealId,
          wishlist_item_id: brandId,
          matched_item_id: deal.matched_item_id,
          matched_item_title: deal.matched_item_title,
          matched_item_price: deal.matched_item_price,
          matched_item_url: deal.matched_item_url,
          matched_item_image: deal.matched_item_image,
          price_difference: deal.price_difference,
          similarity_score: Math.min(deal.similarity_score || 85, 99),
        }), { onConflict: "id" });
        if (dealErr) throw dealErr;
        totalDealCount++;

        const { error: brandErr } = await supabase.from("ressel_wishlist_brands").update(owned({
          last_deal_price: deal.matched_item_price,
          last_deal_found: now,
          updated_at: now,
        })).eq("id", brandId);
        if (brandErr) throw brandErr;
      }
    }

    result.deals = totalDealCount;

    // Generate alerts for deals
    if (totalDealCount > 0) {
      const brandDeals = body.brand_deals || [];
      const brandNames = [...new Set(brandDeals.map((d: any) => d.brand).filter(Boolean))];

      if (brandNames.length > 0) {
        for (const brand of brandNames.slice(0, 3)) {
          const brandDealCount = brandDeals.filter((d: any) => d.brand === brand).length;
          const { error } = await supabase.from("ressel_alerts").upsert({
            id: wishId(userId, `alert_brand_${String(brand).toLowerCase().replace(/[^a-z0-9]/g, "_")}`),
            user_id: userId,
            type: "opportunité",
            message: `🏷️ ${brandDealCount} article${brandDealCount > 1 ? "s" : ""} ${brand} trouvé${brandDealCount > 1 ? "s" : ""} à bon prix !`,
            product: brand,
            date: new Date().toISOString().split("T")[0],
            read: false,
          }, { onConflict: "id" });
          if (error) throw error;
        }
      }

      const itemDealCount = body.deals?.length || 0;
      if (itemDealCount > 0) {
        const { error } = await supabase.from("ressel_alerts").upsert({
          id: wishId(userId, `alert_deals_${Date.now()}`),
          user_id: userId,
          type: "opportunité",
          message: `🎯 ${itemDealCount} bonne${itemDealCount > 1 ? "s" : ""} affaire${itemDealCount > 1 ? "s" : ""} trouvée${itemDealCount > 1 ? "s" : ""} sur tes favoris !`,
          product: `${itemDealCount} deals`,
          date: new Date().toISOString().split("T")[0],
          read: false,
        }, { onConflict: "id" });
        if (error) throw error;
      }
    }

    return json(
      { ok: true, user_id: userId, ...result, total: Object.values(result).reduce((a: number, b: number) => a + b, 0) },
      200,
      cors,
    );
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : String(err) }, 500, cors);
  }
});
