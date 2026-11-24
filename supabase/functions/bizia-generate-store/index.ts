/**
 * Edge Function — Bizia : génération de boutique.
 * La clé OpenAI reste sur le serveur. JWT vérifié + quota avant tout appel payant.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  consumeQuota, createServiceClient, errorResponse, handleOptions,
  jsonResponse, parseBody, requireMethod, requireUser, resolvePlan,
} from "../_shared/security.ts";

const bodySchema = z.object({ prompt: z.string().min(3).max(2000) });

const SYSTEM_PROMPT = `You are an expert e-commerce strategist and product curator.
Generate a complete online store with products based on the user's description.
Return ONLY valid JSON with this exact structure:
{
  "storeName": "string",
  "tagline": "string",
  "description": "string",
  "logoConcept": "string",
  "primaryColor": "hex color",
  "secondaryColor": "hex color",
  "fontStyle": "Inter | Space Grotesk",
  "pricingStrategy": "string",
  "targetAudience": "string",
  "products": [
    { "name": "string", "description": "string", "price": number, "category": "string", "tags": ["string"] }
  ]
}
Generate 5-8 products. Prices in EUR. Use realistic data.`;

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, supabase } = await requireUser(req);
    const { prompt } = await parseBody(req, bodySchema);
    const plan = await resolvePlan(supabase, userId);
    await consumeQuota(createServiceClient(), userId, plan, "ai");

    const apiKey = Deno.env.get("OPENAI_API_KEY") || "";
    if (!apiKey) {
      return jsonResponse({ error: { code: "not_configured", message: "IA indisponible" } }, 503);
    }
    const model = Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini";

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Generate a store for: ${prompt}` },
        ],
        temperature: 0.7,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      console.error("[bizia-generate-store] OpenAI error", response.status);
      return jsonResponse({ error: { code: "ai_error", message: "Génération indisponible" } }, 502);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return jsonResponse({ error: { code: "ai_error", message: "Réponse IA invalide" } }, 502);
    }

    try {
      return jsonResponse({ store: JSON.parse(content.replace(/```json|```/g, "").trim()), model });
    } catch {
      return jsonResponse({ error: { code: "ai_error", message: "Réponse IA invalide" } }, 502);
    }
  } catch (error) {
    return errorResponse(error);
  }
});
