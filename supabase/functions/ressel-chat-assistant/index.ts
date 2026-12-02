import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import {
  assertQuotaAvailable, consumeQuota, createServiceClient, enforceRateLimit,
  errorResponse, handleOptions, HttpError, jsonResponse, parseBody, requireMethod,
  requireUser, resolvePlan,
} from "../_shared/security.ts";

const bodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(4_000),
  }).strict()).min(1).max(12),
}).strict();

const SYSTEM_PROMPT = `Tu es l'assistant IA intégré à Ressel, un outil de gestion pour revendeurs. Réponds en français, clairement et de façon pratique. Tu peux aider à organiser un stock, préparer une fiche, réfléchir à une stratégie de prix ou expliquer une fonction du tableau de bord. Tu ne vois pas les données privées du marchand sauf si elles figurent dans la conversation : ne prétends jamais avoir lu ses commandes, son stock ou ses comptes. N'invente pas de frais, de règles de plateforme, de délais, de politiques de retour, ni de prix de marché actuels. Pour une question dépendant d'informations absentes, demande les détails ou invite à vérifier la source officielle. Ne garantis jamais de résultat financier. Réponse courte, sans prétendre qu'une action a été faite.`;

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId, supabase } = await requireUser(req);
    const { messages } = await parseBody(req, bodySchema);
    if (messages[messages.length - 1]?.role !== "user") {
      throw new HttpError(400, "validation_error", "Le dernier message doit être une question");
    }

    const service = createServiceClient();
    await enforceRateLimit(service, userId, "ressel-chat");
    const plan = await resolvePlan(supabase, userId);
    await assertQuotaAvailable(service, userId, plan);

    const apiKey = Deno.env.get("OPENAI_API_KEY") || "";
    if (!apiKey) return jsonResponse({ error: { code: "not_configured", message: "Assistant IA indisponible" } }, 503);

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages.map((message) => ({ role: message.role, content: message.content }))],
        temperature: 0.4,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      console.error("[ressel-chat-assistant] OpenAI error", response.status);
      return jsonResponse({ error: { code: "ai_error", message: "Réponse indisponible, réessayez plus tard" } }, 502);
    }
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return jsonResponse({ error: { code: "ai_error", message: "Réponse IA invalide" } }, 502);
    }
    await consumeQuota(service, userId, plan, "ai");
    return jsonResponse({ text: text.trim() });
  } catch (error) {
    return errorResponse(error);
  }
});
