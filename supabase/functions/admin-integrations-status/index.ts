import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import {
  errorResponse, handleOptions, HttpError, isAdminProfile, jsonResponse,
  requireMethod, requireUser,
} from "../_shared/security.ts";

function hasSecret(name: string): boolean {
  return Boolean(Deno.env.get(name)?.trim());
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, supabase } = await requireUser(req);
    if (!await isAdminProfile(supabase, userId)) {
      throw new HttpError(403, "forbidden", "Accès administrateur requis");
    }

    const configured = (id: string, name: string, description: string, variable: string) => {
      const present = hasSecret(variable);
      return {
        id,
        name,
        description,
        status: present ? "configured" : "missing",
        detail: present ? "Variable secrète présente côté serveur." : "Variable secrète absente côté serveur.",
      };
    };

    return jsonResponse({
      checkedAt: new Date().toISOString(),
      integrations: [
        {
          id: "supabase",
          name: "Supabase",
          description: "Base de données et authentification",
          status: "verified",
          detail: "La session administrateur et la lecture du profil répondent.",
        },
        configured("stripe", "Stripe", "Paiements et facturation", "STRIPE_SECRET_KEY"),
        configured("openai", "OpenAI", "Fonctions IA", "OPENAI_API_KEY"),
        configured("e2b", "E2B", "Environnements de code isolés", "E2B_API_KEY"),
        configured("resend", "Resend", "Emails transactionnels", "RESEND_API_KEY"),
        configured("webhooks", "Webhook Stripe", "Réception des événements Stripe", "STRIPE_WEBHOOK_SECRET"),
      ],
    });
  } catch (error) {
    return errorResponse(error);
  }
});
