import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Activity, Server, Gauge, Database, Brain, RefreshCw, Zap } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { cn } from "../../../../lib/utils";
import { supabase } from "../../../../lib/supabase";

type HealthStatus = "unknown" | "up" | "down";

interface DbHealth {
  status: HealthStatus;
  latencyMs: number | null;
  checkedAt: string | null;
  error?: string;
}

const statusLabel: Record<HealthStatus, string> = {
  unknown: "Non vérifié",
  up: "Opérationnel",
  down: "Indisponible",
};

const statusColor: Record<HealthStatus, string> = {
  unknown: "text-foreground/50",
  up: "text-emerald-400",
  down: "text-red-400",
};

const dotColor: Record<HealthStatus, string> = {
  unknown: "bg-foreground/30",
  up: "bg-emerald-400",
  down: "bg-red-400",
};

export default function HealthTab() {
  const { toast } = useAdmin();
  const [db, setDb] = useState<DbHealth>({ status: "unknown", latencyMs: null, checkedAt: null });
  const [checking, setChecking] = useState(false);

  // Seule la base de données peut être sondée depuis le navigateur avec les
  // informations disponibles. Aucune autre métrique n'est simulée.
  const runHealthCheck = async () => {
    if (checking) return;
    setChecking(true);
    const started = performance.now();
    const { error } = await supabase.from("profiles").select("id").limit(1);
    const latencyMs = Math.round(performance.now() - started);
    const checkedAt = new Date().toISOString();

    if (error) {
      setDb({ status: "down", latencyMs, checkedAt, error: error.message });
      toast("error", "Base de données inaccessible", error.message);
    } else {
      setDb({ status: "up", latencyMs, checkedAt });
      toast("success", "Base de données accessible", `${latencyMs} ms`);
    }
    setChecking(false);
  };

  const services: { name: string; status: HealthStatus; latency: number | null }[] = [
    { name: "Base de données", status: db.status, latency: db.latencyMs },
    { name: "API", status: "unknown", latency: null },
    { name: "AI Generator", status: "unknown", latency: null },
    { name: "Storage", status: "unknown", latency: null },
    { name: "Auth", status: "unknown", latency: null },
  ];

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Activity className="w-5 h-5 text-purple-400" />
            <div>
              <h2 className="font-grotesk font-semibold text-foreground">État du système</h2>
              <p className="text-xs text-foreground/60">
                {db.checkedAt
                  ? `Dernière vérification : ${new Date(db.checkedAt).toLocaleString("fr-FR")}`
                  : "Aucune vérification effectuée pour l'instant"}
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" className="text-xs" onClick={() => void runHealthCheck()} disabled={checking}>
            <RefreshCw className={cn("w-3.5 h-3.5 mr-1", checking && "animate-spin")} /> {checking ? "Vérification…" : "Vérifier"}
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { icon: Server, label: "Statut", value: statusLabel[db.status], color: statusColor[db.status] },
            { icon: Gauge, label: "Uptime", value: "Non mesuré", color: "text-foreground/50" },
            { icon: Database, label: "Base de données", value: db.latencyMs === null ? "Non vérifiée" : `${db.latencyMs} ms`, color: statusColor[db.status] },
            { icon: Brain, label: "Cache Hit Rate", value: "Non mesuré", color: "text-foreground/50" },
          ].map((item, i) => (
            <div key={i} className="glass rounded-xl p-4 text-center">
              <item.icon className={cn("w-5 h-5 mx-auto mb-2", item.color)} />
              <p className="text-xs text-foreground/60">{item.label}</p>
              <p className={cn("text-sm font-bold", item.color)}>{item.value}</p>
            </div>
          ))}
        </div>

        <h3 className="font-grotesk font-semibold text-foreground text-sm mb-3">Services</h3>
        <div className="space-y-2">
          {services.map((svc) => (
            <div key={svc.name} className="flex items-center justify-between p-3 rounded-lg bg-foreground/[0.03] border border-foreground/5">
              <div className="flex items-center gap-3">
                <div className={cn("w-2 h-2 rounded-full", dotColor[svc.status])} />
                <span className="text-sm text-foreground/80">{svc.name}</span>
              </div>
              <span className="text-xs text-foreground/60">
                {svc.latency === null ? statusLabel[svc.status] : `${svc.latency} ms`}
              </span>
            </div>
          ))}
        </div>
        {db.error && <p className="mt-3 text-xs text-red-400">Détail : {db.error}</p>}
        <p className="mt-3 text-xs text-foreground/50">
          Les services autres que la base de données ne disposent pas encore de sonde côté navigateur ; leur état n'est pas affirmé.
        </p>
      </GlassCard>

      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <Zap className="w-5 h-5 text-purple-400" />
          <h3 className="font-grotesk font-semibold text-foreground">Actions rapides</h3>
        </div>
        <Button size="sm" variant="outline" onClick={() => void runHealthCheck()} disabled={checking}>
          <Activity className="w-3.5 h-3.5 mr-1" /> {checking ? "Vérification en cours…" : "Tester la connexion à la base"}
        </Button>
      </GlassCard>
    </m.div>
  );
}
