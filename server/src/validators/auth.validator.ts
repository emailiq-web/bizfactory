import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(6, "Mot de passe trop court"),
  captchaToken: z.string().optional(),
});

export const registerSchema = z.object({
  email: z.string().email("Email invalide"),
  name: z.string().min(2, "Nom trop court").max(100),
  password: z.string().min(6, "Mot de passe trop court"),
  captchaToken: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Email invalide"),
});
