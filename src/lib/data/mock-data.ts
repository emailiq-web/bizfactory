
import type {
  User, Store, Product, Order, ProductPack, LicenseKey, UserPurchase,
  CalendarEvent, CallBooking, Coupon, Referral, Review, WebhookLog, Ticket,
  TeamMember, TeamInvite, ActivityLog, Favorite,
} from "../types";

export const currentUser: User | null = null;

export const mockUsers: User[] = [
  {
    id: "user_1", email: "admin@example.com", name: "Admin", password: "admin123", license_active: true, license_key: "ADMIN-KEY-99999",
    role: "admin", referral_code: "ADMIN-TEST", referral_credits: 9999,
    subscription: {
      plan: "admin", status: "active",
      current_period_start: "2026-01-01", current_period_end: "2026-12-31",
      ai_credits_used: 0, ai_credits_limit: 999999, stores_count: 99, stores_limit: 999999,
    },
  },
  {
    id: "user_2", email: "user@demo.com", name: "Demo User", password: "demo123", license_active: true,
    license_key: "DEMO-12345-ABCDE-FGHIJ",
    role: "user", referral_code: "DEMO-USER", referral_credits: 50,
    subscription: {
      plan: "pro", status: "active",
      current_period_start: "2026-01-01", current_period_end: "2026-12-31",
      ai_credits_used: 5, ai_credits_limit: 500, stores_count: 2, stores_limit: 10,
    },
  },
];

export const mockStores: Store[] = [
  { id: "store_1", name: "Urban Threads", tagline: "Streetwear redefined", niche: "Fashion & Apparel", description: "Modern streetwear for the bold generation", logo_concept: "Abstract letter U with thread wave", primary_color: "#6366f1", secondary_color: "#8b5cf6", font_style: "Space Grotesk", subdomain: "urban-threads", status: "active", ai_generated: true, total_sales: 342, total_orders: 128, total_revenue: 28900, pricing_strategy: "Premium mid-range", target_audience: "Gen Z & Millennials 18-35" },
  { id: "store_2", name: "TechPulse", tagline: "Tomorrow's gadgets today", niche: "Consumer Electronics", description: "Cutting-edge tech accessories and gadgets", logo_concept: "Pulsing circuit wave", primary_color: "#06b6d4", secondary_color: "#6366f1", font_style: "Inter", subdomain: "techpulse", status: "active", ai_generated: true, total_sales: 567, total_orders: 203, total_revenue: 45200, pricing_strategy: "Competitive pricing", target_audience: "Tech enthusiasts 20-45" },
  { id: "store_3", name: "GlowUp Studio", tagline: "Radiate confidence", niche: "Health & Beauty", description: "Premium beauty and wellness products", logo_concept: "Radiant sun with lotus", primary_color: "#ec4899", secondary_color: "#f43f5e", font_style: "Space Grotesk", subdomain: "glowup", status: "active", ai_generated: true, total_sales: 189, total_orders: 67, total_revenue: 12300, pricing_strategy: "Premium pricing", target_audience: "Beauty-conscious 20-40" },
  { id: "store_4", name: "GreenLeaf Home", tagline: "Nature meets design", niche: "Home Decor", description: "Eco-friendly home decor and lifestyle", logo_concept: "Leaf intertwined with geometric shapes", primary_color: "#10b981", secondary_color: "#059669", font_style: "Inter", subdomain: "greenleaf", status: "paused", ai_generated: true, total_sales: 95, total_orders: 34, total_revenue: 8900, pricing_strategy: "Affordable luxury", target_audience: "Eco-conscious homeowners 25-50" },
];

