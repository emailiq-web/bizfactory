export interface ResselStat {
  icon: string;
  label: string;
  value: string;
  change: string;
  positive: boolean;
  color: string;
}

export interface ResselOrder {
  id: string;
  product: string;
  customer: string;
  email: string;
  amount: number;
  profit: number;
  status: string;
  platform: string;
  date: string;
}

export interface ResselRecentOrder {
  id: string;
  product: string;
  customer: string;
  amount: number;
  status: string;
  date: string;
}

export interface ResselBestProduct {
  name: string;
  sales: number;
  revenue: number;
  trend: string;
}

export interface ResselMonthlyRevenue {
  month: string;
  revenue: number;
  profit: number;
  orders: number;
}

export interface ResselPlatformRevenue {
  name: string;
  revenue: number;
  profit: number;
  change: string;
}

export interface ResselProductFinderResult {
  id: string;
  name: string;
  image: string;
  costPrice: number;
  sellPrice: number;
  trend: number;
  platform: string;
  rating: number;
  margin: number;
}

export interface ResselEstimatorResult {
  estimatedPrice: number;
  profitMargin: number;
  confidence: number;
  marketDemand: string;
  competition: string;
  tips: string[];
}

export const resselStats: ResselStat[] = [
  { icon: "DollarSign", label: "Revenu total", value: "$12,430", change: "+23%", positive: true, color: "from-emerald-400 to-teal-500" },
  { icon: "TrendingUp", label: "Profit net", value: "$4,210", change: "+18%", positive: true, color: "from-blue-400 to-indigo-500" },
  { icon: "ShoppingCart", label: "Commandes", value: "342", change: "+12%", positive: true, color: "from-violet-400 to-purple-500" },
  { icon: "Package", label: "Produits actifs", value: "28", change: "-3%", positive: false, color: "from-amber-400 to-orange-500" },
];

export const resselRecentOrders: ResselRecentOrder[] = [
  { id: "#ORD-0042", product: "Smartwatch Pro", customer: "Thomas M.", amount: 89.99, status: "livré", date: "Il y a 2h" },
  { id: "#ORD-0041", product: "Casque Bluetooth", customer: "Sarah K.", amount: 49.99, status: "livré", date: "Il y a 4h" },
  { id: "#ORD-0040", product: "Lampe LED", customer: "Alex R.", amount: 34.99, status: "expédié", date: "Il y a 6h" },
  { id: "#ORD-0039", product: "Tapis yoga", customer: "Julie L.", amount: 29.99, status: "en attente", date: "Il y a 1j" },
  { id: "#ORD-0038", product: "Chargeur solaire", customer: "Marc D.", amount: 44.99, status: "livré", date: "Il y a 1j" },
];

export const resselBestProducts: ResselBestProduct[] = [
  { name: "Smartwatch Pro", sales: 47, revenue: 4217.53, trend: "+32%" },
  { name: "Casque Bluetooth", sales: 38, revenue: 1901.62, trend: "+18%" },
  { name: "Lampe LED", sales: 29, revenue: 1014.71, trend: "+24%" },
  { name: "Chargeur solaire", sales: 22, revenue: 989.78, trend: "+11%" },
];

export const resselOrders: ResselOrder[] = [
  { id: "ORD-0042", product: "Smartwatch Pro", customer: "Thomas M.", email: "thomas@email.com", amount: 89.99, profit: 32.50, status: "livré", platform: "eBay", date: "2026-05-14" },
  { id: "ORD-0041", product: "Casque Bluetooth", customer: "Sarah K.", email: "sarah@email.com", amount: 49.99, profit: 18.20, status: "livré", platform: "Vinted", date: "2026-05-14" },
  { id: "ORD-0040", product: "Lampe LED", customer: "Alex R.", email: "alex@email.com", amount: 34.99, profit: 12.75, status: "expédié", platform: "Amazon", date: "2026-05-13" },
  { id: "ORD-0039", product: "Tapis yoga", customer: "Julie L.", email: "julie@email.com", amount: 29.99, profit: 10.50, status: "en attente", platform: "Leboncoin", date: "2026-05-13" },
  { id: "ORD-0038", product: "Chargeur solaire", customer: "Marc D.", email: "marc@email.com", amount: 44.99, profit: 16.30, status: "livré", platform: "Amazon", date: "2026-05-12" },
  { id: "ORD-0037", product: "Enceinte portable", customer: "Léa P.", email: "lea@email.com", amount: 59.99, profit: 21.40, status: "livré", platform: "eBay", date: "2026-05-12" },
  { id: "ORD-0036", product: "Sac à dos urbain", customer: "Hugo B.", email: "hugo@email.com", amount: 39.99, profit: 14.80, status: "remboursé", platform: "Vinted", date: "2026-05-11" },
  { id: "ORD-0035", product: "Montre fitness", customer: "Emma S.", email: "emma@email.com", amount: 79.99, profit: 29.00, status: "livré", platform: "Amazon", date: "2026-05-11" },
  { id: "ORD-0034", product: "Écouteurs sans fil", customer: "Lucas P.", email: "lucas@email.com", amount: 69.99, profit: 25.30, status: "livré", platform: "Amazon", date: "2026-05-10" },
  { id: "ORD-0033", product: "Organisateur bureau", customer: "Camille D.", email: "camille@email.com", amount: 24.99, profit: 9.20, status: "expédié", platform: "Leboncoin", date: "2026-05-10" },
  { id: "ORD-0032", product: "Lampe de chevet", customer: "Nicolas R.", email: "nicolas@email.com", amount: 44.99, profit: 16.50, status: "livré", platform: "Vinted", date: "2026-05-09" },
  { id: "ORD-0031", product: "Cousin voyage", customer: "Sophie M.", email: "sophie@email.com", amount: 19.99, profit: 7.80, status: "remboursé", platform: "eBay", date: "2026-05-09" },
];

