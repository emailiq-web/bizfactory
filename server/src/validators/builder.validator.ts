import { z } from "zod";

export const generateStoreSchema = z.object({
  niche: z.string().min(2).max(200),
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(2000).optional(),
  tone: z.enum(["professionnel", "fun", "luxe", "minimaliste", "audacieux"]).optional().default("professionnel"),
  target_country: z.string().max(100).optional(),
  language: z.string().max(10).optional().default("fr"),
});

export const generateImageSchema = z.object({
  prompt: z.string().min(1).max(1000),
  n: z.number().int().min(1).max(4).optional().default(1),
  size: z.enum(["256x256", "512x512", "1024x1024"]).optional().default("1024x1024"),
});

export const deployStoreSchema = z.object({
  files: z.record(z.string()),
  projectName: z.string().min(2).max(100),
  framework: z.string().optional().default("vite"),
});