export const mockProducts: Product[] = [
  { id: "prod_1", store_id: "store_1", name: "Urban Hoodie", description: "Premium cotton hoodie with signature print.", price: 79.99, compare_at_price: 99.99, category: "Apparel", image_url: "", stock: 50, sku: "UH-001", status: "active", ai_generated: true, is_physical: true, weight: 0.5, tags: ["hoodie", "streetwear", "cotton"] },
  { id: "prod_2", store_id: "store_1", name: "Slim Cargo Pants", description: "Modern cargo with tapered fit and 6 pockets", price: 64.99, category: "Apparel", image_url: "", stock: 35, sku: "SCP-002", status: "active", ai_generated: true, is_physical: true, weight: 0.4, tags: ["pants", "cargo", "streetwear"] },
  { id: "prod_3", store_id: "store_2", name: "Wireless Charger Pro", description: "15W fast wireless charging pad", price: 29.99, compare_at_price: 39.99, category: "Accessories", image_url: "", stock: 100, sku: "WCP-001", status: "active", ai_generated: true, is_physical: true, weight: 0.2, tags: ["charger", "wireless", "tech"] },
  { id: "prod_4", store_id: "store_2", name: "USB-C Hub 7-in-1", description: "Universal USB-C hub with 4K HDMI", price: 49.99, category: "Accessories", image_url: "", stock: 75, sku: "UCH-002", status: "active", ai_generated: true, is_physical: true, weight: 0.15, tags: ["usb-c", "hub", "tech"] },
  { id: "prod_5", store_id: "store_3", name: "Sérum Vitamine C", description: "Anti-oxydant vitamin C serum", price: 44.99, compare_at_price: 54.99, category: "Skincare", image_url: "", stock: 0, sku: "VC-001", status: "active", ai_generated: true, is_physical: true, weight: 0.1, tags: ["serum", "vitamin-c", "skincare"] },
  { id: "prod_6", store_id: "store_3", name: "Créme Hydratante", description: "Rich moisturizer with shea butter and aloe vera", price: 34.99, category: "Skincare", image_url: "", stock: 60, sku: "CH-002", status: "active", ai_generated: true, is_physical: true, weight: 0.15, tags: ["moisturizer", "skincare"] },
  { id: "prod_7", store_id: "store_4", name: "Vase Céramique", description: "Handcrafted ceramic vase", price: 54.99, category: "Decor", image_url: "", stock: 15, sku: "VC-001", status: "draft", ai_generated: true, is_physical: true, weight: 1.2, tags: ["ceramic", "vase", "decor"] },
];

export const mockOrders: Order[] = [
  { id: "ord_1", store_id: "store_1", customer_name: "John Doe", customer_email: "john@example.com", customer_address: "123 Main St, New York, NY 10001", items: [{ product_id: "prod_1", product_name: "Urban Hoodie", quantity: 2, unit_price: 79.99, total: 159.98 }], subtotal: 159.98, shipping: 10, total: 169.98, status: "delivered", payment_status: "paid" },
  { id: "ord_2", store_id: "store_2", customer_name: "Jane Smith", customer_email: "jane@example.com", customer_address: "456 Oak Ave, Los Angeles, CA 90001", items: [{ product_id: "prod_3", product_name: "Wireless Charger Pro", quantity: 1, unit_price: 29.99, total: 29.99 }], subtotal: 29.99, shipping: 5, total: 34.99, status: "confirmed", payment_status: "paid" },
  { id: "ord_3", store_id: "store_1", customer_name: "Alice Johnson", customer_email: "alice@email.com", customer_address: "789 Pine Rd, Chicago, IL 60601", items: [{ product_id: "prod_2", product_name: "Slim Cargo Pants", quantity: 1, unit_price: 64.99, total: 64.99 }], subtotal: 64.99, shipping: 5, total: 69.99, status: "shipped", payment_status: "paid" },
  { id: "ord_4", store_id: "store_3", customer_name: "Bob Williams", customer_email: "bob@email.com", customer_address: "321 Elm St, Miami, FL 33101", items: [{ product_id: "prod_4", product_name: "Urban Hoodie", quantity: 1, unit_price: 79.99, total: 79.99 }], subtotal: 79.99, shipping: 5, total: 84.99, status: "pending", payment_status: "pending" },
  { id: "ord_5", store_id: "store_2", customer_name: "Diana Prince", customer_email: "diana@email.com", customer_address: "654 Maple Dr, Seattle, WA 98101", items: [{ product_id: "prod_3", product_name: "Wireless Charger Pro", quantity: 3, unit_price: 29.99, total: 89.97 }], subtotal: 89.97, shipping: 10, total: 99.97, status: "pending", payment_status: "pending" },
  { id: "ord_6", store_id: "store_3", customer_name: "Charlie Brown", customer_email: "charlie@email.com", customer_address: "987 Cedar Ln, Austin, TX 73301", items: [{ product_id: "prod_5", product_name: "Serum Vitamine C", quantity: 2, unit_price: 44.99, total: 89.98 }], subtotal: 89.98, shipping: 5, total: 94.98, status: "delivered", payment_status: "paid" },
];

