import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import { config } from "./config";

let client: TelegramClient | null = null;

export async function getClient(): Promise<TelegramClient> {
  if (client && client.connected) return client;

  const session = new StringSession(config.sessionString);
  client = new TelegramClient(session, config.apiId, config.apiHash, {
    connectionRetries: 5,
    useWSS: false,
  });

  console.log("[client] Connecting...");
  await client.connect();

  if (!(await client.isUserAuthorized())) {
    console.error("[client] Not authorized. Run 'npm run login' first.");
    process.exit(1);
  }

  const me = await client.getMe();
  console.log(`[client] Connected as @${me.username || me.firstName}`);
  return client;
}

export async function disconnectClient(): Promise<void> {
  if (client) {
    await client.disconnect();
    client = null;
  }
}
