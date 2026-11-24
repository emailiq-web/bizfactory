import type { ComponentType } from "react";
import { Sparkles, Zap, Store, Crown } from "lucide-react";

export interface Plan {
  id: string;
  name: string;
  monthly: number;
  yearly: number;
  desc: string;
  features: string[];
  icon: ComponentType<{ className?: string }>;
  badge: string | null;
  color: string;
}

export const SUBSCRIPTION_PLANS: Plan[] = [
  { id: "free", name: "Free", monthly: 0, yearly: 0, desc: "Discover AI-powered e-commerce for free. No credit card required, zero risk.", features: ["1 Store", "3 AI Credits (one-time)", "Basic analytics", "Community access", "Limited products"], icon: Sparkles, badge: "Pour commencer", color: "from-slate-500 to-slate-600" },
  { id: "starter", name: "Starter", monthly: 29, yearly: 290, desc: "For entrepreneurs ready to launch. AI-powered store generation, marketing tools, and premium support.", features: ["1 Store", "10 AI Credits/mo", "Basic analytics", "Community support", "Standard products", "Email support"], icon: Zap, badge: "Popular", color: "from-blue-500 to-sky-600" },
  { id: "pro", name: "Pro", monthly: 79, yearly: 790, desc: "The growth plan. Multi-store management, custom domains, AI marketing, and priority everything.", features: ["3 Stores", "50 AI Credits/mo", "Custom domain", "Pack access", "Priority support", "Advanced analytics", "Team members"], icon: Store, badge: "Best Value", color: "from-blue-500 to-pink-600" },
  { id: "enterprise", name: "Enterprise", monthly: 199, yearly: 1990, desc: "Scale without limits. Unlimited stores, AI credits, white-label, API access, and a dedicated manager.", features: ["Unlimited stores", "Unlimited AI credits", "White-label", "API access", "SLA", "Dedicated manager", "Custom integrations"], icon: Crown, badge: "Premium", color: "from-amber-500 to-orange-600" },
];

export interface LifetimePack {
  id: string;
  name: string;
  price: number;
  products: number;
  niche: string;
  badge: string;
  desc: string;
}

export const LIFETIME_PACKS: LifetimePack[] = [
  { id: "pack_fashion", name: "Fashion Empire Pro", price: 99, products: 28, niche: "Fashion", badge: "Best Seller", desc: "Complete fashion collection with 28 premium products ready to sell." },
  { id: "pack_tech", name: "Tech Titans Bundle", price: 149, products: 35, niche: "Tech", badge: "Premium", desc: "35 cutting-edge tech products with spec sheets and comparison charts." },
  { id: "pack_wellness", name: "Wellness & Self-Care", price: 89, products: 24, niche: "Wellness", badge: "Popular", desc: "24 wellness products for the self-care and wellness market." },
  { id: "pack_home", name: "Home Decor Collection", price: 79, products: 26, niche: "Home", badge: "Budget-friendly", desc: "26 home decor products for the modern home enthusiast." },
];

export const PACK_PRICES: Record<string, number> = Object.fromEntries(LIFETIME_PACKS.map((p) => [p.id, p.price]));
