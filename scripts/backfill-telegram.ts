/**
 * One-time backfill script: fetch recent messages from channel history.
 *
 * Usage: npx tsx scripts/backfill-telegram.ts
 *
 * Needs env vars (from telegram-bot/.env or root .env):
 *   BOT_TOKEN, CHANNEL_USERNAME, OPENAI_API_KEY,
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import "dotenv/config";
import { Bot } from "grammy";
import { parseMessage } from "../telegram-bot/src/parser.js";
import { saveProduct, getLastMessageId } from "../telegram-bot/src/storage.js";
import type { ScrapedProduct } from "../telegram-bot/src/types.js";

async function main() {
  const token = process.env.BOT_TOKEN;
  const channel = process.env.CHANNEL_USERNAME;
  if (!token || !channel) {
    console.error("Missing BOT_TOKEN or CHANNEL_USERNAME");
    process.exit(1);
  }

  const bot = new Bot(token);
  const lastId = await getLastMessageId();
  console.log(`[backfill] Starting from message ID ${lastId}`);

  let offset = lastId > 0 ? lastId + 1 : 0;
  let processed = 0;

  while (true) {
    try {
      const updates = await bot.api.getUpdates({
        offset,
        limit: 100,
        timeout: 30,
        allowed_updates: ["message"],
      });

      if (updates.length === 0) break;

      for (const update of updates) {
        offset = update.update_id + 1;
        const msg = update.message;
        if (!msg) continue;

        if (msg.chat.username?.toLowerCase() !== channel.replace("@", "").toLowerCase()) continue;

        const messageId = msg.message_id;
        if (messageId <= lastId) continue;

        const text = msg.text || msg.caption || "";
        const images: string[] = [];
        if (msg.photo) {
          const best = msg.photo.reduce((a, b) =>
            a.width * a.height > b.width * b.height ? a : b
          );
          const file = await bot.api.getFile(best.file_id);
          images.push(`https://api.telegram.org/file/bot${token}/${file.file_path}`);
        }

        const parsed = await parseMessage(text, images.length);
        if ("skip" in parsed) {
          console.log(`  [${messageId}] skipped`);
          continue;
        }

        const product: ScrapedProduct = {
          id: `tg_${channel.replace("@", "")}_${messageId}`,
          source_channel: channel,
          source_message_id: messageId,
          source_url: `https://t.me/${channel.replace("@", "")}/${messageId}`,
          scraped_at: new Date().toISOString(),
          brand: parsed.brand || "inconnu",
          model: parsed.model || "",
          category: parsed.category || "",
          price: parsed.price || 0,
          currency: parsed.currency || "EUR",
          best_offer: parsed.best_offer,
          condition: (parsed.condition as ScrapedProduct["condition"]) || "bon état",
          authenticity: (parsed.authenticity as ScrapedProduct["authenticity"]) || "incertain",
          description: parsed.description || text.slice(0, 500),
          raw_text: text,
          images,
          size: parsed.size,
          location: parsed.location,
          tags: parsed.tags || [],
        };

        await saveProduct(product);
        processed++;
        console.log(`  [${messageId}] ✓ ${product.brand} ${product.price}€ (${product.authenticity})`);
      }
    } catch (err) {
      console.error("[backfill] Error, waiting 5s...", err);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }

  console.log(`\n[backfill] Done. Processed ${processed} messages.`);
}

main().catch(console.error);
