/**
 * Edge Function — alias de compatibilité de `send-email-secure`.
 *
 * Anciennement sans authentification ni quota : n'importe qui pouvait
 * utiliser la clé Resend comme relais d'envoi. Désormais : JWT vérifié,
 * opération validée contre une liste blanche, destinataire/objet/HTML rendus
 * côté serveur uniquement, quota par utilisateur, erreurs génériques.
 *
 * NOTE : la désactivation live reste manuelle (dashboard Supabase / CLI).
 * On conserve cette fonction dans le déploiement pour remplacer l'ancien code
 * partout où l'ancien endpoint serait encore appelé.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient, enforceRateLimit, errorResponse, handleOptions,
  isAdminProfile, jsonResponse, parseBody, requireMethod, requireUser,
} from "../_shared/security.ts";
import { EMAIL_OPERATIONS, selectEmailTemplate } from "../_shared/emailTemplates.ts";
import { sendConfiguredEmail } from "../_shared/emailDelivery.ts";

const bodySchema = z.object({ operation: z.enum([...EMAIL_OPERATIONS]) }).strict();

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, email, emailConfirmedAt, supabase } = await requireUser(req);
    const { operation } = await parseBody(req, bodySchema);
    await enforceRateLimit(createServiceClient(), userId, "email");

    const isAdmin = operation === "admin_license_alert"
      ? await isAdminProfile(supabase, userId)
      : false;
    const message = selectEmailTemplate(operation, {
      email,
      userId,
      isAdmin,
      emailConfirmed: Boolean(emailConfirmedAt),
    });
    // Une clé déterministe par jour évite les doublons lors d'un rechargement
    // de page, sans jamais dépendre d'un champ libre fourni par le navigateur.
    const idempotencyKey = `bf-${operation}-${userId}-${new Date().toISOString().slice(0, 10)}`;
    const result = await sendConfiguredEmail(operation, message, idempotencyKey);

    return jsonResponse({ success: true, ...(result.mock ? { mock: true } : {}) });
  } catch (error) {
    return errorResponse(error);
  }
});