export const resselMonthlyRevenue: ResselMonthlyRevenue[] = [
  { month: "Jan", revenue: 2840, profit: 980, orders: 45 },
  { month: "Fév", revenue: 3210, profit: 1120, orders: 52 },
  { month: "Mar", revenue: 2980, profit: 1040, orders: 48 },
  { month: "Avr", revenue: 3650, profit: 1280, orders: 58 },
  { month: "Mai", revenue: 4120, profit: 1450, orders: 65 },
];

export const resselPlatforms: ResselPlatformRevenue[] = [
  { name: "Amazon", revenue: 5420, profit: 1940, change: "+18%" },
  { name: "eBay", revenue: 3210, profit: 1150, change: "+12%" },
  { name: "Vinted", revenue: 2180, profit: 780, change: "+24%" },
  { name: "Leboncoin", revenue: 1620, profit: 580, change: "-5%" },
];

export const resselProductFinderResults: ResselProductFinderResult[] = [
  { id: "1", name: "Smartwatch fitness", image: "📱", costPrice: 25.50, sellPrice: 79.99, trend: 92, platform: "Amazon", rating: 4.8, margin: 68 },
  { id: "2", name: "Casque ANC蓝牙", image: "🎧", costPrice: 18, sellPrice: 49.99, trend: 88, platform: "eBay", rating: 4.6, margin: 64 },
  { id: "3", name: "Lampe LED ambiance", image: "💡", costPrice: 8.50, sellPrice: 34.99, trend: 75, platform: "Amazon", rating: 4.7, margin: 76 },
  { id: "4", name: "Tapis yoga pliable", image: "🧘", costPrice: 7, sellPrice: 29.99, trend: 81, platform: "Vinted", rating: 4.5, margin: 77 },
  { id: "5", name: "Chargeur solaire 20W", image: "🔋", costPrice: 12, sellPrice: 44.99, trend: 69, platform: "Amazon", rating: 4.4, margin: 73 },
  { id: "6", name: "Enceinte waterproof", image: "🔊", costPrice: 15, sellPrice: 59.99, trend: 94, platform: "eBay", rating: 4.9, margin: 75 },
];

export const resselEstimatorResult: ResselEstimatorResult = {
  estimatedPrice: 49.99,
  profitMargin: 72,
  confidence: 88,
  marketDemand: "Élevée",
  competition: "Modérée",
  tips: [
    "Prix conseillé : entre $39.99 et $59.99 selon la qualité perçue",
    "Marge brute estimée à 72% — excellent potentiel de revente",
    "Visez Amazon et eBay pour maximiser votre reach",
  ],
};

export interface ResselProduct {
  id: string;
  name: string;
  image: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  platform: string;
  category: string;
  status: "actif" | "rupture" | "archivé";
  margin: number;
  addedDate: string;
  description?: string;
  images?: string[];
  reviews?: { author: string; rating: number; comment: string; date: string }[];
  aliexpressUrl?: string;
  supplier?: string;
  weight?: string;
  tags?: string[];
}

