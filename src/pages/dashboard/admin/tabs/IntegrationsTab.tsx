import { useEffect, useState } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Mail, CreditCard, Brain, ShieldCheck, Link, Zap, Server } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Badge } from "../../../../components/ui/badge";

const INTEGRATIONS = [
  { id: "stripe", name: "Stripe", icon: CreditCard, desc: "Paiements et facturation", status: "connected" as const },
  { id: "openai", name: "OpenAI", icon: Brain, desc: "Génération IA (textes, images)", status: "connected" as const },
  { id: "supabase", name: "Supabase", icon: Server, desc: "Base de données et auth", status: "connected" as const },
  { id: "e2b", name: "E2B", icon: Zap, desc: "Sandbox de code sécurisé", status: "pending" as const },
  { id: "resend", name: "Resend", icon: Mail, desc: "Emails transactionnels", status: "disconnected" as const },
  { id: "webhooks", name: "Webhooks", icon: Link, desc: "Intégrations tierces", status: "connected" as const },
];

export default function IntegrationsTab() {
  useAdmin();
  const [integrations, setIntegrations] = useState(INTEGRATIONS);

  useEffect(() => {
    const saved: any[] = [];
    if (saved.length > 0) setIntegrations(saved);
  }, []);

  const toggleIntegration = (id: string) => {
    setIntegrations(integrations.map(i => i.id === id ? { ...i, status: i.status === "connected" ? "disconnected" : "connected" } : i));
  };

  const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
    connected: { label: "Connecté", color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
    disconnected: { label: "Déconnecté", color: "text-red-400", bg: "bg-red-500/10 border-red-500/20" },
    pending: { label: "En attente", color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center gap-3 mb-4">
        <ShieldCheck className="w-5 h-5 text-purple-400" />
        <h2 className="font-grotesk font-semibold text-lg">Intégrations externes</h2>
      </div>

      <div className="space-y-4">
        {integrations.map((int) => {
          const cfg = statusConfig[int.status];
          return (
            <GlassCard key={int.id} className="p-5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {(() => {
                    const Icon = int.icon as any;
                    return (
                      <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-purple-400" />
                      </div>
                    );
                  })()}
                  <div>
                    <div className="font-medium text-foreground">{int.name}</div>
                    <p className="text-[11px] text-foreground/50">{int.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={`${cfg.bg} ${cfg.color} text-[10px]`}>{cfg.label}</Badge>
                  <button
                    onClick={() => toggleIntegration(int.id)}
                    className="p-2 rounded-lg hover:bg-foreground/10 transition-all"
                  >
                    {int.status === "connected" ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Link className="w-4 h-4 text-foreground/50" />
                    )}
                  </button>
                </div>
            </GlassCard>
          );
        })}
      </div>

      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <Server className="w-5 h-5 text-purple-400" />
          <h3 className="font-medium text-foreground">Configuration API</h3>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-foreground/10">
            <span className="text-sm text-foreground">Supabase URL</span>
            <span className="text-[11px] text-foreground/40 font-mono truncate max-w-xs">{import.meta.env.VITE_SUPABASE_URL ?? "—"}</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-foreground/10">
            <span className="text-sm text-foreground">Stripe Publishable Key</span>
            <span className="text-[11px] text-foreground/40 font-mono truncate max-w-xs">pk_test_********</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-foreground/10">
            <span className="text-sm text-foreground">OpenAI API Key</span>
            <span className="text-[11px] text-foreground/40 font-mono truncate max-w-xs">sk-********</span>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-foreground/10">
          <p className="text-[11px] text-foreground/50">Les clés sensibles ne sont jamais exposées au frontend. Configuration via variables d'environnement.</p>
        </div>
      </GlassCard>
    </m.div>
  );
}
