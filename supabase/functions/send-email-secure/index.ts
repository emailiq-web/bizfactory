/**
 * Edge Function — envoi d'email authentifié, canonique.
 *
 * Le client envoie UNIQUEMENT `{ operation }` (liste blanche). Destinataire,
 * objet et HTML sont résolus et rendus côté serveur (voir _shared/emailTemplates.ts).
 * Les anciens champs `to` / `subject` / `html` / `body` sont rejetés : cette
 * fonction n'est plus un relais d'envoi arbitraire.
 *
 * NOTE : la désactivation live d'une fonction reste une action manuelle
 * (dashboard Supabase ou `supabase functions delete <nom>`). Ce durcissement
 * conserve volontairement `send-email` et `send-email-secure` dans le
 * déploiement pour qu'aucun ancien endpoint ne serve l'ancien code vulnérable.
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