export const resselProducts: ResselProduct[] = [
  { id: "PRD-001", name: "Smartwatch Pro", image: "⌚", costPrice: 25, sellPrice: 89.99, stock: 12, platform: "Amazon", category: "Tech", status: "actif", margin: 72, addedDate: "2026-03-15", description: "Smartwatch professionnelle avec écran AMOLED, GPS intégré, capteur cardiaque et 50mm de boîtier. Autonomie 14 jours. Étanche 5ATM.", tags: ["montre", "connectée", "sport"], weight: "0.25 kg", supplier: "TechSupply Pro" },
  { id: "PRD-002", name: "Casque Bluetooth ANC", image: "🎧", costPrice: 18, sellPrice: 49.99, stock: 25, platform: "eBay", category: "Tech", status: "actif", margin: 64, addedDate: "2026-03-20", description: "Casque sans fil à réduction de bruit active. Bluetooth 5.3, 40h d'autonomie, pliable, léger. Idéal pour le télétravail et les voyages.", tags: ["casque", "bluetooth", "audio"], weight: "0.3 kg", supplier: "AudioMax GmbH" },
  { id: "PRD-003", name: "Lampe LED Ambiance", image: "💡", costPrice: 8, sellPrice: 34.99, stock: 40, platform: "Amazon", category: "Maison", status: "actif", margin: 77, addedDate: "2026-02-10", description: "Lampe LED connectée 16 millions de couleurs, compatible Alexa/Google. Commande vocale et app. Idéale pour ambiances lumineuses.", tags: ["lampe", "led", "maison"], weight: "0.4 kg", supplier: "HomeLight SARL" },
  { id: "PRD-004", name: "Tapis Yoga Pliable", image: "🧘", costPrice: 7, sellPrice: 29.99, stock: 0, platform: "Vinted", category: "Sport", status: "rupture", margin: 77, addedDate: "2026-01-05", description: "Tapis de yoga épais 6mm, antidérapant, pliable. Transport facile avec sangle incluse. Idéal yoga, pilates, stretching.", tags: ["yoga", "sport", "tapis"], weight: "0.8 kg" },
  { id: "PRD-005", name: "Chargeur Solaire 20W", image: "🔋", costPrice: 12, sellPrice: 44.99, stock: 8, platform: "Amazon", category: "Tech", status: "actif", margin: 73, addedDate: "2026-04-01", description: "Chargeur solaire portable 20W, double port USB, pliable, étanche. Idéal randonnée, camping, voyage. Recharge 2 appareils simultanément.", tags: ["solaire", "chargeur", "voyage"], weight: "0.35 kg", supplier: "EcoPower Solutions", images: ["https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400"], reviews: [{ author: "Jean M.", rating: 5, comment: "Excellent chargeur, fonctionne parfaitement en randonnée", date: "2026-04-10" }, { author: "Sophie L.", rating: 4, comment: "Bon produit, recharge un peu lente par temps nuageux", date: "2026-03-28" }] },
  { id: "PRD-006", name: "Enceinte Waterproof", image: "🔊", costPrice: 15, sellPrice: 59.99, stock: 0, platform: "eBay", category: "Tech", status: "rupture", margin: 75, addedDate: "2026-03-10", description: "Enceinte Bluetooth waterproof IPX7, 360° sound, 20h autonomie. Parfaite pour la plage, la piscine, la douche.", tags: ["enceinte", "bluetooth", "waterproof"], weight: "0.5 kg", supplier: "SoundWave Ltd", images: ["https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400"], reviews: [{ author: "Pierre D.", rating: 5, comment: "Son incroyable pour sa taille, vraiment waterproof !", date: "2026-03-15" }] },
  { id: "PRD-007", name: "Sac Banane Tendance", image: "👝", costPrice: 7, sellPrice: 24.99, stock: 18, platform: "Vinted", category: "Mode", status: "actif", margin: 72, addedDate: "2026-04-15", description: "Sac banane en cuir vegan, tendance streetwear. Plusieurs compartiments, réglable, unisexe. Noir intemporel.", tags: ["sac", "mode", "streetwear"], weight: "0.2 kg" },
  { id: "PRD-008", name: "Organisateur Bureau", image: "📦", costPrice: 5, sellPrice: 19.99, stock: 30, platform: "Leboncoin", category: "Maison", status: "actif", margin: 75, addedDate: "2026-02-20", description: "Organisateur de bureau en bambou, 3 tiroirs, support téléphone, compartiment stylos. Design épuré et écologique.", tags: ["bureau", "rangement", "bambou"], weight: "0.6 kg", supplier: "GreenHome" },
  { id: "PRD-009", name: "Montre Fitness", image: "🏃", costPrice: 22, sellPrice: 79.99, stock: 6, platform: "Amazon", category: "Sport", status: "actif", margin: 72, addedDate: "2026-04-22", description: "Montre fitness connectée avec podomètre, calories, sommeil, SpO2. Écran couleur, notifications. Autonomie 10 jours.", tags: ["montre", "fitness", "connectée"], weight: "0.15 kg", supplier: "TechSupply Pro", reviews: [{ author: "Marc T.", rating: 4, comment: "Bon rapport qualité-prix", date: "2026-04-25" }] },
  { id: "PRD-010", name: "Cousin Voyage", image: "🛏️", costPrice: 6, sellPrice: 19.99, stock: 0, platform: "eBay", category: "Maison", status: "archivé", margin: 70, addedDate: "2026-01-15", description: "Cousin de voyage gonflable, compression ultra-plate. Inclus sac de transport et réparation. Idéal avion, train, camping.", tags: ["voyage", "coussin", "gonflable"], weight: "0.1 kg" },
];

export interface ResselAnalyticsDay {
  day: string;
  orders: number;
  revenue: number;
}

export interface ResselAnalyticsCategory {
  category: string;
  orders: number;
  revenue: number;
  margin: number;
}

export interface ResselAnalyticsPlatform {
  platform: string;
  conversionRate: number;
  revenue: number;
}

export const resselAnalyticsBestDays: ResselAnalyticsDay[] = [
  { day: "Lun", orders: 38, revenue: 1840 },
  { day: "Mar", orders: 42, revenue: 2100 },
  { day: "Mer", orders: 35, revenue: 1720 },
  { day: "Jeu", orders: 48, revenue: 2560 },
  { day: "Ven", orders: 55, revenue: 3100 },
  { day: "Sam", orders: 62, revenue: 3840 },
  { day: "Dim", orders: 44, revenue: 2290 },
];

export const resselAnalyticsCategories: ResselAnalyticsCategory[] = [
  { category: "Tech", orders: 142, revenue: 8230, margin: 71 },
  { category: "Maison", orders: 78, revenue: 3480, margin: 74 },
  { category: "Mode", orders: 52, revenue: 1980, margin: 70 },
  { category: "Sport", orders: 48, revenue: 3120, margin: 68 },
];

export const resselAnalyticsPlatforms: ResselAnalyticsPlatform[] = [
  { platform: "Amazon", conversionRate: 4.8, revenue: 5420 },
  { platform: "eBay", conversionRate: 3.2, revenue: 3210 },
  { platform: "Vinted", conversionRate: 5.1, revenue: 2180 },
  { platform: "Leboncoin", conversionRate: 2.9, revenue: 1620 },
];

