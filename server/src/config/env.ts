import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(3001),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_ANON_KEY: z.string().min(1),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  /** Origine publique canonique : les URLs de retour Stripe ne viennent jamais du client. */
  PUBLIC_APP_URL: z.string().url().default("https://bizfactory.fr"),
  /** Price IDs Stripe (liste blanche serveur). Jamais fournis par le navigateur. */
  STRIPE_STARTER_PRICE_ID: z.string().optional(),
  STRIPE_PRO_PRICE_ID: z.string().optional(),
  STRIPE_ENTERPRISE_PRICE_ID: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default("claude-3-7-sonnet-20250219"),
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_MODEL: z.string().default("deepseek-chat"),
  DEEPSEEK_BASE_URL: z.string().default("https://api.deepseek.com/v1"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default("llama-3.1-8b-instant"),
  GROQ_BASE_URL: z.string().default("https://api.groq.com/openai/v1"),
  AI_PROVIDER: z.enum(["openai", "anthropic", "deepseek", "groq", "auto"]).default("auto"),
  RESEND_API_KEY: z.string().optional(),
  /** Expéditeur vérifié : aucun repli vers une adresse non vérifiée. */
  FROM_EMAIL: z.string().optional(),
  /** Destinataire des alertes admin (adresse autorisée par l'opérateur). */
  ADMIN_NOTIFICATION_EMAIL: z.string().optional(),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  VERCEL_TOKEN: z.string().optional(),
  VERCEL_TEAM_ID: z.string().optional(),
  E2B_API_KEY: z.string().optional(),
  RAPIDAPI_KEY: z.string().optional(),
  PLAUSIBLE_DOMAIN: z.string().optional(),
  SHOPS_DIR: z.string().default("shops"),
  ROOT_DOMAIN: z.string().default("bizfactory.fr"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("❌ Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
