import { z } from "zod";

export const resselOrderSchema = z.object({
  product: z.string().min(1),
  customer: z.string().min(1),
  email: z.string().email(),
  amount: z.number().positive(),
  profit: z.number(),
  status: z.string(),
  platform: z.string(),
  date: z.string().optional(),
});

export const resselProductSchema = z.object({
  name: z.string().min(1),
  image: z.string().optional().default(""),
  cost_price: z.number().positive(),
  sell_price: z.number().positive(),
  stock: z.number().int().min(0),
  platform: z.string(),
  category: z.string().optional().default(""),
  status: z.string().optional().default("active"),
  margin: z.number().optional(),
});

export const resselSupplierSchema = z.object({
  name: z.string().min(1),
  logo: z.string().optional().default(""),
  contact: z.string().optional().default(""),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().default(""),
  categories: z.array(z.string()).optional().default([]),
  lead_time: z.string().optional().default(""),
  min_order: z.number().int().min(0).optional().default(0),
  payment_terms: z.string().optional().default(""),
  rating: z.number().min(0).max(5).optional().default(0),
});

export const resselShipmentSchema = z.object({
  carrier: z.string().min(1),
  carrier_logo: z.string().optional().default(""),
  tracking_number: z.string().min(1),
  product: z.string().min(1),
  destination: z.string().min(1),
  weight: z.string().optional().default(""),
  cost: z.number().positive(),
  status: z.string().optional().default("pending"),
  estimated_date: z.string(),
  origin: z.string().optional().default(""),
});

export const resselReturnSchema = z.object({
  order_id: z.string().min(1),
  product: z.string().min(1),
  customer: z.string().min(1),
  reason: z.string().min(1),
  amount: z.number().positive(),
  condition: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});

export const resselClientSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  avatar: z.string().optional().default(""),
  location: z.string().optional().default(""),
  status: z.string().optional().default("active"),
  favorite_platform: z.string().optional().default(""),
});

/**
 * Variantes PATCH : mêmes champs, tous optionnels. zod retire par défaut les
 * clés inconnues, ce qui fournit la whitelist serveur (user_id, id, role…
 * fournis par un client ne peuvent jamais atteindre la base).
 */
export const resselOrderPatchSchema = resselOrderSchema.partial();
export const resselProductPatchSchema = resselProductSchema.partial();
export const resselSupplierPatchSchema = resselSupplierSchema.partial();
export const resselReturnPatchSchema = resselReturnSchema.partial();
