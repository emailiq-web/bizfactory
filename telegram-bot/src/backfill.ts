/**
 * One-time backfill: scrape ALL historical messages from a channel.
 *
 * Run: npx tsx src/backfill.ts
 *
 * Needs .env configured (same as main bot).
 */
import "dotenv/config";
import { Api } from "telegram/tl";
import { getClient, disconnectClient } from "./client";
import { config } from "./config";
import { parseMessage } from "./parser";
import { saveProduct } from "./storage";
import { downloadPhoto } from "./media";
import type { ScrapedProduct } from "./types";

async function main() {
  const client = await getClient();

  let channel: Api.Channel;
  try {
    const entity = await client.getEntity(config.channelUsername);
    if (!(entity instanceof Api.Channel)) {
      console.error("Not a channel");
      process.exit(1);
    }
    channel = entity;
    console.log(`[backfill] Channel: "${channel.title}"`);
  } catch {
    console.error(`Cannot access @${config.channelUsername}`);
    process.exit(1);
  }

  const targetUsername = config.channelUsername;
  let total = 0;
  let offsetId = 0;

  while (true) {
    console.log(`[backfill] Fetching messages before ${offsetId || "latest"}...`);
    const messages = await client.getMessages(channel, {
      limit: 100,
      offsetId: offsetId || undefined,
    });

    if (messages.length === 0) break;

    for (const msg of messages) {
      const text = msg.message || "";
      if (!text.trim() && !msg.media) continue;

      const images: string[] = [];
      if (msg.media instanceof Api.MessageMediaPhoto || msg.media instanceof Api.MessageMediaDocument) {
        try {
          const url = await downloadPhoto(client, msg, `backfill_${targetUsername}_${msg.id}`);
          if (url) images.push(url);
        } catch {
          // Le téléchargement d'une photo a échoué : on continue avec le texte seul.
        }
      }

      const parsed = await parseMessage(text, images);
      if ("skip" in parsed) {
        console.log(`  [${msg.id}] skipped`);
        continue;
      }

      const product: ScrapedProduct = {
        id: `tg_${targetUsername}_${msg.id}`,
        source_channel: `@${targetUsername}`,
        source_message_id: msg.id,
        source_url: `https://t.me/${targetUsername}/${msg.id}`,
        scraped_at: new Date().toISOString(),
        brand: parsed.brand || "inconnu",
        model: parsed.model || "",
        category: parsed.category || "",
        price: parsed.price || 0,
        currency: parsed.currency || "EUR",
        best_offer: parsed.best_offer ?? null,
        condition: parsed.condition || "bon état",
        authenticity: (parsed.authenticity as ScrapedProduct["authenticity"]) || "incertain",
        description: parsed.description || text.slice(0, 500),
        raw_text: text,
        images,
        size: parsed.size,
        location: parsed.location,
        tags: parsed.tags || [],
      };

      await saveProduct(product);
      total++;
      console.log(`  [${msg.id}] ✓ ${product.brand} ${product.price}€ (${product.authenticity})`);
    }

    // Move to older messages
    const oldest = messages[messages.length - 1];
    if (!oldest || offsetId === oldest.id) break;
    offsetId = oldest.id;

    console.log(`[backfill] Progress: ${total} products saved\n`);
  }

  console.log(`[backfill] Done! ${total} products saved.`);
  await disconnectClient();
}

main().catch(console.error);
