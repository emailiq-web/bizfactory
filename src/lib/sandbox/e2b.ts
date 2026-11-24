import type { BuilderFile } from "../../types/builder";
import { invokeEdge, isMockMode } from "../edge";

export interface SandboxInstance {
  id: string;
  url: string;
}

/** L'aperçu réel est provisionné côté serveur ; la clé E2B n'est jamais exposée. */
export function isE2BConfigured(): boolean {
  return !isMockMode();
}

export async function createSandbox(): Promise<SandboxInstance> {
  if (!isMockMode()) {
    try {
      return await invokeEdge<SandboxInstance>("builder-sandbox", { action: "create" });
    } catch (error) {
      console.warn("[E2B] création indisponible, repli démonstration:", error);
    }
  }
  return createMockSandbox();
}

function createMockSandbox(): SandboxInstance {
  const id = `mock_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return { id, url: "" };
}

export async function writeFiles(sandboxId: string, files: BuilderFile[]): Promise<void> {
  if (isMockMode() || sandboxId.startsWith("mock_")) return;
  await invokeEdge("builder-sandbox", {
    action: "writeFiles",
    sandboxId,
    files: files.map((f) => ({ path: f.path, content: f.content })),
  });
}

export async function installDependencies(sandboxId: string, dependencies: string[]): Promise<void> {
  if (isMockMode() || sandboxId.startsWith("mock_")) return;
  await invokeEdge("builder-sandbox", { action: "installDependencies", sandboxId, dependencies });
}

export async function runDevServer(sandboxId: string): Promise<string> {
  if (isMockMode() || sandboxId.startsWith("mock_")) {
    return generateMockPreviewUrl(sandboxId);
  }
  const result = await invokeEdge<{ url: string }>("builder-sandbox", {
    action: "runDevServer",
    sandboxId,
  });
  return result.url;
}

export async function getPreviewUrl(sandboxId: string): Promise<string | null> {
  if (isMockMode() || sandboxId.startsWith("mock_")) {
    return localStorage.getItem(`bf_sandbox_url_${sandboxId}`);
  }
  try {
    const result = await invokeEdge<{ url: string | null }>("builder-sandbox", {
      action: "getPreviewUrl",
      sandboxId,
    });
    return result.url;
  } catch {
    return null;
  }
}

export async function destroySandbox(sandboxId: string): Promise<void> {
  if (isMockMode() || sandboxId.startsWith("mock_")) {
    localStorage.removeItem(`bf_sandbox_url_${sandboxId}`);
    return;
  }
  try {
    await invokeEdge("builder-sandbox", { action: "destroy", sandboxId });
  } catch {
    // Le sandbox expire côté serveur ; on ne bloque pas l'interface.
  }
}

/** Les sandboxes réels ont une expiration gérée par E2B ; plus de timer client. */
export function destroyInactiveSandboxes(_maxAgeMs = 3600000): void {
  void _maxAgeMs; // Conservé pour compatibilité d'API ; l'expiration est gérée côté E2B.
  // no-op : conservé pour compatibilité d'API.
}

function generateMockPreviewUrl(sandboxId: string): string {
  const url = URL.createObjectURL(new Blob([generateMockAppHTML()], { type: "text/html" }));
  localStorage.setItem(`bf_sandbox_url_${sandboxId}`, url);
  return url;
}

function generateMockAppHTML(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Preview</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { background: #0a0a0a; color: #fafafa; font-family: system-ui, -apple-system, sans-serif; margin: 0; }
  </style>
</head>
<body>
  <div id="root">
    <div class="min-h-screen flex items-center justify-center">
      <div class="text-center p-8">
        <h1 class="text-2xl font-bold mb-2">App Preview</h1>
        <p class="text-foreground/50 mb-4">Your generated app is running in the sandbox</p>
      </div>
    </div>
  </div>
</body>
</html>`;
}
