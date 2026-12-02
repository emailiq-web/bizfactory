import { useCallback, useEffect, useState } from "react";
import { m } from "framer-motion";
import { AlertCircle, Brain, CheckCircle2, CreditCard, ExternalLink, Loader2, Mail, RefreshCw, Server, ShieldCheck, Webhook, Zap } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Badge } from "../../../../components/ui/badge";
import { invokeEdge } from "../../../../lib/edge";

type IntegrationStatus = "verified" | "configured" | "missing";
type Integration = { id: string; name: string; description: string; status: IntegrationStatus; detail: string };
type StatusResponse = { integrations: Integration[]; checkedAt: string };

const ICONS: Record<string, typeof Server> = {
  supabase: Server,
  stripe: CreditCard,
  openai: Brain,
  e2b: Zap,
  resend: Mail,
  webhooks: Webhook,
};

export default function IntegrationsTab() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await invokeEdge<StatusResponse>("admin-integrations-status", {});
      setIntegrations(result.integrations);
      setCheckedAt(result.checkedAt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de vérifier les intégrations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const statusConfig: Record<IntegrationStatus, { label: string; color: string; bg: string; Icon: typeof CheckCircle2 }> = {
    verified: { label: "Réponse vérifiée", color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20", Icon: CheckCircle2 },
    configured: { label: "Secret présent", color: "text-sky-400", bg: "bg-sky-500/10 border-sky-500/20", Icon: ShieldCheck },
    missing: { label: "Secret absent", color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20", Icon: AlertCircle },
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-purple-400" />
          <div>
            <h2 className="font-grotesk font-semibold text-lg">Intégrations externes</h2>
            <p className="text-xs text-foreground/50">État vérifié côté serveur ; aucune clé secrète n’est affichée.</p>
          </div>
        </div>
        <button type="button" onClick={() => { setLoading(true); setError(null); void refresh(); }} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-foreground/10 px-3 py-2 text-xs text-foreground/70 hover:bg-foreground/5 disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Vérifier
        </button>
      </div>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

      <div className="space-y-3">
        {loading && integrations.length === 0 ? (
          <GlassCard className="p-8 flex items-center justify-center gap-3 text-sm text-foreground/50"><Loader2 className="w-4 h-4 animate-spin" />Vérification côté serveur…</GlassCard>
        ) : integrations.map((integration) => {
          const cfg = statusConfig[integration.status];
          const Icon = ICONS[integration.id] || Server;
          const StatusIcon = cfg.Icon;
          return (
            <GlassCard key={integration.id} className="p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0"><Icon className="w-5 h-5 text-purple-400" /></div>
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{integration.name}</div>
                  <p className="text-[11px] text-foreground/50">{integration.description}</p>
                  <p className="text-[11px] text-foreground/40 mt-1">{integration.detail}</p>
                </div>
              </div>
              <Badge className={`${cfg.bg} ${cfg.color} text-[10px] shrink-0`}><StatusIcon className="w-3 h-3 mr-1" />{cfg.label}</Badge>
            </GlassCard>
          );
        })}
      </div>

      <GlassCard className="p-5">
        <div className="flex items-center gap-2 mb-2"><ExternalLink className="w-4 h-4 text-purple-400" /><h3 className="font-medium text-foreground">À propos de cette vérification</h3></div>
        <p className="text-xs text-foreground/50">Supabase est vérifié par une requête authentifiée. Pour les autres services, BizFactory vérifie uniquement la présence de la variable secrète côté serveur ; cela ne confirme ni sa validité, ni l’accès au service.</p>
        {checkedAt && <p className="text-[11px] text-foreground/40 mt-3">Dernière vérification : {new Date(checkedAt).toLocaleString("fr-FR")}</p>}
      </GlassCard>
    </m.div>
  );
}