export const mockPacks: ProductPack[] = [
  {
    id: "pack_fashion", name: "Fashion Empire Pro", description: "Complete fashion collection with 28 premium products", niche: "Fashion", price: 99, is_lifetime: true, badge: "Best Seller",
    features: ["28 produits sélectionnés", "Brand strategy guide", "Social media kit", "Descriptions produits", "Titres SEO optimisés"],
    products_included: 28, status: "active",
    pack_data: { niche_strategy: "Streetwear meets luxury", target_audience: "Fashion-forward 18-35", pricing_strategy: "Premium mid-range", products: [] },
    suppliers: [{ name: "TextilPro France", website: "https://textilpro.fr", contact_email: "contact@textilpro.fr", description: "Fournisseur textile premium — tissus, étiquettes, packaging" }, { name: "PrintLab EU", website: "https://printlab.eu", contact_email: "sales@printlab.eu", description: "Impression sérigraphie et broderie — lot min. 50 pièces" }, { name: "ShipFast Logistics", website: "https://shipfast.io", contact_email: "hello@shipfast.io", description: "Logistique et fulfillment France/Europe" }],
    resources: [{ name: "Guide stratégique marque", url: "#", type: "pdf", description: "Brand strategy guide complet (FR)" }, { name: "Kit réseaux sociaux", url: "#", type: "template", description: "30 templates Instagram/TikTok" }, { name: "Fiches produits", url: "#", type: "spreadsheet", description: "28 fiches produits avec mots-clés SEO" }],
  },
  {
    id: "pack_tech", name: "Tech Titans Bundle", description: "35 cutting-edge tech products ready to sell", niche: "Tech", price: 149, is_lifetime: true, badge: "Premium",
    features: ["35 produits sélectionnés", "Tech spec sheets", "Tableaux comparatifs", "Scripts unboxing", "Modèles garantie"],
    products_included: 35, status: "active",
    pack_data: { niche_strategy: "Early adopter focus", target_audience: "Tech enthusiasts 20-45", pricing_strategy: "Competitive pricing", products: [] },
    suppliers: [{ name: "Shenzhen Gadgets Co.", website: "https://szgadgets.cn", contact_email: "info@szgadgets.cn", description: "Fournisseur électronique grand public — MOQ 10 unités" }, { name: "EuroTech Supply", website: "https://eurotech.supply", description: "Distribution Europe : accessoires, câbles, chargeurs" }, { name: "LogiShip Express", website: "https://logiship.com", contact_email: "support@logiship.com", description: "Expédition rapide depuis entrepôt Pologne" }],
    resources: [{ name: "Spécifications techniques", url: "#", type: "spreadsheet", description: "35 fiches specs détaillées" }, { name: "Scripts vente & unboxing", url: "#", type: "doc", description: "Scripts vidéo pour TikTok/YouTube" }, { name: "Modèles garantie & SAV", url: "#", type: "template", description: "Documents garantie et procédures SAV" }],
  },
  {
    id: "pack_wellness", name: "Wellness & Self-Care", description: "24 wellness products for the self-care boom", niche: "Wellness", price: 89, is_lifetime: true, badge: "Popular",
    features: ["24 produits sélectionnés", "Wellness guide", "Cartes affirmations", "Listes ingrédients", "Instructions soin"],
    products_included: 24, status: "active",
    pack_data: { niche_strategy: "Holistic wellness", target_audience: "Health-conscious 25-50", pricing_strategy: "Value pricing", products: [] },
    suppliers: [{ name: "Natura Ingredients", website: "https://natura-ingredients.com", contact_email: "orders@natura-ingredients.com", description: "Fournisseur ingrédients naturels et huiles essentielles" }, { name: "EcoPack Solutions", website: "https://ecopack-solutions.eu", description: "Emballages éco-responsables et flacons verre" }, { name: "LabelPrint Pro", website: "https://labelprint.pro", contact_email: "info@labelprint.pro", description: "Impression étiquettes personnalisées et packaging" }],
    resources: [{ name: "Guide bien-être complet", url: "#", type: "pdf", description: "Guide produit et arguments de vente" }, { name: "Cartes affirmations", url: "#", type: "image", description: "24 cartes numériques prêtes à imprimer" }, { name: "Fiches ingrédients & allégations", url: "#", type: "spreadsheet", description: "Conformité réglementaire et allégations" }],
  },
  {
    id: "pack_home", name: "Home Decor Collection", description: "26 home decor products for the modern home", niche: "Home", price: 79, is_lifetime: true, badge: "Budget-friendly",
    features: ["26 produits sélectionnés", "Conseils décoration", "Guide mise en scène", "Instructions entretien", "Guide emballage cadeau"],
    products_included: 26, status: "active",
    pack_data: { niche_strategy: "Modern minimalism", target_audience: "Homeowners 25-55", pricing_strategy: "Affordable luxury", products: [] },
    suppliers: [{ name: "Maison du Blanc", website: "https://maisonblanc.fr", description: "Fournisseur linge de maison et décoration textile" }, { name: "CeramicArt Studio", website: "https://ceramicart-studio.com", contact_email: "hello@ceramicart-studio.com", description: "Céramique artisanale — fabrication France/Portugal" }, { name: "HomeDecor Wholesale", website: "https://homedecor-wholesale.com", description: "Grossiste décoration intérieure et accessoires" }],
    resources: [{ name: "Guide décoration intérieure", url: "#", type: "pdf", description: "Conseils déco et tendances 2026" }, { name: "Guide mise en scène photo", url: "#", type: "pdf", description: "Photographie produit et styling" }, { name: "Instructions entretien", url: "#", type: "doc", description: "Fiches entretien personnalisables" }],
  },
];

