import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { ShieldAlert, Lock, Activity, Eye, Clock, Wifi, AlertTriangle } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Badge } from "../../../../components/ui/badge";

export default function SecurityTab() {
  const [securityLogs, setSecurityLogs] = useState<any[]>([]);
  const [blockedIPs, setBlockedIPs] = useState<string[]>([]);

  useEffect(() => {
    const sl: any[] = [];
    setSecurityLogs(sl);
    const ips = [...new Set(sl.filter((l: any) => l.blocked).map((l: any) => l.ip))];
    setBlockedIPs(ips);
  }, []);

  const handleUnblock = (ip: string) => {
    setBlockedIPs((prev) => prev.filter((item) => item !== ip));
  };

  const failedLogins = securityLogs.filter((l: any) => l.event === "failed_login").length;
  const suspiciousActivity = securityLogs.filter((l: any) => l.event === "suspicious_activity").length;
  const blockedCount = blockedIPs.length;

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6 text-red-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-red-400">{failedLogins}</p>
            <p className="text-xs text-foreground/50">Connexions échouées</p>
          </div>
        </GlassCard>
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6 text-purple-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-purple-400">{blockedCount}</p>
            <p className="text-xs text-foreground/50">IP bloquées</p>
          </div>
        </GlassCard>
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
            <Activity className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-amber-400">{suspiciousActivity}</p>
            <p className="text-xs text-foreground/50">Activité suspecte</p>
          </div>
        </GlassCard>
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
            <Wifi className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-blue-400">{securityLogs.length}</p>
            <p className="text-xs text-foreground/50">Événements sécurité</p>
          </div>
        </GlassCard>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Eye className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">IP bloquées</h2>
          </div>
          <div className="space-y-3">
            {blockedIPs.length > 0 ? (
              blockedIPs.map((ip) => (
                <div key={ip} className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm">
                  <span className="font-mono text-foreground">{ip}</span>
                  <button type="button" onClick={() => handleUnblock(ip)} className="text-xs text-red-400 hover:text-red-300">Débloquer</button>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-foreground/50 text-sm">Aucune IP bloquée</div>
            )}
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">Événements récents</h2>
          </div>
          <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
            {securityLogs.slice().reverse().slice(0, 10).map((log, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 flex-shrink-0 ${log.blocked ? "bg-red-500/10" : "bg-purple-500/10"}`}>
                  <ShieldAlert className="w-3 h-3 text-red-400" />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-foreground">{log.event}</span>
                    <span className="text-[10px] text-foreground/40">{log.timestamp}</span>
                  </div>
                  <p className="text-[11px] text-foreground/50 mt-1">{log.details}</p>
                </div>
                <Badge className={log.blocked ? "bg-red-500/10 text-red-400 border-red-500/20 text-[10px]" : "bg-green-500/10 text-emerald-400 border-green-500/20 text-[10px]"}>
                  {log.blocked ? "Bloqué" : "Autorisé"}
                </Badge>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <h2 className="font-grotesk font-semibold">Actions de sécurité</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm text-left text-foreground/70">
            <Lock className="w-4 h-4 mr-2" />MDP : réinitialisation self-service
          </div>
          <div className="p-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm text-left text-foreground/70">
            <Eye className="w-4 h-4 mr-2" />Sessions : gérées par Supabase Auth
          </div>
          <div className="p-3 rounded-lg bg-foreground/5 border border-foreground/10 text-sm text-left text-foreground/70">
            <Activity className="w-4 h-4 mr-2" />Audit : journals Supabase
          </div>
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-left text-red-400">
            <AlertTriangle className="w-4 h-4 mr-2" />Blocage d'urgence via l'infrastructure
          </div>
        </div>
      </GlassCard>
    </m.div>
  );
}
