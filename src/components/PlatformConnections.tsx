import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { getConnections, getSyncStatus, syncPlatform, disconnectPlatform } from "../lib/platforms/connection-manager";
import { GlassCard } from "./GlassCard";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";
import {
  Link2, Link2Off, RefreshCw, Loader2, CheckCircle, XCircle, Activity
} from "lucide-react";
import type { PlatformConnection, SyncStatus } from "../lib/platforms/types";

const PLATFORM_NAMES: Record<string, string> = {
  amazon: "Amazon", leboncoin: "Leboncoin", ebay: "eBay", vinted: "Vinted"
};

const PLATFORM_COLORS: Record<string, string> = {
  amazon: "text-amber-400",
  leboncoin: "text-blue-400",
  ebay: "text-red-400",
  vinted: "text-emerald-400",
};

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; color: string; bg: string; icon: any }> = {
    connected: { label: "Connecté", color: "text-emerald-400", bg: "bg-emerald-500/10", icon: CheckCircle },
    disconnected: { label: "Déconnecté", color: "text-foreground/50", bg: "bg-foreground/5", icon: Link2Off },
    syncing: { label: "Synchronisation", color: "text-sky-400", bg: "bg-sky-500/10", icon: Loader2 },
    error: { label: "Erreur", color: "text-red-400", bg: "bg-red-500/10", icon: XCircle },
  };
  const c = config[status] || config.disconnected;
  const Icon = c.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium", c.bg, c.color)}>
      <Icon className={cn("w-3 h-3", status === "syncing" && "animate-spin")} />
      {c.label}
    </span>
  );
}

export default function PlatformConnections() {
  const [connections, setConnections] = useState<PlatformConnection[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ lastSync: null, inProgress: false, totalItems: 0, syncedItems: 0, errors: [] });
  const [syncingPlatform, setSyncingPlatform] = useState<string | null>(null);
  const [showBackup, setShowBackup] = useState(false);

  const refresh = () => {
    setConnections(getConnections());
    setSyncStatus(getSyncStatus());
  };

  useEffect(() => { refresh(); const iv = setInterval(refresh, 2000); return () => clearInterval(iv); }, []);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ connections: getConnections(), sync: getSyncStatus() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "bizfactory-connections-backup.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = () => {
    const input = document.createElement("input"); input.type = "file"; input.accept = ".json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
      const text = await file.text();
      try { const data = JSON.parse(text); if (data.connections) { localStorage.setItem("bf_platform_connections", JSON.stringify(data.connections)); refresh(); } }
      catch { alert("Fichier de sauvegarde invalide"); }
    };
    input.click();
  };

  const handleSync = async (platform: string) => {
    setSyncingPlatform(platform);
    await syncPlatform(platform);
    setSyncingPlatform(null);
    refresh();
  };

  return (
    <div className="space-y-4">
      {!showBackup && <div className="flex items-center justify-between px-2">
        <p className="text-[10px] text-foreground/50">Donn\u00e9es stock\u00e9es localement</p>
        <div className="flex items-center gap-2">
          <span className="text-[9px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded">Simulation</span>
          <button onClick={() => setShowBackup(true)} className="text-[10px] text-sky-400 hover:text-sky-300">Sauvegarder</button>
        </div>
      </div>}
      {showBackup && <div className="flex items-center gap-2 px-2 pb-1">
        <button onClick={exportBackup} className="text-[10px] text-sky-400 hover:text-sky-300 underline">T\u00e9l\u00e9charger backup</button>
        <span className="text-foreground/20">|</span>
        <button onClick={importBackup} className="text-[10px] text-sky-400 hover:text-sky-300 underline">Restaurer backup</button>
        <button onClick={() => setShowBackup(false)} className="text-[10px] text-foreground/50 hover:text-foreground ml-auto">\u2716</button>
      </div>}
      {connections.map((conn) => (
        <GlassCard key={conn.platform} className="p-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className={cn("w-10 h-10 rounded-xl bg-foreground/5 border border-foreground/10 flex items-center justify-center", PLATFORM_COLORS[conn.platform])}>
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground capitalize">{PLATFORM_NAMES[conn.platform] || conn.platform}</p>
                <p className="text-xs text-foreground/60">
                  {conn.lastSync ? `Dernière synchro : ${new Date(conn.lastSync).toLocaleString("fr-FR")}` : "Jamais synchronisé"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={conn.status} />
              {conn.status !== "syncing" && (
                <>
                  {conn.connected ? (
                    <>
                      <Button size="sm" variant="outline" className="text-xs" onClick={() => handleSync(conn.platform)} disabled={syncingPlatform === conn.platform}>
                        <RefreshCw className={cn("w-3.5 h-3.5 mr-1", syncingPlatform === conn.platform && "animate-spin")} />
                        Sync
                      </Button>
                      <Button size="sm" variant="outline" className="text-xs text-red-400 border-red-500/30" onClick={() => { disconnectPlatform(conn.platform); refresh(); }}>
                        <Link2Off className="w-3.5 h-3.5 mr-1" />
                        Déconnecter
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" className="text-xs" onClick={() => handleSync(conn.platform)} disabled={syncingPlatform === conn.platform}>
                      <Link2 className="w-3.5 h-3.5 mr-1" />
                      Connecter
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
          {syncingPlatform === conn.platform && syncStatus.inProgress && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-foreground/60 mb-1">
                <span>Progression...</span>
                <span>{syncStatus.syncedItems}/{syncStatus.totalItems}</span>
              </div>
              <div className="h-1.5 rounded-full bg-foreground/5 overflow-hidden">
                <m.div
                  className="h-full bg-gradient-to-r from-sky-500 to-blue-500 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${syncStatus.totalItems > 0 ? (syncStatus.syncedItems / syncStatus.totalItems) * 100 : 0}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </div>
          )}
        </GlassCard>
      ))}
    </div>
  );
}
