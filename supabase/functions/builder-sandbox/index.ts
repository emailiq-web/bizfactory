/**
 * Edge Function — cycle de vie des sandboxes E2B de prévisualisation.
 *
 * Edge Functions sont stateless : le sandbox est reconnecté via son ID grâce à
 * `Sandbox.connect()` (API E2B 2.x). L'ID est stocké en base avec son propriétaire
 * pour empêcher qu'un utilisateur ne pilote le sandbox d'un autre.
 * La clé E2B reste côté serveur.
 */
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { Sandbox } from "npm:@e2b/code-interpreter@2.4.2";
import { z } from "npm:zod@4.4.3";
import {
  createServiceClient, enforceRateLimit, errorResponse, handleOptions,
  HttpError, jsonResponse, parseBody, requireMethod, requireUser,
} from "../_shared/security.ts";

const fileSchema = z.object({
  path: z.string().min(1).max(500),
  content: z.string().max(2_000_000),
});

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create") }),
  z.object({ action: z.literal("writeFiles"), sandboxId: z.string().min(1).max(200), files: z.array(fileSchema).min(1).max(200) }),
  z.object({ action: z.literal("installDependencies"), sandboxId: z.string().min(1).max(200), dependencies: z.array(z.string().max(100)).max(100) }),
  z.object({ action: z.literal("runDevServer"), sandboxId: z.string().min(1).max(200) }),
  z.object({ action: z.literal("getPreviewUrl"), sandboxId: z.string().min(1).max(200) }),
  z.object({ action: z.literal("destroy"), sandboxId: z.string().min(1).max(200) }),
]);

const MAX_TOTAL_BYTES = 10_000_000;

function opts(): { apiKey: string } {
  const apiKey = Deno.env.get("E2B_API_KEY") || "";
  if (!apiKey) throw new HttpError(503, "not_configured", "Aperçu indisponible");
  return { apiKey };
}

async function ownedSandbox(service: any, userId: string, sandboxId: string) {
  const { data, error } = await service
    .from("sandbox_instances")
    .select("sandbox_id")
    .eq("sandbox_id", sandboxId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) throw new HttpError(404, "not_found", "Sandbox introuvable");
  return Sandbox.connect(sandboxId, opts());
}

serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    requireMethod(req);
    const { userId } = await requireUser(req);
    const payload = await parseBody(req, bodySchema);
    const service = createServiceClient();
    await enforceRateLimit(service, userId, "e2b");

    if (payload.action === "create") {
      const sandbox = await Sandbox.create(opts());
      const { error } = await service.from("sandbox_instances").insert({
        sandbox_id: sandbox.sandboxId,
        user_id: userId,
        preview_url: null,
      });
      if (error) {
        await sandbox.kill();
        throw new HttpError(500, "server_error", "Impossible d'enregistrer le sandbox");
      }
      return jsonResponse({ id: sandbox.sandboxId, url: `https://${sandbox.getHost(3000)}` });
    }

    if (payload.action === "writeFiles") {
      const total = payload.files.reduce((sum, f) => sum + f.content.length, 0);
      if (total > MAX_TOTAL_BYTES) throw new HttpError(413, "payload_too_large", "Projet trop volumineux");
      const sandbox = await ownedSandbox(service, userId, payload.sandboxId);
      for (const file of payload.files) {
        const dir = file.path.substring(0, file.path.lastIndexOf("/"));
        if (dir) await sandbox.filesystem.makeDir(dir);
        await sandbox.filesystem.write(file.path, file.content);
      }
      return jsonResponse({ ok: true });
    }

    if (payload.action === "installDependencies") {
      const sandbox = await ownedSandbox(service, userId, payload.sandboxId);
      const packages = payload.dependencies.map((d) => d.split("@")[0]).join(" ");
      await sandbox.commands.run(`cd /home/user && npm init -y && npm install ${packages}`, { background: true });
      return jsonResponse({ ok: true });
    }

    if (payload.action === "runDevServer") {
      const sandbox = await ownedSandbox(service, userId, payload.sandboxId);
      await sandbox.commands.run("cd /home/user && npm run dev &", { background: true });
      const url = `https://${sandbox.getHost(3000)}`;
      await service.from("sandbox_instances")
        .update({ preview_url: url })
        .eq("sandbox_id", payload.sandboxId)
        .eq("user_id", userId);
      return jsonResponse({ url });
    }

    if (payload.action === "getPreviewUrl") {
      const { data } = await service.from("sandbox_instances")
        .select("preview_url")
        .eq("sandbox_id", payload.sandboxId)
        .eq("user_id", userId)
        .maybeSingle();
      return jsonResponse({ url: data?.preview_url ?? null });
    }

    const sandbox = await ownedSandbox(service, userId, payload.sandboxId);
    await sandbox.kill();
    await service.from("sandbox_instances")
      .delete()
      .eq("sandbox_id", payload.sandboxId)
      .eq("user_id", userId);
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
});