const today = new Date();
const todayStr = today.toISOString().slice(0, 10);
const tomorrowStr = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);

export const mockCalendarEvents: CalendarEvent[] = [
  { id: "cal_1", user_id: "user_1", title: "Sprint review", description: "Revue de sprint hebdomadaire", date: todayStr, start_time: "09:00", end_time: "10:00", color: "#6366f1", type: "event", created_at: todayStr },
  { id: "cal_2", user_id: "user_1", title: "Point client Urban Threads", description: "Call avec le client pour le nouveau catalogue", date: todayStr, start_time: "14:00", end_time: "14:30", color: "#10b981", type: "call", call_id: "call_1", created_at: todayStr },
  { id: "cal_3", user_id: "user_1", title: "Déjeuner équipe", date: todayStr, start_time: "12:00", end_time: "13:00", color: "#f59e0b", type: "event", created_at: todayStr },
  { id: "cal_4", user_id: "user_1", title: "Brainstorming features", description: "Session créative pour les nouvelles features", date: tomorrowStr, start_time: "10:00", end_time: "11:30", color: "#6366f1", type: "event", created_at: todayStr },
  { id: "cal_5", user_id: "user_1", title: "Support call - Marie Dupont", description: "Problème de paiement", date: tomorrowStr, start_time: "15:00", end_time: "15:45", color: "#10b981", type: "call", call_id: "call_2", created_at: todayStr },
];

