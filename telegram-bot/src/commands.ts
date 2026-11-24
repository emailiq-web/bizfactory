import { Api } from "telegram/tl";
import { TelegramClient } from "telegram";
import { getChannels, addChannel, removeChannel, getProductCount, getAuthenticProductCount } from "./storage";

const HELP_TEXT = `
**🤖 BizFactory Scraper Commands**

\`/help\` — Affiche cette aide
\`/status\` — Statistiques du bot
\`/add @canal\` — Ajoute un canal à scraper
\`/remove @canal\` — Supprime un canal
\`/list\` — Liste les canaux surveillés
\`/backfill\` — Rattrape tout l'historique du canal principal
`.trim();

export async function handleCommand(
  client: TelegramClient,
  text: string,
  isSavedMessages: boolean
): Promise<string | null> {
  if (!isSavedMessages) return null;

  const parts = text.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  switch (cmd) {
    case "/help": return HELP_TEXT;

    case "/status": {
      const channels = await getChannels();
      const total = await getProductCount();
      const authentic = await getAuthenticProductCount();

      const lines = [
        "**📊 Bot Status**",
        `Canaux surveillés: ${channels.length}`,
        `Produits scrappés: ${total}`,
        `Produits authentiques: ${authentic}`,
        "",
        "**Canaux:**",
      ];

      for (const ch of channels) {
        lines.push(`  ${ch.enabled ? "✅" : "❌"} @${ch.username}${ch.title ? ` (${ch.title})` : ""}`);
      }

      return lines.join("\n");
    }

    case "/add": {
      if (!args[0]) return "❌ Usage: `/add @canal`";
      const username = args[0].replace("@", "");

      // Verify the channel exists
      try {
        const entity = await client.getEntity(username);
        if (!(entity instanceof Api.Channel)) {
          return `❌ @${username} n'est pas un canal`;
        }
        await addChannel(username, entity.title);
        return `✅ Canal @${username} ajouté ! (${entity.title})`;
      } catch {
        return `❌ Impossible d'accéder à @${username}. Vérifie le nom.`;
      }
    }

    case "/remove": {
      if (!args[0]) return "❌ Usage: `/remove @canal`";
      const username = args[0].replace("@", "");
      const ok = await removeChannel(username);
      return ok
        ? `✅ Canal @${username} supprimé`
        : `❌ Erreur lors de la suppression de @${username}`;
    }

    case "/list": {
      const channels = await getChannels();
      if (channels.length === 0) return "📭 Aucun canal configuré. Utilise `/add @canal`";
      const lines = channels.map((ch, i) =>
        `${i + 1}. ${ch.enabled ? "✅" : "❌"} @${ch.username}${ch.title ? ` — ${ch.title}` : ""}`
      );
      return `**📋 Canaux surveillés (${channels.length})**\n${lines.join("\n")}`;
    }

    case "/backfill": {
      return "⏳ Lancement du backfill... (vérifie les logs)";
    }

    default: return null; // Unknown command, ignore
  }
}
