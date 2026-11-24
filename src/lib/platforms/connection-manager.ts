import { eventBus } from "../event-bus";
import type { PlatformConnection, SyncStatus } from "./types";

const CONNECTIONS_KEY = "bf_platform_connections";
const SYNC_KEY = "bf_platform_sync";

function getStored<T>(key: string, fallback: T): T {
  try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch { return fallback; }
}
function setStored(key: string, data: any) { localStorage.setItem(key, JSON.stringify(data)); }

export function getConnections(): PlatformConnection[] {
  const stored = getStored<PlatformConnection[]>(CONNECTIONS_KEY, []);
  if (stored.length === 0) {
    const defaults: PlatformConnection[] = [
      { platform: "amazon", connected: false, lastSync: null, status: "disconnected", error: null },
      { platform: "leboncoin", connected: false, lastSync: null, status: "disconnected", error: null },
      { platform: "ebay", connected: false, lastSync: null, status: "disconnected", error: null },
      { platform: "vinted", connected: false, lastSync: null, status: "disconnected", error: null },
    ];
    setStored(CONNECTIONS_KEY, defaults);
    return defaults;
  }
  return stored;
}

export function updateConnection(platform: string, updates: Partial<PlatformConnection>) {
  const conns = getConnections();
  const idx = conns.findIndex(c => c.platform === platform);
  if (idx >= 0) conns[idx] = { ...conns[idx], ...updates };
  setStored(CONNECTIONS_KEY, conns);
  return conns[idx];
}

export function getSyncStatus(): SyncStatus {
  return getStored<SyncStatus>(SYNC_KEY, { lastSync: null, inProgress: false, totalItems: 0, syncedItems: 0, errors: [] });
}

export async function syncPlatform(platform: string) {
  const status = getSyncStatus();
  status.inProgress = true;
  status.errors = [];
  setStored(SYNC_KEY, status);

  updateConnection(platform, { status: "syncing" });
  eventBus.emit("platform.synced", { details: `Synchronisation ${platform}...`, platform });

  const total = Math.floor(Math.random() * 50) + 10;
  status.totalItems = total;
  for (let i = 0; i < total; i++) {
    await new Promise(r => setTimeout(r, 50 + Math.random() * 100));
    status.syncedItems = i + 1;
    setStored(SYNC_KEY, { ...status });
  }

  updateConnection(platform, { connected: true, lastSync: new Date().toISOString(), status: "connected", error: null });
  status.inProgress = false;
  status.lastSync = new Date().toISOString();
  setStored(SYNC_KEY, status);
  eventBus.emit("platform.synced", { details: `Synchronisation ${platform} terminée (${total} articles)`, platform });
}

export function disconnectPlatform(platform: string) {
  updateConnection(platform, { connected: false, status: "disconnected", lastSync: null });
  eventBus.emit("platform.synced", { details: `Déconnexion de ${platform}`, platform });
}