export const mockCallBookings: CallBooking[] = [
  { id: "call_1", user_id: "user_1", with_name: "Jean Dupont", with_email: "jean@urban-threads.com", with_role: "client", title: "Point client Urban Threads", description: "Nouveau catalogue printemps/été", date: todayStr, start_time: "14:00", end_time: "14:30", meeting_link: "https://meet.jit.si/bizfactory-urban-threads-2026", status: "scheduled", created_at: todayStr },
  { id: "call_2", user_id: "user_1", with_name: "Marie Dupont", with_role: "support", title: "Support client - Problème paiement", description: "Ticket #tkt_1 - Carte refusée", date: tomorrowStr, start_time: "15:00", end_time: "15:45", meeting_link: "https://meet.jit.si/bizfactory-support-marie", status: "scheduled", created_at: todayStr },
  { id: "call_3", user_id: "user_1", with_name: "Sophie Martin", with_email: "sophie@example.com", with_role: "team", title: "Point hebdo équipe produit", description: "Revue des sprints et objectifs", date: new Date(today.getTime() + 2 * 86400000).toISOString().slice(0, 10), start_time: "11:00", end_time: "12:00", meeting_link: "https://meet.jit.si/bizfactory-team-produit", status: "scheduled", created_at: todayStr },
];

export const mockLicenseKeys: LicenseKey[] = [
  { id: "lic_demo", key: "DEMO-12345-ABCDE-FGHIJ", plan: "pro", plan_label: "Pro", price_paid: 79, is_lifetime: false, status: "pending", email_sent: false },
];

export const mockPurchases: UserPurchase[] = [];

export const mockCoupons: Coupon[] = [
  { id: "coup_1", code: "BIENVENUE10", type: "percentage", value: 10, min_amount: 0, max_uses: 100, used_count: 5, expires_at: "2027-12-31", active: true, plan_ids: ["starter", "pro", "enterprise"] },
  { id: "coup_2", code: "STARTER20", type: "fixed", value: 20, min_amount: 50, max_uses: 50, used_count: 2, expires_at: "2026-12-31", active: true, plan_ids: ["starter"] },
  { id: "coup_3", code: "PRO50", type: "fixed", value: 50, min_amount: 100, max_uses: 20, used_count: 0, expires_at: "2026-12-31", active: true, plan_ids: ["pro"] },
];

export const mockReviews: Review[] = [
  { id: "rev_1", store_id: "store_1", product_id: "prod_1", product_name: "Urban Hoodie", customer_name: "John Doe", customer_email: "john@example.com", rating: 5, comment: "Super qualité, tissu très agréable !", status: "approved", created_at: "2026-05-01T10:00:00Z" },
  { id: "rev_2", store_id: "store_1", product_id: "prod_2", product_name: "Slim Cargo Pants", customer_name: "Alice J.", customer_email: "alice@email.com", rating: 4, comment: "Bonne coupe, mais tailles un peu grand", status: "approved", created_at: "2026-05-03T14:30:00Z" },
  { id: "rev_3", store_id: "store_2", product_id: "prod_3", product_name: "Wireless Charger Pro", customer_name: "Jane Smith", customer_email: "jane@example.com", rating: 5, comment: "Charge ultra rapide, je recommande !", status: "approved", created_at: "2026-05-05T09:15:00Z" },
  { id: "rev_4", store_id: "store_2", product_id: "prod_4", product_name: "USB-C Hub 7-in-1", customer_name: "Diana P.", customer_email: "diana@email.com", rating: 2, comment: "HDMI ne fonctionne pas bien avec mon Mac", status: "pending", created_at: "2026-05-08T16:45:00Z" },
  { id: "rev_5", store_id: "store_3", product_id: "prod_5", product_name: "Sérum Vitamine C", customer_name: "Bob W.", customer_email: "bob@email.com", rating: 1, comment: "Produit arrivé périmé, déçu", status: "pending", created_at: "2026-05-10T08:00:00Z" },
];

export const mockWebhookLogs: WebhookLog[] = [
  { id: "wh_1", provider: "Stripe", event: "payment_intent.succeeded", payload: '{"id":"pi_123","amount":2999}', status: "processed", created_at: "2026-05-12T10:00:00Z" },
  { id: "wh_2", provider: "Stripe", event: "customer.subscription.updated", payload: '{"id":"sub_456","status":"active"}', status: "processed", created_at: "2026-05-12T10:01:00Z" },
  { id: "wh_3", provider: "Resend", event: "email.delivered", payload: '{"to":"admin@example.com","subject":"Code de vérification"}', status: "processed", created_at: "2026-05-12T09:30:00Z" },
  { id: "wh_4", provider: "Stripe", event: "charge.failed", payload: '{"id":"ch_789","failure_code":"card_declined"}', status: "failed", created_at: "2026-05-11T15:20:00Z" },
  { id: "wh_5", provider: "GitHub", event: "push", payload: '{"ref":"refs/heads/main","commits":["abc123"]}', status: "received", created_at: "2026-05-10T12:00:00Z" },
];

