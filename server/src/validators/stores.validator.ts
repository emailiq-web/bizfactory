import { z } from "zod";

export const createStoreSchema = z.object({
  name: z.string().min(2).max(100),
  tagline: z.string().max(200).optional().default(""),
  niche: z.string().max(100).optional().default(""),
  description: z.string().max(2000).optional().default(""),
  logo_concept: z.string().max(500).optional().default(""),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#6366f1"),
  secondary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#8b5cf6"),
  font_style: z.string().max(50).optional().default("Inter"),
  subdomain: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/),
  pricing_strategy: z.string().max(500).optional().default(""),
  target_audience: z.string().max(500).optional().default(""),
  currency: z.string().max(3).optional(),
  country: z.string().max(100).optional(),
});

export const updateStoreSchema = createStoreSchema.partial();
