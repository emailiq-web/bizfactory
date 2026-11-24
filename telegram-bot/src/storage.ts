import { createClient } from "@supabase/supabase-js";
import { config } from "./config";
import type { ScrapedProduct } from "./types";

const supabase = createClient(config.supabaseUrl, config.supabaseServiceKey);
const TABLE = "scraped_products";
const CHANNELS_TABLE = "bot_channels";

// ── Scraped Products ──

export async function saveProduct(product: ScrapedProduct): Promise<boolean> {
  const { error } = await supabase.from(TABLE).upsert(product, {
    onConflict: "source_channel, source_message_id",
    ignoreDuplicates: false,
  });
  if (error) {
    console.error("[storage] upsert error:", error.message);
    return false;
  }
  return true;
}

export async function getLastMessageId(channelUsername: string): Promise<number> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("source_message_id")
    .eq("source_channel", `@${channelUsername}`)
    .order("source_message_id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return 0;
  return data?.source_message_id ?? 0;
}

export async function getProductCount(channelUsername?: string): Promise<number> {
  let query = supabase.from(TABLE).select("*", { count: "exact", head: true });
  if (channelUsername) query = query.eq("source_channel", `@${channelUsername}`);
  const { count, error } = await query;
  if (error) return 0;
  return count || 0;
}

export async function getAuthenticProductCount(): Promise<number> {
  const { count, error } = await supabase
    .from(TABLE)
    .select("*", { count: "exact", head: true })
    .eq("authenticity", "authentique");
  if (error) return 0;
  return count || 0;
}

// ── Channel Management ──

export interface BotChannel {
  id: string;
  username: string;
  title: string | null;
  enabled: boolean;
  created_at: string;
  last_scraped_id: number;
}

export async function getChannels(): Promise<BotChannel[]> {
  try {
    const { data, error } = await supabase
      .from(CHANNELS_TABLE)
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []) as BotChannel[];
  } catch (e) {
    console.warn("[storage] getChannels error:", e);
    // Fallback: return the single channel from env if table doesn't exist
    if (config.channelUsername) {
      return [{
        id: "env_default",
        username: config.channelUsername,
        title: config.channelUsername,
        enabled: true,
        created_at: new Date().toISOString(),
        last_scraped_id: 0,
      }];
    }
    return [];
  }
}

export async function addChannel(username: string, title?: string): Promise<boolean> {
  const clean = username.replace("@", "");
  const { error } = await supabase.from(CHANNELS_TABLE).upsert({
    username: clean,
    title: title || clean,
    enabled: true,
    last_scraped_id: 0,
  }, { onConflict: "username" });
  if (error) {
    console.error("[storage] addChannel error:", error.message);
    return false;
  }
  return true;
}

export async function removeChannel(username: string): Promise<boolean> {
  const clean = username.replace("@", "");
  const { error } = await supabase
    .from(CHANNELS_TABLE)
    .delete()
    .eq("username", clean);
  if (error) {
    console.error("[storage] removeChannel error:", error.message);
    return false;
  }
  return true;
}

export async function updateLastScrapedId(username: string, messageId: number): Promise<void> {
  const clean = username.replace("@", "");
  await supabase
    .from(CHANNELS_TABLE)
    .update({ last_scraped_id: messageId })
    .eq("username", clean);
}