export const mockTickets: Ticket[] = [
  { id: "tkt_1", subject: "Impossible de payer par carte", message: "Bonjour, ma carte Visa est refusée à chaque tentative. Pouvez-vous m'aider ?", customer_name: "Marie Dupont", customer_email: "marie@example.com", status: "open", priority: "high", created_at: "2026-05-12T08:00:00Z", updated_at: "2026-05-12T08:00:00Z", replies: [] },
  { id: "tkt_2", subject: "Question sur mon abonnement Pro", message: "J'aimerais savoir si je peux passer de mensuel à annuel sans perdre mes données.", customer_name: "Pierre Martin", customer_email: "pierre@email.com", status: "in_progress", priority: "medium", created_at: "2026-05-11T14:00:00Z", updated_at: "2026-05-11T16:30:00Z", replies: [{ id: "reply_1", author: "admin", message: "Bonjour Pierre, oui tout à fait ! Vos données seront conservées. Je me charge du changement.", created_at: "2026-05-11T16:30:00Z" }] },
  { id: "tkt_3", subject: "Suggestions pour l'IA", message: "Serait-il possible d'ajouter la génération de descriptions pour plusieurs produits à la fois ?", customer_name: "Sophie Lambert", customer_email: "sophie@test.com", status: "closed", priority: "low", created_at: "2026-05-09T10:00:00Z", updated_at: "2026-05-10T09:00:00Z", replies: [{ id: "reply_2", author: "admin", message: "Bonne idée ! C'est prévu pour la prochaine mise à jour.", created_at: "2026-05-10T09:00:00Z" }, { id: "reply_3", author: "customer", message: "Super, merci ! Hâte de tester ça.", created_at: "2026-05-10T09:30:00Z" }] },
];

export const mockReferrals: Referral[] = [
  { id: "ref_1", referrer_id: "user_1", referred_email: "jane@example.com", referred_name: "Jane Doe", status: "converted", reward_credited: true, created_at: "2026-03-15T10:00:00Z", converted_at: "2026-03-20T14:00:00Z", reward_amount: 10 },
  { id: "ref_2", referrer_id: "user_1", referred_email: "bob@example.com", status: "pending", reward_credited: false, created_at: "2026-04-01T08:00:00Z", reward_amount: 10 },
];

function createPersister<T extends { id: string }>(key: string, target: T[]) {
  return {
    save: () => localStorage.setItem(key, JSON.stringify(target)),
    load: () => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const saved = JSON.parse(raw) as T[];
          saved.forEach((s) => { if (!target.find((e) => e.id === s.id)) target.push(s); });
        }
      } catch (e) { console.warn(`[persist] Error loading ${key}:`, e); }
    },
  };
}

const calendarPersister = createPersister("bf_calendar_events", mockCalendarEvents);
const callsPersister = createPersister("bf_call_bookings", mockCallBookings);
const ticketsPersister = createPersister("bf_tickets", mockTickets);
export const saveMockCalendarEvents = calendarPersister.save;
export const saveMockCallBookings = callsPersister.save;
export const saveMockTickets = ticketsPersister.save;

export const mockTeamMembers: TeamMember[] = [
  { id: "tm_1", email: "admin@example.com", name: "Admin", role: "admin", joined_at: "2026-01-01" },
  { id: "tm_2", email: "member@example.com", name: "Sarah", role: "member", joined_at: "2026-03-15" },
];

export const mockTeamInvites: TeamInvite[] = [];

