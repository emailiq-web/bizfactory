import { z } from "zod";

/**
 * Le client ne choisit ni le prix, ni la devise, ni les URLs de retour, ni la
 * durée d'essai, ni les métadonnées de droits. Il désigne uniquement un plan
 * ou un produit du catalogue serveur.
 */
export const createCheckoutSchema = z.object({
  plan: z.enum(["starter", "pro", "enterprise"]),
  billing: z.enum(["monthly", "yearly"]).optional().default("monthly"),
});

export const createPaymentIntentSchema = z.object({
  flow: z.enum(["early_access", "plan", "pack"]),
  productId: z.string().min(1).max(64).regex(/^[a-z0-9_]+$/),
});

export const buyPackSchema = z.object({
  packId: z.enum(["pack_fashion", "pack_tech", "pack_wellness", "pack_home"]),
  // Le pack n'est délivré qu'après vérification serveur d'un PaymentIntent
  // Stripe `succeeded` lié à cet utilisateur. Ni prix ni nom ne sont acceptés.
  paymentIntentId: z.string().min(1).max(200),
});
