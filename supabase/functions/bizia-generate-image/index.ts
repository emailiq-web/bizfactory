/** Edge Function — génération d'image : clé OpenAI serveur, JWT + quota. */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  consumeQuota, createServiceClient, errorResponse, handleOptions,
  jsonResponse, parseBody, requireMethod, requireUser, resolvePlan,
} from "../_shared/security.ts";

const bodySchema = z.object({ prompt: z.string().min(1).max(1000) });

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

    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: "dall-e-3", prompt, n: 1, size: "1024x1024" }),
    });

    if (!response.ok) {
      console.error("[bizia-generate-image] OpenAI error", response.status);
      return jsonResponse({ error: { code: "ai_error", message: "Génération indisponible" } }, 502);
    }

    const data = await response.json();
    const urls = Array.isArray(data.data) ? data.data.map((d: { url?: string }) => d.url).filter(Boolean) : [];
    return jsonResponse({ urls });
  } catch (error) {
    return errorResponse(error);
  }
});