const teamPersister = createPersister("bf_team_members", mockTeamMembers);
const teamInvitesPersister = createPersister("bf_team_invites", mockTeamInvites);
const couponsPersister = createPersister("bf_coupons", mockCoupons);
const referralsPersister = createPersister("bf_referrals", mockReferrals);
const usersPersister = createPersister("bf_users", mockUsers);
const licenseKeysPersister = createPersister("bf_license_keys", mockLicenseKeys);
export const saveMockTeamMembers = teamPersister.save;
export const saveMockTeamInvites = teamInvitesPersister.save;
export const saveMockCoupons = couponsPersister.save;
export const loadMockCoupons = couponsPersister.load;
export const saveMockReferrals = referralsPersister.save;
export const loadMockReferrals = referralsPersister.load;
export const saveMockUsers = usersPersister.save;
export const saveMockLicenseKeys = licenseKeysPersister.save;

export const mockFavorites: Favorite[] = [];

const _calendarEvents: CalendarEvent[] = [
  { id: "cal_1", user_id: "user_1", title: "Sprint review", description: "Revue de sprint hebdomadaire", date: todayStr, start_time: "09:00", end_time: "10:00", color: "#6366f1", type: "event", created_at: todayStr },
  { id: "cal_2", user_id: "user_1", title: "Point client Urban Threads", description: "Call avec le client pour le nouveau catalogue", date: todayStr, start_time: "14:00", end_time: "14:30", color: "#10b981", type: "call", call_id: "call_1", created_at: todayStr },
  { id: "cal_3", user_id: "user_1", title: "Déjeuner équipe", date: todayStr, start_time: "12:00", end_time: "13:00", color: "#f59e0b", type: "event", created_at: todayStr },
  { id: "cal_4", user_id: "user_1", title: "Brainstorming features", description: "Session créative pour les nouvelles features", date: tomorrowStr, start_time: "10:00", end_time: "11:30", color: "#6366f1", type: "event", created_at: todayStr },
  { id: "cal_5", user_id: "user_1", title: "Support call - Marie Dupont", description: "Problème de paiement", date: tomorrowStr, start_time: "15:00", end_time: "15:45", color: "#10b981", type: "call", call_id: "call_2", created_at: todayStr },
];
const _callBookings: CallBooking[] = [
  { id: "call_1", user_id: "user_1", with_name: "Jean Dupont", with_email: "jean@urban-threads.com", with_role: "client", title: "Point client Urban Threads", description: "Nouveau catalogue printemps/été", date: todayStr, start_time: "14:00", end_time: "14:30", meeting_link: "https://meet.jit.si/bizfactory-urban-threads-2026", status: "scheduled", created_at: todayStr },
  { id: "call_2", user_id: "user_1", with_name: "Marie Dupont", with_role: "support", title: "Support client - Problème paiement", description: "Ticket #tkt_1 - Carte refusée", date: tomorrowStr, start_time: "15:00", end_time: "15:45", meeting_link: "https://meet.jit.si/bizfactory-support-marie", status: "scheduled", created_at: todayStr },
  { id: "call_3", user_id: "user_1", with_name: "Sophie Martin", with_email: "sophie@example.com", with_role: "team", title: "Point hebdo équipe produit", description: "Revue des sprints et objectifs", date: new Date(today.getTime() + 2 * 86400000).toISOString().slice(0, 10), start_time: "11:00", end_time: "12:00", meeting_link: "https://meet.jit.si/bizfactory-team-produit", status: "scheduled", created_at: todayStr },
];
export const mockEvents = _calendarEvents;
export const mockCalls = _callBookings;

export const mockActivityLogs: ActivityLog[] = [
  { id: "log_1", action: "Connexion", details: "Admin connecté", user_email: "admin@example.com", user_name: "Admin", created_at: new Date().toISOString() },
  { id: "log_2", action: "Mise à jour", details: "Paramètres du site modifiés", user_email: "admin@example.com", user_name: "Admin", created_at: new Date(Date.now() - 3600000).toISOString() },
  { id: "log_3", action: "Création", details: "Nouveau pack créé : Fashion Empire", user_email: "admin@example.com", user_name: "Admin", created_at: new Date(Date.now() - 7200000).toISOString() },
];

calendarPersister.load();
callsPersister.load();
ticketsPersister.load();
teamPersister.load();
teamInvitesPersister.load();
couponsPersister.load();
referralsPersister.load();
usersPersister.load();
licenseKeysPersister.load();