export interface ResselAlert {
  id: string;
  type: "opportunité" | "baisse_prix" | "rupture" | "info";
  message: string;
  product: string;
  date: string;
  read: boolean;
}

export const resselAlerts: ResselAlert[] = [
  { id: "ALT-001", type: "opportunité", message: "Fort potentiel de revente sur les écouteurs sans fil", product: "Écouteurs Sony", date: "Il y a 2h", read: false },
  { id: "ALT-002", type: "baisse_prix", message: "Le prix fournisseur de la Smartwatch Pro a baissé de 15%", product: "Smartwatch Pro", date: "Il y a 5h", read: false },
  { id: "ALT-003", type: "rupture", message: "Stock épuisé pour le Tapis Yoga — commandez rapidement", product: "Tapis Yoga", date: "Il y a 1j", read: false },
  { id: "ALT-004", type: "info", message: "Nouvelle tendance détectée : les lampes LED ambiance +32% ce mois-ci", product: "Lampe LED", date: "Il y a 2j", read: true },
  { id: "ALT-005", type: "opportunité", message: "La demande pour les montres fitness explose sur Amazon", product: "Montre Fitness", date: "Il y a 2j", read: true },
  { id: "ALT-006", type: "baisse_prix", message: "Fournisseur casque Bluetooth en promotion -20% cette semaine", product: "Casque Bluetooth", date: "Il y a 3j", read: true },
  { id: "ALT-007", type: "info", message: "Vinted devient la plateforme avec la meilleure marge pour la mode", product: "Sac Banane", date: "Il y a 4j", read: true },
];

// ---- Fournisseurs ----
export interface ResselSupplier {
  id: string;
  name: string;
  logo: string;
  contact: string;
  email: string;
  phone: string;
  categories: string[];
  leadTime: string;
  minOrder: number;
  paymentTerms: string;
  rating: number;
  totalOrders: number;
  totalSpent: number;
  status: "actif" | "inactif";
}

export const resselSuppliers: ResselSupplier[] = [
  { id: "SUP-001", name: "Shenzhen Tech Wholesale", logo: "🏭", contact: "Li Wei", email: "liwei@sztech.com", phone: "+86 138 0000 0001", categories: ["Tech", "Électronique"], leadTime: "10-15 jours", minOrder: 10, paymentTerms: "30% acompte", rating: 4.8, totalOrders: 23, totalSpent: 12580, status: "actif" },
  { id: "SUP-002", name: "EuroDistrib SAS", logo: "🏢", contact: "Marie Dubois", email: "marie@eurodistrib.fr", phone: "+33 1 23 45 67 89", categories: ["Maison", "Sport"], leadTime: "3-5 jours", minOrder: 5, paymentTerms: "30 jours fin de mois", rating: 4.5, totalOrders: 15, totalSpent: 8430, status: "actif" },
  { id: "SUP-003", name: "Fashion Wholesale IT", logo: "👗", contact: "Giuseppe Rossi", email: "giuseppe@fashion-it.com", phone: "+39 02 1234 5678", categories: ["Mode", "Accessoires"], leadTime: "7-10 jours", minOrder: 20, paymentTerms: "50% à la commande", rating: 4.2, totalOrders: 8, totalSpent: 4120, status: "actif" },
  { id: "SUP-004", name: "GreenLife Products", logo: "🌿", contact: "Emma Green", email: "emma@greenlife.com", phone: "+44 20 7946 0123", categories: ["Sport", "Beauté"], leadTime: "5-8 jours", minOrder: 3, paymentTerms: "Net 30", rating: 4.9, totalOrders: 6, totalSpent: 2150, status: "actif" },
  { id: "SUP-005", name: "Quality Home Goods", logo: "🏠", contact: "Sophie Martin", email: "sophie@qhg.com", phone: "+33 4 78 90 12 34", categories: ["Maison", "Décoration"], leadTime: "2-4 jours", minOrder: 1, paymentTerms: "Carte bancaire", rating: 3.8, totalOrders: 4, totalSpent: 890, status: "inactif" },
];

// ---- Expéditions ----
export interface ResselShipment {
  id: string;
  carrier: string;
  carrierLogo: string;
  trackingNumber: string;
  product: string;
  destination: string;
  weight: string;
  cost: number;
  status: "en préparation" | "expédié" | "en transit" | "livré" | "retardé";
  estimatedDate: string;
  actualDate: string | null;
  origin: string;
}

