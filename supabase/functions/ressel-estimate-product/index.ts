/** Analyse une photo produit et renvoie une fourchette de prix indicative. */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  assertQuotaAvailable, consumeQuota, createServiceClient, enforceRateLimit,
  errorResponse, handleOptions, HttpError, jsonResponse, parseBody, requireMethod,
  requireUser, resolvePlan,
} from "../_shared/security.ts";

const bodySchema = z.object({
  imageDataUrl: z.string().max(2_200_000),
  condition: z.enum(["new", "very_good", "good", "fair"]),
}).strict();

const resultSchema = z.object({
  productName: z.string().min(1).max(120),
  lowPriceCents: z.number().int().min(100).max(1_000_000),
  highPriceCents: z.number().int().min(100).max(1_000_000),
  confidence: z.number().int().min(0).max(100),
  explanation: z.string().min(1).max(500),
  tips: z.array(z.string().min(1).max(180)).max(4),
});

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, supabase } = await requireUser(req);
    const input = await parseBody(req, bodySchema);

    const imageMatch = input.imageDataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!imageMatch || imageMatch[2].length > 2_100_000) {
      throw new HttpError(400, "invalid_image", "Image invalide ou trop volumineuse");
    }

    const service = createServiceClient();
    await enforceRateLimit(service, userId, "ressel-estimate");
    const plan = await resolvePlan(supabase, userId);
    await assertQuotaAvailable(service, userId, plan);

    const apiKey = Deno.env.get("OPENAI_API_KEY") || "";
    if (!apiKey) {
      return jsonResponse({ error: { code: "not_configured", message: "IA indisponible" } }, 503);
    }

    const conditionLabels: Record<string, string> = {
      new: "neuf", very_good: "très bon état", good: "bon état", fair: "état correct avec traces d’usage",
    };
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini",
        messages: [
          { role: "system", content: "Tu aides à préparer une revente d'occasion. Identifie seulement ce qui est visible. Donne une fourchette prudente en euros, sans prétendre consulter des annonces récentes ni garantir une vente. Si le modèle exact est illisible, reste générique et baisse la confiance. Réponds en JSON strict avec productName, lowPriceCents, highPriceCents, confidence (0-100), explanation (français, max 500 caractères) et tips (0 à 4 conseils courts). Les prix sont des centimes d'euro. La fourchette doit correspondre à l'état indiqué." },
          { role: "user", content: [
            { type: "text", text: `Analyse ce produit. État déclaré : ${conditionLabels[input.condition]}. Estime une fourchette indicative de revente d'occasion en EUR.` },
            { type: "image_url", image_url: { url: input.imageDataUrl, detail: "low" } },
          ] },
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_tokens: 450,
      }),
    });

    if (!response.ok) {
      console.error("[ressel-estimate-product] OpenAI error", response.status);
      return jsonResponse({ error: { code: "ai_error", message: "Analyse indisponible, réessayez plus tard" } }, 502);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return jsonResponse({ error: { code: "ai_error", message: "Réponse IA invalide" } }, 502);
    }

    let parsed: unknown;
    try { parsed = JSON.parse(content); } catch {
      return jsonResponse({ error: { code: "ai_error", message: "Réponse IA invalide" } }, 502);
    }
    const result = resultSchema.safeParse(parsed);
    if (!result.success || result.data.highPriceCents < result.data.lowPriceCents) {
      return jsonResponse({ error: { code: "ai_error", message: "Estimation invalide, réessayez" } }, 502);
    }

    await consumeQuota(service, userId, plan, "ai");
    return jsonResponse(result.data);
  } catch (error) {
    return errorResponse(error);
  }
});
