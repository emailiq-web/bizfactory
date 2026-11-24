import "dotenv/config";

function required(name: string): string {
  const val = process.env[name];
  if (!val) throw new Error(`Missing required env: ${name}`);
  return val;
}

function requiredNum(name: string): number {
  const val = Number(required(name));
  if (isNaN(val)) throw new Error(`Invalid number for env: ${name}`);
  return val;
}

export const config = {
  apiId: requiredNum("API_ID"),
  apiHash: required("API_HASH"),
  phoneNumber: required("PHONE_NUMBER"),
  sessionString: process.env.SESSION_STRING || "",
  channelUsername: required("CHANNEL_USERNAME").replace("@", ""),
  openaiApiKey: required("OPENAI_API_KEY"),
  supabaseUrl: required("SUPABASE_URL"),
  supabaseServiceKey: required("SUPABASE_SERVICE_ROLE_KEY"),
  pollIntervalMs: Number(process.env.POLL_INTERVAL_MS) || 10000,
  scrapeLimit: Number(process.env.SCRAPE_LIMIT) || 50,
  openaiModel: "gpt-4o-mini",
  ollamaUrl: process.env.OLLAMA_URL || "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL || "llava",
  ollamaFastModel: process.env.OLLAMA_FAST_MODEL || "moondream",
  ollamaTimeoutMs: Number(process.env.OLLAMA_TIMEOUT_MS) || 20000,
};