export const resselShipments: ResselShipment[] = [
  { id: "SHP-0042", carrier: "Colissimo", carrierLogo: "📮", trackingNumber: "7A12345678901", product: "Smartwatch Pro", destination: "Paris, France", weight: "0.35 kg", cost: 6.99, status: "expédié", estimatedDate: "2026-05-18", actualDate: null, origin: "Lyon, France" },
  { id: "SHP-0041", carrier: "Mondial Relay", carrierLogo: "📦", trackingNumber: "MR987654321", product: "Casque Bluetooth", destination: "Lyon, France", weight: "0.28 kg", cost: 4.50, status: "livré", estimatedDate: "2026-05-15", actualDate: "2026-05-14", origin: "Paris, France" },
  { id: "SHP-0040", carrier: "DPD", carrierLogo: "🚚", trackingNumber: "DPD456789123", product: "Lampe LED", destination: "Marseille, France", weight: "0.52 kg", cost: 7.20, status: "en transit", estimatedDate: "2026-05-17", actualDate: null, origin: "Bordeaux, France" },
  { id: "SHP-0039", carrier: "La Poste", carrierLogo: "📯", trackingNumber: "LP789123456", product: "Tapis yoga", destination: "Bordeaux, France", weight: "1.2 kg", cost: 8.50, status: "en préparation", estimatedDate: "2026-05-20", actualDate: null, origin: "Lyon, France" },
  { id: "SHP-0038", carrier: "Amazon Logistics", carrierLogo: "📬", trackingNumber: "AMZ-555-888-111", product: "Chargeur solaire", destination: "Toulouse, France", weight: "0.18 kg", cost: 3.99, status: "livré", estimatedDate: "2026-05-13", actualDate: "2026-05-12", origin: "Paris, France" },
  { id: "SHP-0037", carrier: "Chronopost", carrierLogo: "⏱️", trackingNumber: "CHRONO-4422", product: "Enceinte portable", destination: "Nice, France", weight: "0.65 kg", cost: 9.99, status: "retardé", estimatedDate: "2026-05-14", actualDate: null, origin: "Lyon, France" },
  { id: "SHP-0036", carrier: "Colissimo", carrierLogo: "📮", trackingNumber: "7B98765432101", product: "Sac à dos urbain", destination: "Lille, France", weight: "0.45 kg", cost: 6.99, status: "livré", estimatedDate: "2026-05-12", actualDate: "2026-05-11", origin: "Marseille, France" },
];

// ---- Retours & Remboursements ----
export interface ResselReturn {
  id: string;
  orderId: string;
  product: string;
  customer: string;
  reason: string;
  amount: number;
  status: "en attente" | "approuvé" | "remboursé" | "refusé";
  condition: string;
  dateRequested: string;
  dateProcessed: string | null;
  notes: string;
}

export const resselReturns: ResselReturn[] = [
  { id: "RET-001", orderId: "ORD-0036", product: "Sac à dos urbain", customer: "Hugo B.", reason: "Taille incorrecte", amount: 39.99, status: "remboursé", condition: "Bon état", dateRequested: "2026-05-12", dateProcessed: "2026-05-14", notes: "Remboursement effectué sous 48h" },
  { id: "RET-002", orderId: "ORD-0031", product: "Cousin voyage", customer: "Sophie M.", reason: "Défaut de fabrication", amount: 19.99, status: "remboursé", condition: "Défectueux", dateRequested: "2026-05-10", dateProcessed: "2026-05-13", notes: "Produit défectueux, remboursement intégral" },
  { id: "RET-003", orderId: "ORD-0043", product: "Montre fitness", customer: "Lucas N.", reason: "Article non conforme", amount: 79.99, status: "en attente", condition: "Neuf", dateRequested: "2026-05-15", dateProcessed: null, notes: "En attente de réception du colis" },
  { id: "RET-004", orderId: "ORD-0044", product: "Écouteurs sans fil", customer: "Chloé P.", reason: "Ne fonctionne pas", amount: 69.99, status: "approuvé", condition: "Défectueux", dateRequested: "2026-05-14", dateProcessed: "2026-05-15", notes: "Approuvé, remboursement programmé" },
  { id: "RET-005", orderId: "ORD-0045", product: "Lampe LED", customer: "Pierre K.", reason: "Commande doublon", amount: 34.99, status: "refusé", condition: "Neuf", dateRequested: "2026-05-13", dateProcessed: "2026-05-14", notes: "Hors délai de rétractation (30 jours dépassés)" },
];

// ---- Clients ----
export interface ResselClient {
  id: string;
  name: string;
  email: string;
  avatar: string;
  location: string;
  totalOrders: number;
  totalSpent: number;
  lastOrder: string;
  joinedDate: string;
  status: "régulier" | "nouveau" | "fidèle" | "perdu";
  favoritePlatform: string;
}

export const resselClients: ResselClient[] = [
  { id: "CLI-001", name: "Thomas M.", email: "thomas@email.com", avatar: "TM", location: "Paris", totalOrders: 12, totalSpent: 1049.88, lastOrder: "2026-05-14", joinedDate: "2026-01-15", status: "fidèle", favoritePlatform: "Amazon" },
  { id: "CLI-002", name: "Sarah K.", email: "sarah@email.com", avatar: "SK", location: "Lyon", totalOrders: 8, totalSpent: 589.92, lastOrder: "2026-05-14", joinedDate: "2026-02-20", status: "régulier", favoritePlatform: "Vinted" },
  { id: "CLI-003", name: "Alex R.", email: "alex@email.com", avatar: "AR", location: "Marseille", totalOrders: 5, totalSpent: 312.45, lastOrder: "2026-05-13", joinedDate: "2026-03-05", status: "régulier", favoritePlatform: "Amazon" },
  { id: "CLI-004", name: "Julie L.", email: "julie@email.com", avatar: "JL", location: "Bordeaux", totalOrders: 3, totalSpent: 129.97, lastOrder: "2026-05-13", joinedDate: "2026-04-10", status: "nouveau", favoritePlatform: "Leboncoin" },
  { id: "CLI-005", name: "Marc D.", email: "marc@email.com", avatar: "MD", location: "Toulouse", totalOrders: 15, totalSpent: 1420.50, lastOrder: "2026-05-12", joinedDate: "2025-11-01", status: "fidèle", favoritePlatform: "eBay" },
  { id: "CLI-006", name: "Léa P.", email: "lea@email.com", avatar: "LP", location: "Nice", totalOrders: 7, totalSpent: 534.93, lastOrder: "2026-05-12", joinedDate: "2026-01-25", status: "régulier", favoritePlatform: "Amazon" },
  { id: "CLI-007", name: "Emma S.", email: "emma@email.com", avatar: "ES", location: "Lille", totalOrders: 2, totalSpent: 159.98, lastOrder: "2026-05-11", joinedDate: "2026-05-01", status: "nouveau", favoritePlatform: "Vinted" },
  { id: "CLI-008", name: "Camille D.", email: "camille@email.com", avatar: "CD", location: "Strasbourg", totalOrders: 4, totalSpent: 89.96, lastOrder: "2026-04-28", joinedDate: "2026-02-14", status: "perdu", favoritePlatform: "Leboncoin" },
];

