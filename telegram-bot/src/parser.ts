import OpenAI from "openai";
import { config } from "./config";
import type { ParsedMessage } from "./types";

const openai = new OpenAI({ apiKey: config.openaiApiKey });

const SYSTEM_PROMPT = `Tu es un expert en extraction de données pour un bot de revente de vêtements.

Extract the following from the Telegram message. Return ONLY valid JSON.

Fields:
- brand (string): brand name (Nike, Louis Vuitton, etc.) or null
- model (string): product model/name or null
- category (string): category (T-shirt, Sneakers, Veste, Pantalon, Sac, Accessoire, etc.) or null
- price (number): price in EUR (just the number) or null
- currency (string): currency code (EUR, USD, etc.), default "EUR"
- best_offer (number | null): best/lower price if mentioned, or null
- condition (string): "neuf" | "comme neuf" | "très bon état" | "bon état" | "état correct" | "usé" or null
- authenticity (string): Categorize as one of:
  * "authentique" = genuine, retail, legit, authentique, vrai
  * "best replica" = best replica, best quality rep, 1:1, mirror quality
  * "replica" = replica, rep, fake, contrefaçon, copie
  * "faux" = clearly fake, obvious replica, bas de gamme
  * "incertain" = cannot determine
- description (string): a concise 1-2 sentence description in French describing the item
- seller_username (string | null): seller Telegram username if mentioned (@xxx)
- size (string | null): size information (EU 43, M, L, etc.) or null
- location (string | null): city/country or null
- tags (string[]): relevant tags like ["sneakers", "nike", "occasion"]

If the message is not about a product for sale, return { "skip": true }.`;

function parseWithRegex(text: string): ParsedMessage | null {
  const result: any = {};

  const brandMatch = text.match(/🏷\s*Brand\s*:?\s*(\w+(?:\s+\w+)?)/i)
    || text.match(/(?:^|\n)🐼\s*(\w+(?:\s+\w+)?)/)
    || text.match(/Brand\s*:\s*(\w+(?:\s+\w+)?)/i);
  if (brandMatch) result.brand = brandMatch[1].trim();

  const priceMatch = text.match(/(?:USD|€|\$)\s*([\d.]+)/)
    || text.match(/💶\s*Price\s*:?.*?(?:USD|€|\$)\s*([\d.]+)/i)
    || text.match(/Price\s*:?\s*(?:CNY\s*\d+\s*≈\s*)?(?:USD|€|\$)\s*([\d.]+)/i);
  if (priceMatch) result.price = parseFloat(priceMatch[1]);

  const sizeMatch = text.match(/📏\s*Sizes?\s*:?(.+)/i);
  if (sizeMatch) result.size = sizeMatch[1].trim().slice(0, 50);

  const descText = text.replace(/🔗LINK🔗\s*/i, "")
    .replace(/💶.*/g, "")
    .replace(/🏷.*/g, "")
    .replace(/📏.*/g, "")
    .replace(/🎨.*/g, "")
    .replace(/^\s*🐼\s*/, "")
    .replace(/\n+/g, " ")
    .trim();
  if (descText) result.description = descText.slice(0, 200);

  result.authenticity = "incertain";
  result.tags = [];

  return result;
}

async function parseWithOllama(text: string, imageUrls: string[], model: string): Promise<ParsedMessage | { skip: true } | null> {
  try {
    const imageBase64Promises = imageUrls.map(async (url) => {
      const res = await fetch(url);
      const buffer = await res.arrayBuffer();
      return Buffer.from(buffer).toString("base64");
    });
    const images = await Promise.all(imageBase64Promises);

    const prompt = text.trim()
      ? `${text}\n\nReturn ONLY valid JSON with: brand, model, category, price (number), currency, condition, authenticity (authentique/best replica/replica/faux/incertain), description, size, tags.`
      : `Describe this product and return ONLY valid JSON with: brand, model, category, price (number), currency, condition, authenticity (authentique/best replica/replica/faux/incertain), description, size, tags.`;

    const res = await fetch(`${config.ollamaUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        images,
        stream: false,
        options: { temperature: 0.1 },
      }),
      signal: AbortSignal.timeout(config.ollamaTimeoutMs),
    });

    if (!res.ok) {
      console.warn(`[parser] Ollama ${model} error: ${res.status}`);
      return null;
    }

    const data: any = await res.json();
    const content = data.response;
    if (!content) return null;

    return JSON.parse(content) as ParsedMessage;
  } catch (err) {
    console.warn(`[parser] Ollama ${model} exception:`, (err as any)?.message || err);
    return null;
  }
}

export async function warmupOllama(): Promise<void> {
  const models = [config.ollamaFastModel, config.ollamaModel];
  for (const model of [...new Set(models)]) {
    try {
      await fetch(`${config.ollamaUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt: "hello", stream: false }),
        signal: AbortSignal.timeout(config.ollamaTimeoutMs),
      });
      console.log(`[parser] Ollama warmup done for ${model}`);
    } catch {
      console.warn(`[parser] Ollama warmup failed for ${model}`);
    }
  }
}

export async function parseMessage(
  text: string,
  imageUrls: string[]
): Promise<ParsedMessage | { skip: true }> {
  if (!text.trim() && imageUrls.length === 0) return { skip: true };

  // Try OpenAI first
  try {
    const res = await openai.chat.completions.create({
      model: config.openaiModel,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: text.trim() || "(no text, only images)" },
            ...(imageUrls.length > 0
              ? [{ type: "text" as const, text: `(This message has ${imageUrls.length} photo(s))` }]
              : []),
          ],
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 500,
    });

    const content = res.choices[0]?.message?.content;
    if (!content) return { skip: true };

    console.log("[parser] OpenAI succeeded");
    return JSON.parse(content) as ParsedMessage;
  } catch (err) {
    console.error("[parser] OpenAI error:", (err as any)?.message || err);
  }

  // Fallback: Ollama local AI (only for messages with text + images, faster context)
  if (imageUrls.length > 0 && text.trim()) {
    const models = [config.ollamaFastModel, config.ollamaModel];
    for (const model of [...new Set(models)]) {
      console.log(`[parser] Trying Ollama ${model}...`);
      const ollamaResult = await parseWithOllama(text, imageUrls, model);
      if (ollamaResult && !("skip" in ollamaResult) && (ollamaResult as ParsedMessage).brand) {
        console.log(`[parser] Ollama ${model} succeeded`);
        return ollamaResult;
      }
    }
  }

  // Fallback: regex
  const regex = parseWithRegex(text);
  if (regex) {
    console.log("[parser] Regex fallback succeeded");
    return regex;
  }

  console.log("[parser] All fallbacks failed, saving with defaults");
  return { authenticity: "incertain", tags: [] };
}
