import { z } from "zod";

export const createPackSchema = z.object({
  name: z.string().min(2).max(200),
  description: z.string().max(2000).optional().default(""),
  niche: z.string().max(100),
  price: z.number().positive(),
  is_lifetime: z.boolean().optional().default(false),
  image_url: z.string().url().optional(),
  badge: z.string().max(50).optional().default(""),
  features: z.array(z.string()).optional().default([]),
  products_included: z.number().int().min(0).optional().default(0),
  status: z.enum(["active", "draft"]).optional().default("draft"),
  pack_data: z.record(z.unknown()).optional().default({}),
  suppliers: z.array(z.object({
    name: z.string(), website: z.string(), contact_email: z.string().email().optional(), description: z.string(),
  })).optional().default([]),
  resources: z.array(z.object({
    name: z.string(), url: z.string(), type: z.enum(["pdf", "doc", "spreadsheet", "image", "template", "link"]), description: z.string(),
  })).optional().default([]),
});

export const updatePackSchema = createPackSchema.partial();