// ---- Pricing Dynamique ----
export interface ResselPricingSuggestion {
  product: string;
  image: string;
  currentPrice: number;
  suggestedPrice: number;
  minPrice: number;
  maxPrice: number;
  confidence: number;
  trend: string;
  reason: string;
  demand: string;
  seasonality: string;
}

export const resselPricingSuggestions: ResselPricingSuggestion[] = [
  { product: "Smartwatch Pro", image: "⌚", currentPrice: 89.99, suggestedPrice: 94.99, minPrice: 79.99, maxPrice: 109.99, confidence: 92, trend: "📈", reason: "Demande en hausse +32% ce mois-ci", demand: "Très élevée", seasonality: "Pleine saison" },
  { product: "Casque Bluetooth ANC", image: "🎧", currentPrice: 49.99, suggestedPrice: 44.99, minPrice: 39.99, maxPrice: 54.99, confidence: 85, trend: "📉", reason: "3 nouveaux concurrents sur eBay", demand: "Élevée", seasonality: "Stable" },
  { product: "Lampe LED Ambiance", image: "💡", currentPrice: 34.99, suggestedPrice: 39.99, minPrice: 29.99, maxPrice: 44.99, confidence: 78, trend: "📈", reason: "Tendance déco +24% sur Vinted", demand: "Moyenne", seasonality: "En hausse" },
  { product: "Chargeur Solaire 20W", image: "🔋", currentPrice: 44.99, suggestedPrice: 49.99, minPrice: 39.99, maxPrice: 54.99, confidence: 88, trend: "📈", reason: "Saison estivale, forte demande", demand: "Très élevée", seasonality: "Haute saison" },
  { product: "Enceinte Waterproof", image: "🔊", currentPrice: 59.99, suggestedPrice: 54.99, minPrice: 49.99, maxPrice: 64.99, confidence: 72, trend: "📉", reason: "Prix fournisseur en baisse", demand: "Moyenne", seasonality: "Stable" },
];

// ---- Analyse Concurrents ----
export interface ResselCompetitor {
  platform: string;
  product: string;
  competitorName: string;
  price: number;
  shipping: number;
  rating: number;
  reviews: number;
  sellerRank: string;
  lastUpdated: string;
  url: string;
}

export const resselCompetitorAnalysis: ResselCompetitor[] = [
  { platform: "Amazon", product: "Smartwatch Pro", competitorName: "TechStoreFR", price: 94.99, shipping: 0, rating: 4.5, reviews: 234, sellerRank: "#12", lastUpdated: "2026-05-15", url: "#" },
  { platform: "Amazon", product: "Smartwatch Pro", competitorName: "WatchWorld", price: 89.99, shipping: 3.99, rating: 4.3, reviews: 89, sellerRank: "#45", lastUpdated: "2026-05-15", url: "#" },
  { platform: "eBay", product: "Casque Bluetooth ANC", competitorName: "AudioPro_Shop", price: 42.99, shipping: 0, rating: 4.7, reviews: 156, sellerRank: "#3", lastUpdated: "2026-05-14", url: "#" },
  { platform: "eBay", product: "Casque Bluetooth ANC", competitorName: "ElectroParis", price: 47.99, shipping: 2.99, rating: 4.1, reviews: 43, sellerRank: "#28", lastUpdated: "2026-05-14", url: "#" },
  { platform: "Vinted", product: "Lampe LED Ambiance", competitorName: "deco_shop_42", price: 29.99, shipping: 3.50, rating: 4.8, reviews: 312, sellerRank: "#1", lastUpdated: "2026-05-15", url: "#" },
  { platform: "Amazon", product: "Chargeur Solaire 20W", competitorName: "SolarTech", price: 54.99, shipping: 0, rating: 4.4, reviews: 178, sellerRank: "#8", lastUpdated: "2026-05-13", url: "#" },
  { platform: "Leboncoin", product: "Organisateur Bureau", competitorName: "BureauMalin", price: 15.00, shipping: 5.00, rating: 4.0, reviews: 22, sellerRank: "N/A", lastUpdated: "2026-05-12", url: "#" },
];

