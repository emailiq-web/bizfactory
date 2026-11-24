import { invokeEdge, isMockMode } from "./edge";

interface StoreGenerationResult {
  store: LLMResult;
  model: string;
}

interface LLMResult {
  storeName: string;
  tagline: string;
  description: string;
  logoConcept: string;
  primaryColor: string;
  secondaryColor: string;
  fontStyle: string;
  pricingStrategy: string;
  targetAudience: string;
  products: {
    name: string;
    description: string;
    price: number;
    category: string;
    tags: string[];
  }[];
}

async function callBizia(prompt: string): Promise<LLMResult> {
  const result = await invokeEdge<StoreGenerationResult>("bizia-generate-store", { prompt });
  return result.store;
}

export async function generateStore(prompt: string, _signal?: AbortSignal): Promise<LLMResult> {
  void _signal; // Signal conservé pour compatibilité d'appel ; les appels Edge ne l'utilisent pas encore.
  if (!isMockMode()) {
    try {
      return await callBizia(prompt);
    } catch (error) {
      console.warn("[Bizia] génération indisponible, repli démonstration:", error);
    }
  }

  await new Promise((r) => setTimeout(r, 1500));

  const lower = prompt.toLowerCase();
  if (lower.includes("fashion") || lower.includes("mode") || lower.includes("vêtement") || lower.includes("clothing")) {
    return {
      storeName: "VogueStreet",
      tagline: "Where style meets attitude",
      description: "Premium streetwear for the fashion-forward generation. Curated pieces that define urban culture.",
      logoConcept: "Eagle silhouette with gradient wings",
      primaryColor: "#6366f1",
      secondaryColor: "#ec4899",
      fontStyle: "Space Grotesk",
      pricingStrategy: "Premium mid-range",
      targetAudience: "Fashion enthusiasts 18-35",
      products: [
        { name: "Shadow Hoodie", description: "Oversized fit hoodie with reflective accents and embroidered details", price: 89.99, category: "Apparel", tags: ["hoodie", "streetwear"] },
        { name: "Cargo Joggers", description: "Slim-fit joggers with 6 pockets and tapered ankles", price: 69.99, category: "Apparel", tags: ["joggers", "cargo"] },
        { name: "Signature Tee", description: "100% organic cotton with screen printed logo", price: 34.99, category: "Apparel", tags: ["tee", "cotton"] },
        { name: "Denim Jacket", description: "Classic denim with embroidered back design", price: 129.99, category: "Outerwear", tags: ["denim", "jacket"] },
        { name: "Snapback Cap", description: "Structured fit with embroidered front logo", price: 24.99, category: "Accessories", tags: ["cap", "snapback"] },
        { name: "Leather Crossbody Bag", description: "Genuine leather with adjustable strap and multiple compartments", price: 79.99, category: "Accessories", tags: ["bag", "leather"] },
      ],
    };
  }

  if (lower.includes("tech") || lower.includes("gadget") || lower.includes("electronique") || lower.includes("electronic")) {
    return {
      storeName: "NovaTech",
      tagline: "Innovation at your fingertips",
      description: "Curated tech accessories and gadgets for the modern professional.",
      logoConcept: "Geometric N with circuit traces",
      primaryColor: "#06b6d4",
      secondaryColor: "#6366f1",
      fontStyle: "Inter",
      pricingStrategy: "Competitive pricing",
      targetAudience: "Tech professionals 20-45",
      products: [
        { name: "USB-C Hub Pro", description: "7-in-1 USB-C hub with 4K HDMI, SD card, USB 3.0", price: 49.99, category: "Accessories", tags: ["usb-c", "hub"] },
        { name: "Phone Stand Elite", description: "Adjustable aluminum phone stand with cable management", price: 34.99, category: "Accessories", tags: ["stand", "aluminum"] },
        { name: "Cable Organizer Kit", description: "Silicone cable management kit with 6 straps", price: 19.99, category: "Accessories", tags: ["cable", "organizer"] },
        { name: "Screen Cleaner Pro", description: "Premium screen cleaning spray with microfiber cloth", price: 14.99, category: "Accessories", tags: ["cleaner", "screen"] },
        { name: "Bluetooth Tracker", description: "Key finder with 100ft range and phone integration", price: 29.99, category: "Gadgets", tags: ["tracker", "bluetooth"] },
      ],
    };
  }

  return {
    storeName: "BizStore",
    tagline: "Your brand, your way",
    description: "Curated products for modern entrepreneurs and creators.",
    logoConcept: "Minimalist abstract mark with brand identity",
    primaryColor: "#8b5cf6",
    secondaryColor: "#6366f1",
    fontStyle: "Space Grotesk",
    pricingStrategy: "Value pricing",
    targetAudience: "Entrepreneurs 25-50",
    products: [
      { name: "Premium Notebook", description: "Hardcover dotted notebook with 200 pages of premium paper", price: 24.99, category: "Stationery", tags: ["notebook", "premium"] },
      { name: "Leather Card Holder", description: "Slim card holder holding up to 8 cards", price: 39.99, category: "Accessories", tags: ["leather", "wallet"] },
      { name: "Desk Organizer", description: "Bamboo desk organizer with phone stand and pen holder", price: 44.99, category: "Office", tags: ["desk", "organizer"] },
      { name: "Insulated Water Bottle", description: "750ml stainless steel bottle, keeps drinks cold 24h", price: 34.99, category: "Lifestyle", tags: ["bottle", "eco"] },
      { name: "Canvas Tote Bag", description: "Heavy-duty canvas tote with interior pocket", price: 29.99, category: "Accessories", tags: ["bag", "canvas"] },
    ],
  };
}

export async function generateImage(prompt: string): Promise<string[]> {
  if (!isMockMode()) {
    try {
      const result = await invokeEdge<{ urls: string[] }>("bizia-generate-image", { prompt });
      if (result.urls.length > 0) return result.urls;
    } catch (error) {
      console.warn("[Bizia] génération d'image indisponible, repli démonstration:", error);
    }
  }

  const mockImages = [
    "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1634986666676-ec8fd927c23d?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=400&h=400&fit=crop",
  ];

  return [mockImages[Math.floor(Math.random() * mockImages.length)]];
}
