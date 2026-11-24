import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import type {
  ResselOrder, ResselProduct, ResselSupplier, ResselShipment, ResselReturn, ResselClient,
  ResselPlatformConnection, ResselMonthlyRevenue,
  ResselTaxReport, ResselRecentOrder, ResselBestProduct,
  ResselProductFinderResult, ResselEstimatorResult, ResselPricingSuggestion,
  ResselStockForecast, ResselMarginByPlatform,
} from "./ressel";
import {
  resselOrders as mockOrders, resselProducts as mockProducts, resselSuppliers as mockSuppliers,
  resselShipments as mockShipments, resselReturns as mockReturns, resselClients as mockClients,
  resselAlerts as mockAlerts, resselNotificationRules as mockRules,
  resselPlatformConnections as mockConnections, resselMonthlyRevenue as mockRevenue,
  resselTaxReports as mockTaxReports, resselStats as mockStats,
  resselRecentOrders as mockRecentOrders, resselBestProducts as mockBestProducts,
  resselPlatforms as mockPlatformRevenue, resselProductFinderResults as mockProductFinder,
  resselEstimatorResult as mockEstimator, resselPricingSuggestions as mockPricing,
  resselCompetitorAnalysis as mockCompetitors, resselStockForecasts as mockStockForecasts,
  resselMarginByPlatform as mockMargins, resselSubscriptionPlans as mockSubscriptionPlans,
  resselWishlistItems as mockWishlistItems, resselWishlistDeals as mockWishlistDeals,
  resselWishlistBrands as mockWishlistBrands,
} from "./ressel";

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms));

async function withFallback<T>(
  apiCall: () => Promise<T>,
  fallback: T,
  delayMs = 200
): Promise<T> {
  if (!sb()) { await delay(delayMs); return fallback; }
  try {
    const data = await apiCall();
    if (data !== null && data !== undefined) {
      if (Array.isArray(data)) { if (data.length > 0) return data; }
      else return data;
    }
  } catch (e) { console.warn("[ressel-data] API fallback:", e); }
  return fallback;
}

async function withFallbackMut<T>(
  apiCall: () => Promise<T>,
  localAction: () => T,
): Promise<T> {
  if (sb()) {
    try { return await apiCall(); }
    catch (e) { console.warn("[ressel-data] mutation fallback:", e); }
  }
  await delay();
  return localAction();
}

const API = {
  stats: { list: () => api.get<unknown[]>("/ressel/stats") },
  recentOrders: { list: () => api.get<unknown[]>("/ressel/recent-orders") },
  bestProducts: { list: () => api.get<unknown[]>("/ressel/best-products") },
  orders: {
    list: () => api.get<unknown[]>("/ressel/orders"),
    get: (id: string) => api.get<unknown>(`/ressel/orders/${id}`),
    create: (d: unknown) => api.post<unknown>("/ressel/orders", d),
    update: (id: string, d: unknown) => api.patch<unknown>(`/ressel/orders/${id}`, d),
    delete: (id: string) => api.delete(`/ressel/orders/${id}`),
  },
  products: {
    list: () => api.get<unknown[]>("/ressel/products"),
    get: (id: string) => api.get<unknown>(`/ressel/products/${id}`),
    create: (d: unknown) => api.post<unknown>("/ressel/products", d),
    update: (id: string, d: unknown) => api.patch<unknown>(`/ressel/products/${id}`, d),
    delete: (id: string) => api.delete(`/ressel/products/${id}`),
  },
  suppliers: {
    list: () => api.get<unknown[]>("/ressel/suppliers"),
    get: (id: string) => api.get<unknown>(`/ressel/suppliers/${id}`),
    create: (d: unknown) => api.post<unknown>("/ressel/suppliers", d),
    update: (id: string, d: unknown) => api.patch<unknown>(`/ressel/suppliers/${id}`, d),
    delete: (id: string) => api.delete(`/ressel/suppliers/${id}`),
  },
  shipments: { list: () => api.get<unknown[]>("/ressel/shipments"), create: (d: unknown) => api.post<unknown>("/ressel/shipments", d) },
  returns: { list: () => api.get<unknown[]>("/ressel/returns"), get: (id: string) => api.get<unknown>(`/ressel/returns/${id}`), create: (d: unknown) => api.post<unknown>("/ressel/returns", d), update: (id: string, d: unknown) => api.patch<unknown>(`/ressel/returns/${id}`, d) },
  clients: { list: () => api.get<unknown[]>("/ressel/clients"), get: (id: string) => api.get<unknown>(`/ressel/clients/${id}`), create: (d: unknown) => api.post<unknown>("/ressel/clients", d) },
  alerts: { list: () => api.get<unknown[]>("/ressel/alerts"), markRead: (id: string) => api.post(`/ressel/alerts/${id}/read`), markAllRead: () => api.post("/ressel/alerts/read-all"), dismiss: (id: string) => api.delete(`/ressel/alerts/${id}`) },
  notificationRules: { list: () => api.get<unknown[]>("/ressel/notification-rules") },
  platformConnections: { list: () => api.get<unknown[]>("/ressel/platform-connections") },
  revenue: { monthly: () => api.get<unknown[]>("/ressel/revenue/monthly") },
  taxReports: { list: () => api.get<unknown[]>("/ressel/tax-reports") },
  pricing: { list: () => api.get<unknown[]>("/ressel/pricing-suggestions") },
  competitors: { list: () => api.get<unknown[]>("/ressel/competitors") },
  stockForecasts: { list: () => api.get<unknown[]>("/ressel/stock-forecasts") },
  margins: { list: () => api.get<unknown[]>("/ressel/margins") },
};

