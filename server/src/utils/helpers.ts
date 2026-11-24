import { v4 as uuidv4 } from "uuid";

export function generateId(prefix = ""): string {
  return prefix ? `${prefix}_${uuidv4().slice(0, 8)}` : uuidv4();
}

export function generateReferralCode(name: string): string {
  const prefix = name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase();
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return prefix ? `${prefix}-${suffix}` : `BF-${suffix}`;
}

export function mapStore(s: Record<string, unknown>) {
  return {
    id: s.id, name: s.name, tagline: s.tagline, niche: s.niche,
    description: s.description, logo_concept: s.logo_concept,
    primary_color: s.primary_color, secondary_color: s.secondary_color,
    font_style: s.font_style, subdomain: s.subdomain,
    custom_domain: s.custom_domain, status: s.status, ai_generated: s.ai_generated,
    total_sales: s.total_sales, total_orders: s.total_orders, total_revenue: Number(s.total_revenue),
    cover_image_url: s.cover_image_url, pricing_strategy: s.pricing_strategy,
    target_audience: s.target_audience, currency: s.currency, country: s.country,
    deploy_status: s.deploy_status || "none",
    deploy_url: s.deploy_url || null,
    deployed_at: s.deployed_at || null,
  };
}

export function mapProduct(p: Record<string, unknown>) {
  return {
    id: p.id, store_id: p.store_id, name: p.name, description: p.description,
    price: Number(p.price), compare_at_price: p.compare_at_price ? Number(p.compare_at_price) : undefined,
    cost_price: p.cost_price ? Number(p.cost_price) : undefined,
    category: p.category, image_url: p.image_url, stock: p.stock, sku: p.sku, status: p.status,
    ai_generated: p.ai_generated, is_physical: p.is_physical,
    weight: p.weight ? Number(p.weight) : undefined, tags: p.tags || [],
  };
}

export function mapOrder(o: Record<string, unknown>) {
  const items = ((o.order_items as any[]) || (o.items as any[]) || []).map((i: any) => ({
    product_id: i.product_id, product_name: i.product_name,
    quantity: i.quantity, unit_price: Number(i.unit_price), total: Number(i.total),
  }));
  return {
    id: o.id, store_id: o.store_id,
    customer_name: o.customer_name, customer_email: o.customer_email, customer_address: o.customer_address,
    items, subtotal: Number(o.subtotal), shipping: Number(o.shipping), total: Number(o.total),
    status: o.status, payment_status: o.payment_status,
    stripe_payment_id: o.stripe_payment_id, notes: o.notes,
  };
}

export function mapPack(p: Record<string, unknown>) {
  return {
    id: p.id, name: p.name, description: p.description, niche: p.niche,
    price: Number(p.price), is_lifetime: p.is_lifetime, image_url: p.image_url,
    badge: p.badge, features: p.features || [], products_included: p.products_included,
    status: p.status, pack_data: p.pack_data || { niche_strategy: "", target_audience: "", pricing_strategy: "", products: [] },
    suppliers: p.suppliers || [], resources: p.resources || [],
  };
}
