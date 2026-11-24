/**
 * One-time login script: generates a session string.
 * Run: npm run login
 */
import "dotenv/config";
import { createInterface } from "node:readline";
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import { config } from "./config";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q: string): Promise<string> => new Promise((r) => rl.question(q, r));

async function main() {
  const session = new StringSession("");
  const client = new TelegramClient(session, config.apiId, config.apiHash, {
    connectionRetries: 5,
  });

  console.log("[login] Connecting to Telegram...");
  await client.start({
    phoneNumber: async () => config.phoneNumber,
    password: async () => await ask("2FA password (if any): "),
    phoneCode: async () => await ask("Code sent to Telegram: "),
    onError: (err) => console.error("[login]", err),
  });

  console.log("[login] Connected!");
  const sessionString = client.session.save();
  console.log("\n[login] SUCCESS! Add this to your .env file:");
  console.log(`SESSION_STRING=${sessionString}`);
  rl.close();
  await client.disconnect();
}

main().catch(console.error);