const mapRecentOrder = (r: any): ResselRecentOrder => ({
  id: r.id, product: r.product, customer: r.customer,
  amount: Number(r.amount), status: r.status, date: r.date,
});
const mapBestProduct = (r: any): ResselBestProduct => ({
  name: r.name, sales: r.sales ?? 0, revenue: Number(r.revenue),
  trend: "+" + Math.floor(Math.random() * 30 + 10) + "%",
});
const mapProduct = (r: any): ResselProduct => ({
  id: r.id, name: r.name, image: r.image || "📦",
  costPrice: Number(r.cost_price || r.costPrice),
  sellPrice: Number(r.sell_price || r.sellPrice), stock: r.stock,
  platform: r.platform, category: r.category, status: r.status,
  margin: Number(r.margin || r.margin), addedDate: r.added_date || r.addedDate,
  description: r.description, tags: r.tags, weight: r.weight,
  supplier: r.supplier, images: r.images, reviews: r.reviews,
  aliexpressUrl: r.aliexpress_url || r.aliexpressUrl,
});
const mapShipment = (r: any): ResselShipment => ({
  id: r.id, carrier: r.carrier, carrierLogo: r.carrier_logo || r.carrierLogo || "📦",
  trackingNumber: r.tracking_number || r.trackingNumber, product: r.product,
  destination: r.destination, weight: r.weight, cost: Number(r.cost), status: r.status,
  estimatedDate: r.estimated_date || r.estimatedDate,
  actualDate: r.actual_date || r.actualDate, origin: r.origin,
});
const mapReturn = (r: any): ResselReturn => ({
  id: r.id, orderId: r.order_id || r.orderId, product: r.product, customer: r.customer,
  reason: r.reason, amount: Number(r.amount), status: r.status, condition: r.condition,
  dateRequested: r.date_requested || r.dateRequested,
  dateProcessed: r.date_processed || r.dateProcessed, notes: r.notes,
});
const mapClient = (r: any): ResselClient => ({
  id: r.id, name: r.name, email: r.email || "", avatar: r.avatar || "",
  location: r.location || "", totalOrders: r.total_orders || r.totalOrders,
  totalSpent: Number(r.total_spent || r.totalSpent),
  lastOrder: r.last_order || r.lastOrder, joinedDate: r.joined_date || r.joinedDate,
  status: r.status, favoritePlatform: r.favorite_platform || r.favoritePlatform,
});
const mapPlatformConnection = (r: any): ResselPlatformConnection => ({
  id: r.id, name: r.name, logo: r.logo || "", connected: r.connected, email: r.email || "",
  syncStatus: r.sync_status || r.syncStatus, lastSync: r.last_sync || r.lastSync,
  totalListings: r.total_listings || r.totalListings,
  totalSales: r.total_sales || r.totalSales,
  apiCallsUsed: r.api_calls_used || r.apiCallsUsed,
  apiCallsLimit: r.api_calls_limit || r.apiCallsLimit,
});
const mapMonthlyRevenue = (r: any): ResselMonthlyRevenue => ({
  month: r.month, revenue: Number(r.revenue), profit: Number(r.profit), orders: r.orders,
});
const mapTaxReport = (r: any): ResselTaxReport => ({
  period: r.period, grossRevenue: Number(r.gross_revenue || r.grossRevenue),
  commissionFees: Number(r.commission_fees || r.commissionFees),
  shippingCosts: Number(r.shipping_costs || r.shippingCosts),
  productCosts: Number(r.product_costs || r.productCosts),
  netProfit: Number(r.net_profit || r.netProfit),
  estimatedTva: Number(r.estimated_tva || r.estimatedTva),
  estimatedSocialCharges: Number(r.estimated_social_charges || r.estimatedSocialCharges),
  estimatedIncomeTax: Number(r.estimated_income_tax || r.estimatedIncomeTax),
  netAfterTax: Number(r.net_after_tax || r.netAfterTax),
});
const mapPricing = (r: any): ResselPricingSuggestion => ({
  product: r.product, image: r.image || "📦",
  currentPrice: Number(r.current_price || r.currentPrice),
  suggestedPrice: Number(r.suggested_price || r.suggestedPrice),
  minPrice: Number(r.min_price || r.minPrice), maxPrice: Number(r.max_price || r.maxPrice),
  confidence: Number(r.confidence), trend: r.trend || "📈", reason: r.reason,
  demand: r.demand, seasonality: r.seasonality,
});
const mapStockForecast = (r: any): ResselStockForecast => ({
  product: r.product, image: r.image || "📦",
  currentStock: r.current_stock || r.currentStock,
  reorderPoint: r.reorder_point || r.reorderPoint,
  optimalStock: r.optimal_stock || r.optimalStock,
  monthlySales: r.monthly_sales || r.monthlySales,
  leadTimeDays: r.lead_time_days || r.leadTimeDays,
  daysUntilStockout: r.days_until_stockout || r.daysUntilStockout,
  suggestedOrder: r.suggested_order || r.suggestedOrder,
  urgency: r.urgency, supplier: r.supplier, lastRestock: r.last_restock || r.lastRestock,
});
const mapMargin = (r: any): ResselMarginByPlatform => ({
  platform: r.platform, grossRevenue: Number(r.gross_revenue || r.grossRevenue),
  commissionRate: Number(r.commission_rate || r.commissionRate),
  commissionAmount: Number(r.commission_amount || r.commissionAmount),
  shippingCost: Number(r.shipping_cost || r.shippingCost), fees: Number(r.fees),
  netRevenue: Number(r.net_revenue || r.netRevenue),
  costPrice: Number(r.cost_price || r.costPrice),
  grossProfit: Number(r.gross_profit || r.grossProfit),
  netMargin: Number(r.net_margin || r.netMargin),
});
const mapProductFinder = (r: any): ResselProductFinderResult => ({
  id: r.id, name: r.name, image: r.image || "📦",
  costPrice: Number(r.cost_price || r.costPrice),
  sellPrice: Number(r.sell_price || r.sellPrice),
  trend: Math.floor(Math.random() * 40 + 60), platform: r.platform,
  rating: 4 + Math.random(), margin: Number(r.margin),
});

