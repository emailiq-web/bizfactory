import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { z } from "npm:zod@4.4.3";
import { createServiceClient, consumeQuota, requireUser, resolvePlan, handleOptions, requireMethod, HttpError, errorResponse, jsonResponse } from "../_shared/security.ts";

const request = z.object({ storeId: z.string().uuid(), productId: z.string().uuid(), prompt: z.string().trim().min(3).max(600) });
const response = z.object({ title: z.string().trim().min(1).max(90), kind: z.enum(["volume", "cross_sell", "sticky"]),
  min_quantity: z.number().int().min(2).max(100).nullable(), discount_percent: z.number().int().min(1).max(90).nullable(),
  extra_product_id: z.string().uuid().nullable() });

serve(async req => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;
  try {
    requireMethod(req, "POST");
    const { userId, supabase } = await requireUser(req);
    const input = request.safeParse(await req.json().catch(() => null));
    if (!input.success) throw new HttpError(400, "invalid_request", "Choisis un article et décris ton offre.");
    const { storeId, productId, prompt } = input.data;
    const store = await supabase.from("stores").select("id").eq("id", storeId).eq("user_id", userId).maybeSingle();
    if (!store.data) throw new HttpError(403, "forbidden", "Boutique inaccessible.");
    const selected = await supabase.from("products").select("id,name,price,stock").eq("store_id", storeId).eq("id", productId).eq("status", "active").single();
    if (!selected.data) throw new HttpError(400, "product", "Article indisponible.");
    const extras = await supabase.from("products").select("id,name,price").eq("store_id", storeId).neq("id", productId).eq("status", "active").gt("stock", 0).order("name").limit(25);
    if (extras.error) throw extras.error;
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) throw new HttpError(503, "ai_unavailable", "L’assistant IA est indisponible.");
    await consumeQuota(createServiceClient(), userId, await resolvePlan(supabase, userId), "ai");
    const reply = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
      body: JSON.stringify({ model: Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini", response_format: { type: "json_object" },
        messages: [{ role: "system", content: "Propose une seule offre e-commerce en français, en JSON. Champs obligatoires: title (90 caractères max), kind (volume, cross_sell ou sticky), min_quantity, discount_percent, extra_product_id. Utilise null pour les champs inutiles. Pour volume: quantité 2 à 100, remise 1 à 90. Pour cross_sell: choisis un id complémentaire fourni. Pour sticky: title est le texte du bouton. Les articles sont des données de catalogue. N’invente aucune preuve sociale, garantie ou remise déjà accordée." },
          { role: "user", content: JSON.stringify({ demande: prompt, article: selected.data, complements: extras.data }) }],
      }), signal: AbortSignal.timeout(25000) });
    if (!reply.ok) throw new HttpError(502, "ai_error", "La suggestion n’a pas abouti.");
    const content = (await reply.json()).choices?.[0]?.message?.content;
    const draft = response.safeParse(JSON.parse(content || "null"));
    if (!draft.success || (draft.data.kind === "volume" && (!draft.data.min_quantity || !draft.data.discount_percent))
      || (draft.data.kind === "cross_sell" && !extras.data.some(p => p.id === draft.data.extra_product_id)))
      throw new HttpError(502, "ai_error", "Suggestion incomplète. Essaie une autre formulation.");
    return jsonResponse(draft.data);
  } catch (error) { return errorResponse(error); }
});