// ---- Prévisions de Stock ----
export interface ResselStockForecast {
  product: string;
  image: string;
  currentStock: number;
  reorderPoint: number;
  optimalStock: number;
  monthlySales: number;
  leadTimeDays: number;
  daysUntilStockout: number | null;
  suggestedOrder: number;
  urgency: "critique" | "haute" | "moyenne" | "basse";
  supplier: string;
  lastRestock: string;
}

export const resselStockForecasts: ResselStockForecast[] = [
  { product: "Smartwatch Pro", image: "⌚", currentStock: 12, reorderPoint: 15, optimalStock: 30, monthlySales: 47, leadTimeDays: 12, daysUntilStockout: 7, suggestedOrder: 35, urgency: "critique", supplier: "Shenzhen Tech Wholesale", lastRestock: "2026-04-20" },
  { product: "Casque Bluetooth ANC", image: "🎧", currentStock: 25, reorderPoint: 10, optimalStock: 40, monthlySales: 38, leadTimeDays: 5, daysUntilStockout: 19, suggestedOrder: 25, urgency: "moyenne", supplier: "EuroDistrib SAS", lastRestock: "2026-05-01" },
  { product: "Lampe LED Ambiance", image: "💡", currentStock: 40, reorderPoint: 20, optimalStock: 50, monthlySales: 29, leadTimeDays: 8, daysUntilStockout: 41, suggestedOrder: 20, urgency: "basse", supplier: "Shenzhen Tech Wholesale", lastRestock: "2026-04-28" },
  { product: "Tapis Yoga Pliable", image: "🧘", currentStock: 0, reorderPoint: 10, optimalStock: 25, monthlySales: 22, leadTimeDays: 7, daysUntilStockout: null, suggestedOrder: 30, urgency: "critique", supplier: "GreenLife Products", lastRestock: "2026-04-05" },
  { product: "Chargeur Solaire 20W", image: "🔋", currentStock: 8, reorderPoint: 12, optimalStock: 30, monthlySales: 35, leadTimeDays: 10, daysUntilStockout: 6, suggestedOrder: 30, urgency: "haute", supplier: "Shenzhen Tech Wholesale", lastRestock: "2026-05-02" },
  { product: "Enceinte Waterproof", image: "🔊", currentStock: 0, reorderPoint: 8, optimalStock: 20, monthlySales: 18, leadTimeDays: 14, daysUntilStockout: null, suggestedOrder: 25, urgency: "critique", supplier: "Shenzhen Tech Wholesale", lastRestock: "2026-04-10" },
  { product: "Sac Banane Tendance", image: "👝", currentStock: 18, reorderPoint: 8, optimalStock: 30, monthlySales: 25, leadTimeDays: 10, daysUntilStockout: 21, suggestedOrder: 20, urgency: "moyenne", supplier: "Fashion Wholesale IT", lastRestock: "2026-05-05" },
];

// ---- Marge par plateforme (après commission) ----
export interface ResselMarginByPlatform {
  platform: string;
  grossRevenue: number;
  commissionRate: number;
  commissionAmount: number;
  shippingCost: number;
  fees: number;
  netRevenue: number;
  costPrice: number;
  grossProfit: number;
  netMargin: number;
}

export const resselMarginByPlatform: ResselMarginByPlatform[] = [
  { platform: "Amazon", grossRevenue: 5420, commissionRate: 0.15, commissionAmount: 813, shippingCost: 320, fees: 156, netRevenue: 4131, costPrice: 2100, grossProfit: 2031, netMargin: 37.5 },
  { platform: "eBay", grossRevenue: 3210, commissionRate: 0.10, commissionAmount: 321, shippingCost: 185, fees: 89, netRevenue: 2615, costPrice: 1380, grossProfit: 1235, netMargin: 38.5 },
  { platform: "Vinted", grossRevenue: 2180, commissionRate: 0.05, commissionAmount: 109, shippingCost: 95, fees: 0, netRevenue: 1976, costPrice: 950, grossProfit: 1026, netMargin: 47.1 },
  { platform: "Leboncoin", grossRevenue: 1620, commissionRate: 0, commissionAmount: 0, shippingCost: 78, fees: 25, netRevenue: 1517, costPrice: 810, grossProfit: 707, netMargin: 43.6 },
];

// ---- Abonnements Ressel ----
export interface ResselSubscriptionPlan {
  id: string;
  name: string;
  price: number;
  period: string;
  features: string[];
  popular?: boolean;
}

export const resselSubscriptionPlans: ResselSubscriptionPlan[] = [
  { id: "ressel-elite", name: "Ressel Elite", price: 29.99, period: "/mois", features: [
    "Dashboard revente complet",
    "Commandes illimitées",
    "Plateformes illimitées (Amazon, eBay, Vinted, Leboncoin...)",
    "Product Finder IA",
    "Estimateur photo IA",
    "Pricing Dynamique IA",
    "Analyse concurrents IA",
    "Prévisions de stock IA",
    "Alertes intelligentes",
    "Fournisseurs & achats",
    "Expéditions & suivi colis",
    "Retours & remboursements",
    "Carnet clients",
    "Rapports fiscaux & TVA",
    "Marge par plateforme",
    "Export CSV/PDF",
    "Multi-comptes plateformes",
    "Règles de notification",
    "Support prioritaire",
  ], popular: true },
];