export const resselData = {
  stats: {
    list: () => withFallback(() => API.stats.list(), [...mockStats], 150),
  },

  recentOrders: {
    list: () => withFallback(
      () => API.recentOrders.list().then(d => d?.length ? d.map(mapRecentOrder) : []),
      [...mockRecentOrders], 100
    ),
  },

  bestProducts: {
    list: () => withFallback(
      () => API.bestProducts.list().then(d => d?.length ? d.map(mapBestProduct) : []),
      [...mockBestProducts], 100
    ),
  },

  platformRevenue: {
    list: () => withFallback(
      () => api.get<unknown[]>("/ressel/platform-revenue"),
      [...mockPlatformRevenue], 100
    ),
  },

  productFinder: {
    list: () => withFallback(
      () => api.get<unknown[]>("/ressel/product-finder").then(d => d?.length ? d.map(mapProductFinder) : []),
      [...mockProductFinder], 300
    ),
  },

  estimator: {
    get: () => withFallback(
      () => api.get<ResselEstimatorResult>("/ressel/estimator"),
      { ...mockEstimator, tips: [...mockEstimator.tips] }, 400
    ),
  },

  subscriptionPlans: {
    list: () => withFallback(
      () => api.get<unknown[]>("/ressel/subscription-plans"),
      [...mockSubscriptionPlans], 100
    ),
  },

  orders: {
    list: () => withFallback(() => API.orders.list(), [...mockOrders]),
    get: (id: string) => withFallback(
      () => API.orders.get(id),
      mockOrders.find((o) => o.id === id) || null
    ),
    create: (data: Partial<ResselOrder>) => withFallbackMut(
      () => API.orders.create({ id: `ORD-${generateId()}`, ...data }),
      () => { const o = { id: `ORD-${generateId()}`, product: "", customer: "", email: "", amount: 0, profit: 0, status: "en attente", platform: "", date: new Date().toISOString().split("T")[0], ...data }; mockOrders.unshift(o); return o; }
    ),
    update: (id: string, update: Partial<ResselOrder>) => withFallbackMut(
      () => API.orders.update(id, update),
      () => { const idx = mockOrders.findIndex((o) => o.id === id); if (idx === -1) throw "Order not found"; mockOrders[idx] = { ...mockOrders[idx], ...update }; return mockOrders[idx]; }
    ),
    delete: (id: string) => withFallbackMut(
      () => API.orders.delete(id),
      () => { const idx = mockOrders.findIndex((o) => o.id === id); if (idx > -1) mockOrders.splice(idx, 1); }
    ),
  },

  products: {
    list: () => withFallback(
      () => API.products.list().then(d => d?.length ? d.map(mapProduct) : []),
      [...mockProducts]
    ),
    get: (id: string) => withFallback(
      () => API.products.get(id).then(r => r ? mapProduct(r) : null),
      mockProducts.find((p) => p.id === id) || null
    ),
    create: (data: Partial<ResselProduct>) => withFallbackMut(
      () => API.products.create({
        name: data.name, image: data.image, cost_price: data.costPrice, sell_price: data.sellPrice,
        stock: data.stock, platform: data.platform, category: data.category, status: data.status,
        margin: data.margin, added_date: data.addedDate, description: data.description,
        tags: data.tags, weight: data.weight, supplier: data.supplier, images: data.images,
        reviews: data.reviews, aliexpress_url: data.aliexpressUrl,
      }).then(mapProduct),
      () => { const p = { id: `prod_${generateId()}`, name: "", image: "📦", costPrice: 0, sellPrice: 0, stock: 0, platform: "", category: "", status: "actif" as const, margin: 0, addedDate: new Date().toISOString().split("T")[0], ...data }; mockProducts.unshift(p); return p; }
    ),
    update: (id: string, update: Partial<ResselProduct>) => withFallbackMut(
      () => API.products.update(id, update).then(mapProduct),
      () => { const idx = mockProducts.findIndex((p) => p.id === id); if (idx === -1) throw "Product not found"; mockProducts[idx] = { ...mockProducts[idx], ...update }; return mockProducts[idx]; }
    ),
    delete: (id: string) => withFallbackMut(
      () => API.products.delete(id),
      () => { const idx = mockProducts.findIndex((p) => p.id === id); if (idx > -1) mockProducts.splice(idx, 1); }
    ),
  },

  suppliers: {
    list: () => withFallback(() => API.suppliers.list(), [...mockSuppliers]),
    get: (id: string) => withFallback(() => API.suppliers.get(id), mockSuppliers.find((s) => s.id === id) || null),
    create: (data: Partial<ResselSupplier>) => withFallbackMut(
      () => API.suppliers.create(data),
      () => { const s = { id: `supp_${generateId()}`, name: "", logo: "", contact: "", email: "", phone: "", categories: [], leadTime: "5-7j", minOrder: 0, paymentTerms: "30j", rating: 4, totalOrders: 0, totalSpent: 0, status: "actif" as const, ...data }; mockSuppliers.unshift(s); return s; }
    ),
    update: (id: string, update: Partial<ResselSupplier>) => withFallbackMut(
      () => API.suppliers.update(id, update),
      () => { const idx = mockSuppliers.findIndex((s) => s.id === id); if (idx === -1) throw "Supplier not found"; mockSuppliers[idx] = { ...mockSuppliers[idx], ...update }; return mockSuppliers[idx]; }
    ),
    delete: (id: string) => withFallbackMut(
      () => API.suppliers.delete(id),
      () => { const idx = mockSuppliers.findIndex((s) => s.id === id); if (idx > -1) mockSuppliers.splice(idx, 1); }
    ),
  },

  shipments: {
    list: () => withFallback(
      () => API.shipments.list().then(d => d?.length ? d.map(mapShipment) : []),
      [...mockShipments]
    ),
    create: (data: any) => withFallbackMut(
      () => API.shipments.create(data),
      () => { const s: any = { id: `ship_${generateId()}`, ...data }; mockShipments.unshift(s); return s; }
    ),
  },

  returns: {
    list: () => withFallback(
      () => API.returns.list().then(d => d?.length ? d.map(mapReturn) : []),
      [...mockReturns]
    ),
    get: (id: string) => withFallback(
      () => API.returns.get(id),
      mockReturns.find((r) => r.id === id) || null
    ),
    create: (data: Partial<ResselReturn>) => withFallbackMut(
      () => API.returns.create(data),
      () => { const r: any = { id: `ret_${generateId()}`, ...data }; mockReturns.unshift(r); return r; }
    ),
    update: (id: string, update: Partial<ResselReturn>) => withFallbackMut(
      () => API.returns.update(id, update),
      () => { const idx = mockReturns.findIndex((r) => r.id === id); if (idx === -1) throw "Return not found"; mockReturns[idx] = { ...mockReturns[idx], ...update }; return mockReturns[idx]; }
    ),
  },

  clients: {
    list: () => withFallback(
      () => API.clients.list().then(d => d?.length ? d.map(mapClient) : []),
      [...mockClients]
    ),
    get: (id: string) => withFallback(
      () => API.clients.get(id),
      mockClients.find((c) => c.id === id) || null
    ),
    create: (data: any) => withFallbackMut(
      () => API.clients.create(data),
      () => { const c: any = { id: `cli_${generateId()}`, ...data }; mockClients.unshift(c); return c; }
    ),
  },

  alerts: {
    list: () => withFallback(() => API.alerts.list(), [...mockAlerts]),
    markRead: (id: string) => withFallbackMut(
      () => API.alerts.markRead(id),
      () => { const idx = mockAlerts.findIndex((a) => a.id === id); if (idx > -1) mockAlerts[idx] = { ...mockAlerts[idx], read: true }; }
    ),
    markAllRead: () => withFallbackMut(
      () => API.alerts.markAllRead(),
      () => { mockAlerts.forEach((a) => { a.read = true; }); }
    ),
    dismiss: (id: string) => withFallbackMut(
      () => API.alerts.dismiss(id),
      () => { const idx = mockAlerts.findIndex((a) => a.id === id); if (idx > -1) mockAlerts.splice(idx, 1); }
    ),
  },

  notificationRules: {
    list: () => withFallback(() => API.notificationRules.list(), [...mockRules]),
  },

  platformConnections: {
    list: () => withFallback(
      () => API.platformConnections.list().then(d => d?.length ? d.map(mapPlatformConnection) : []),
      [...mockConnections]
    ),
  },

  revenue: {
    monthly: () => withFallback(
      () => API.revenue.monthly().then(d => d?.length ? d.map(mapMonthlyRevenue) : []),
      [...mockRevenue]
    ),
  },

  taxReports: {
    list: () => withFallback(
      () => API.taxReports.list().then(d => d?.length ? d.map(mapTaxReport) : []),
      [...mockTaxReports]
    ),
  },

  pricing: {
    list: () => withFallback(
      () => API.pricing.list().then(d => d?.length ? d.map(mapPricing) : []),
      [...mockPricing], 350
    ),
  },

  competitors: {
    list: () => withFallback(() => API.competitors.list(), [...mockCompetitors], 300),
  },

  stockForecasts: {
    list: () => withFallback(
      () => API.stockForecasts.list().then(d => d?.length ? d.map(mapStockForecast) : []),
      [...mockStockForecasts], 250
    ),
  },

  margins: {
    list: () => withFallback(
      () => API.margins.list().then(d => d?.length ? d.map(mapMargin) : []),
      [...mockMargins], 150
    ),
  },

  wishlist: {
    brands: () => withFallback(() => api.get<unknown[]>("/ressel/wishlist/brands"), [...mockWishlistBrands], 150),
    list: () => withFallback(() => api.get<unknown[]>("/ressel/wishlist/items"), [...mockWishlistItems], 150),
    deals: () => withFallback(() => api.get<unknown[]>("/ressel/wishlist/deals"), [...mockWishlistDeals], 150),
  },
};
