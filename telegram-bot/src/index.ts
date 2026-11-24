import { Api } from "telegram/tl";
import { TelegramClient } from "telegram";
import { NewMessage } from "telegram/events";
import { getClient, disconnectClient } from "./client";
import { config } from "./config";
import { parseMessage, warmupOllama } from "./parser";
import { saveProduct, getLastMessageId, updateLastScrapedId, getChannels } from "./storage";
import { downloadPhoto, ensureBucket } from "./media";
import { handleCommand } from "./commands";
import type { ScrapedProduct } from "./types";

const processedIds = new Set<string>();

async function processMessage(
  client: TelegramClient,
  channelUsername: string,
  msg: Api.Message
): Promise<void> {
  const msgId = msg.id;
  const dedupKey = `${channelUsername}_${msgId}`;
  if (processedIds.has(dedupKey)) return;
  processedIds.add(dedupKey);
  if (processedIds.size > 10000) processedIds.clear();

  const text = msg.message || "";
  if (!text.trim() && !msg.media) return;

  const images: string[] = [];
  if (msg.media instanceof Api.MessageMediaPhoto || msg.media instanceof Api.MessageMediaDocument) {
    try {
      const url = await downloadPhoto(client, msg, `${channelUsername}_${msgId}`);
      if (url) images.push(url);
    } catch {
      // Le téléchargement d'une photo a échoué : on continue avec le texte seul.
    }
  }

  console.log(`[+] @${channelUsername} msg ${msgId}: "${text.slice(0, 80)}..."`);

  const parsed = await parseMessage(text, images);
  if ("skip" in parsed && parsed.skip) return;

  const p = parsed as Exclude<typeof parsed, { skip: true }>;
  const product: ScrapedProduct = {
    id: `tg_${channelUsername}_${msgId}`,
    source_channel: `@${channelUsername}`,
    source_message_id: msgId,
    source_url: `https://t.me/${channelUsername}/${msgId}`,
    scraped_at: new Date().toISOString(),
    brand: p.brand || "inconnu",
    model: p.model || "",
    category: p.category || "",
    price: p.price || 0,
    currency: p.currency || "EUR",
    best_offer: p.best_offer ?? null,
    condition: (p.condition as ScrapedProduct["condition"]) || "bon état",
    authenticity: (p.authenticity as ScrapedProduct["authenticity"]) || "incertain",
    description: p.description || text.slice(0, 500),
    raw_text: text,
    images,
    seller_username: (msg as any).author?.username || undefined,
    size: p.size,
    location: p.location,
    tags: p.tags || [],
  };

  const ok = await saveProduct(product);
  console.log(`  ↳ ${ok ? "✓ saved" : "✗ failed"} (${product.authenticity}, ${product.price}€)`);
  await updateLastScrapedId(channelUsername, msgId);
}

async function main() {
  const client = await getClient();
  const me = await client.getMe();
  const myId = me.id.toString();
  console.log(`[bot] Connected as @${me.username || me.firstName} (ID: ${myId})`);
  console.log(`[bot] Commands: send messages to your Saved Messages\n`);

  await ensureBucket().catch(() => {});
  warmupOllama(); // Preload model in background

  const channels = await getChannels();
  if (channels.length === 0) {
    console.warn("[bot] No channels configured. Send /add @channel in Saved Messages.");
  }

  const lastIds: Record<string, number> = {};
  for (const ch of channels) {
    lastIds[ch.username] = Math.max(ch.last_scraped_id || 0, await getLastMessageId(ch.username));
    console.log(`[bot] @${ch.username}: last scraped ID ${lastIds[ch.username]}`);
  }

  // Listen for commands from any chat
  client.addEventHandler(async (event) => {
    const msg = event.message;
    if (!msg || !msg.message) return;
    if (!msg.message.startsWith("/")) return;
    console.log(`[cmd] received from peer ${msg.chatId}: "${msg.message}"`);
    try {
      const response = await handleCommand(client, msg.message, true);
      console.log(`[cmd] result: ${response}`);
      if (response !== null) {
        await msg.reply({ message: response });
        console.log(`[cmd] sent response`);
      }
    } catch (cmdErr) {
      console.error(`[cmd] ERROR:`, cmdErr);
    }
  }, new NewMessage({}));

  // Poll channels for new messages
  async function pollChannels(): Promise<void> {
    try {
      const freshChannels = await getChannels();
      channels.length = 0;
      channels.push(...freshChannels);

      const currentChannels = channels.filter((ch) => ch.enabled);
      for (const ch of currentChannels) {
        try {
          let channel: Api.Channel;
          try {
            const entity = await client.getEntity(ch.username);
            if (!(entity instanceof Api.Channel)) continue;
            channel = entity;
          } catch {
            continue;
          }

          const lastId = Math.max(ch.last_scraped_id || 0, await getLastMessageId(ch.username));
          const messages = await client.getMessages(channel, {
            limit: config.scrapeLimit,
            minId: lastId > 0 ? lastId : undefined,
          });

          for (const msg of messages.reverse()) {
            if (msg.id <= lastId) continue;
            await processMessage(client, ch.username, msg);
            lastIds[ch.username] = msg.id;
          }
        } catch (e) {
          console.error(`[poll] Error processing @${ch.username}:`, (e as any)?.message || e);
        }
      }
    } catch (e) {
      console.error("[poll] Error:", e);
    }

    setTimeout(pollChannels, config.pollIntervalMs);
  }

  pollChannels();
  console.log("[bot] Listening for commands via event handler...");
}

main().catch((err) => {
  console.error("[bot] Fatal:", err);
  process.exit(1);
});

process.on("SIGINT", async () => {
  console.log("\n[bot] Shutting down...");
  await disconnectClient();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n[bot] Shutting down...");
  await disconnectClient();
  process.exit(0);
});
