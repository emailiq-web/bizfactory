import { createClient } from "@supabase/supabase-js";
import { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { config } from "./config";

const supabase = createClient(config.supabaseUrl, config.supabaseServiceKey);
const BUCKET = "scraped-images";

export async function ensureBucket(): Promise<void> {
  const { data: buckets } = await supabase.storage.listBuckets();
  if (!buckets?.find((b) => b.name === BUCKET)) {
    await supabase.storage.createBucket(BUCKET, {
      public: true,
    });
    console.log("[media] Created bucket:", BUCKET);
  }
}

export async function downloadPhoto(
  client: TelegramClient,
  msg: Api.Message,
  name: string
): Promise<string | null> {
  if (!msg.media) return null;
  try {
    const buffer = await client.downloadMedia(msg.media, {});
    if (!buffer || !(buffer instanceof Buffer)) return null;

    const key = `telegram/${name}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(key, buffer, {
      contentType: "image/jpeg",
      upsert: true,
    });
    if (error) {
      console.warn(`[media] upload error:`, error.message);
      return null;
    }

    const { data: pubData } = supabase.storage.from(BUCKET).getPublicUrl(key);
    return pubData?.publicUrl || null;
  } catch (e) {
    console.warn(`[media] downloadPhoto error:`, e);
    return null;
  }
}
