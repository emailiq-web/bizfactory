/**
 * Edge Function — Bizia (Ressel)
 *
 * Génère un BROUILLON de fiche produit côté serveur. La clé OpenAI ne quitte
 * jamais le serveur : le client envoie uniquement les données produit et son
 * jeton Supabase (JWT), vérifié avant tout appel facturé.
 *
 * Sécurité alignée sur bizia-generate-store : requireUser + rate limit +
 * quota mensuel via consume_quota_credit, plan lu côté serveur (statut et
 * période en cours). Réponse : { text, model, draft: true } — jamais de
 * publication automatique.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  consumeQuota, createServiceClient, enforceRateLimit, errorResponse,
  handleOptions, HttpError, jsonResponse, parseBody, requireMethod,
  requireUser, resolvePlan,
} from "../_shared/security.ts";

const bodySchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().min(1).max(4000),
  tone: z.string().max(40).optional(),
});

const SYSTEM_PROMPT = `Tu es Bizia, assistant e-commerce francophone. Tu prépares un brouillon de fiche produit destiné à un marchand qui le relira et le modifiera avant toute publication. Réponds uniquement par le texte de la fiche, en français, sans introduction ni commentaire. Ne prétends jamais qu'une publication a eu lieu.`;

function normalizeTone(tone: unknown): string {
  const allowed: Record<string, string> = {
    professional: "professionnel",
    professionnel: "professionnel",
    casual: "décontracté",
    décontracté: "décontracté",
    persuasive: "persuasif",
    luxe: "luxe",
    luxury: "luxe",
  };
  const key = typeof tone === "string" ? tone.trim().toLowerCase() : "";
  return allowed[key] || "professionnel";
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, supabase } = await requireUser(req);
    const input = await parseBody(req, bodySchema);

    // Limite de débit dédiée + quota IA mensuel du plan réellement actif.
    const service = createServiceClient();
    await enforceRateLimit(service, userId, "ressel-ai");
    const plan = await resolvePlan(supabase, userId);
    await consumeQuota(service, userId, plan, "ai");

    const apiKey = Deno.env.get("OPENAI_API_KEY") || "";
    if (!apiKey) {
      return jsonResponse({ error: { code: "not_configured", message: "IA indisponible" } }, 503);
    }
    const model = Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini";

    const name = input.name.trim();
    const description = input.description.trim();
    if (!name || !description) {
      throw new HttpError(400, "validation_error", "Nom et description requis");
    }
    const tone = normalizeTone(input.tone);
    const userPrompt = `Nom du produit : ${name}\nDescription fournie par le marchand : ${description}\nTon souhaité : ${tone}\nRédige une fiche produit claire et attractive (titre, arguments, bénéfices).`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 800,
      }),
    });

    if (!response.ok) {
      console.error("[ressel-ai-description] OpenAI error", response.status);
      return jsonResponse({ error: { code: "ai_error", message: "Génération indisponible" } }, 502);
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return jsonResponse({ error: { code: "ai_error", message: "Réponse IA invalide" } }, 502);
    }

    // Brouillon uniquement : le marchand relit et décide de toute publication.
    return jsonResponse({ text: text.trim(), model, draft: true });
  } catch (error) {
    return errorResponse(error);
  }
});
