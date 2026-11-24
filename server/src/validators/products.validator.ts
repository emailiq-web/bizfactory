import { z } from "zod";

export const createProductSchema = z.object({
  store_id: z.string().uuid(),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional().default(""),
  price: z.number().positive(),
  compare_at_price: z.number().positive().optional(),
  cost_price: z.number().positive().optional(),
  category: z.string().max(100).optional().default(""),
  image_url: z.string().url().optional(),
  stock: z.number().int().min(0).optional().default(0),
  sku: z.string().max(50).optional().default(""),
  status: z.enum(["active", "draft", "archived"]).optional().default("draft"),
  is_physical: z.boolean().optional().default(false),
  weight: z.number().positive().optional(),
  tags: z.array(z.string()).optional().default([]),
});

export const updateProductSchema = createProductSchema.partial();