export const resselCurrentSubscription = { plan: "Ressel Elite", status: "actif", nextBilling: "2026-06-15", invoices: [
  { id: "INV-006", date: "2026-05-15", amount: 29.99, status: "payée" },
  { id: "INV-005", date: "2026-04-15", amount: 29.99, status: "payée" },
  { id: "INV-004", date: "2026-03-15", amount: 29.99, status: "payée" },
]};

// ---- Rapports Fiscaux ----
export interface ResselTaxReport {
  period: string;
  grossRevenue: number;
  commissionFees: number;
  shippingCosts: number;
  productCosts: number;
  netProfit: number;
  estimatedTva: number;
  estimatedSocialCharges: number;
  estimatedIncomeTax: number;
  netAfterTax: number;
}

export const resselTaxReports: ResselTaxReport[] = [
  { period: "T1 2026 (Jan-Mar)", grossRevenue: 9030, commissionFees: 1083, shippingCosts: 645, productCosts: 3900, netProfit: 3402, estimatedTva: 1806, estimatedSocialCharges: 1021, estimatedIncomeTax: 340, netAfterTax: 2041 },
  { period: "T2 2026 (Avr-Juin)", grossRevenue: 4120, commissionFees: 494, shippingCosts: 295, productCosts: 1780, netProfit: 1551, estimatedTva: 824, estimatedSocialCharges: 465, estimatedIncomeTax: 155, netAfterTax: 931 },
];

// ---- Règles de Notification ----
export interface ResselNotificationRule {
  id: string;
  name: string;
  type: string;
  condition: string;
  enabled: boolean;
  channel: string[];
}

export const resselNotificationRules: ResselNotificationRule[] = [
  { id: "RULE-001", name: "Stock critique", type: "stock", condition: "Stock < seuil d'alerte", enabled: true, channel: ["email", "notification"] },
  { id: "RULE-002", name: "Baisse prix fournisseur", type: "pricing", condition: "Prix fournisseur baisse de >10%", enabled: true, channel: ["email"] },
  { id: "RULE-003", name: "Nouvelle tendance", type: "trend", condition: "Produit dans le top 10 tendances", enabled: true, channel: ["notification"] },
  { id: "RULE-004", name: "Commande remboursée", type: "order", condition: "Remboursement demandé", enabled: true, channel: ["email", "notification"] },
  { id: "RULE-005", name: "Marge faible", type: "margin", condition: "Marge nette < 25%", enabled: false, channel: ["notification"] },
  { id: "RULE-006", name: "Expédition retardée", type: "shipping", condition: "Colis en retard > 24h", enabled: true, channel: ["email"] },
];

// ---- Wishlist Items (favoris suivis) ----
export interface ResselWishlistItem {
  id: string;
  itemId: string;
  title: string;
  image: string;
  price: number;
  originalPrice: number;
  lowestPrice: number;
  currency: string;
  platform: string;
  sellerName: string;
  sellerId: string;
  url: string;
  status: string;
  category: string;
  size: string;
  brand: string;
  priceDropped: boolean;
  priceDropAmount: number;
  lastChecked: string;
}

export interface ResselWishlistDeal {
  id: string;
  wishlistItemId: string;
  matchedItemTitle: string;
  matchedItemPrice: number;
  matchedItemUrl: string;
  matchedItemImage: string;
  priceDifference: number;
  similarityScore: number;
  notified: boolean;
}

export const resselWishlistItems: ResselWishlistItem[] = [];

export const resselWishlistDeals: ResselWishlistDeal[] = [];

// ---- Wishlist Brands (marques suivies) ----
export interface ResselWishlistBrand {
  id: string;
  name: string;
  logo: string;
  itemCount: number;
  minPrice: number | null;
  maxPrice: number | null;
  tracked: boolean;
  autoDetected: boolean;
  lastDealPrice: number | null;
  lastDealFound: string | null;
  lastChecked: string;
}

export const resselWishlistBrands: ResselWishlistBrand[] = [];

// ---- Plateformes connectées ----
export interface ResselPlatformConnection {
  id: string;
  name: string;
  logo: string;
  connected: boolean;
  email: string;
  syncStatus: string;
  lastSync: string;
  totalListings: number;
  totalSales: number;
  apiCallsUsed: number;
  apiCallsLimit: number;
}

export const resselPlatformConnections: ResselPlatformConnection[] = [
  { id: "PLAT-001", name: "Amazon", logo: "📦", connected: true, email: "vendeur@bizfactory.com", syncStatus: "synced", lastSync: "Il y a 5 min", totalListings: 8, totalSales: 142, apiCallsUsed: 8450, apiCallsLimit: 10000 },
  { id: "PLAT-002", name: "eBay", logo: "🛒", connected: true, email: "vendeur@bizfactory.com", syncStatus: "synced", lastSync: "Il y a 12 min", totalListings: 6, totalSales: 98, apiCallsUsed: 3200, apiCallsLimit: 5000 },
  { id: "PLAT-003", name: "Vinted", logo: "👗", connected: true, email: "vendeur@bizfactory.fr", syncStatus: "error", lastSync: "Il y a 2h", totalListings: 12, totalSales: 67, apiCallsUsed: 1800, apiCallsLimit: 3000 },
  { id: "PLAT-004", name: "Leboncoin", logo: "📋", connected: false, email: "", syncStatus: "disconnected", lastSync: "-", totalListings: 0, totalSales: 0, apiCallsUsed: 0, apiCallsLimit: 0 },
];
