import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Zap, Trash } from "lucide-react";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";

export default function WebhooksTab() {
  const { webhookLogs, requestSensitiveAction } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Zap className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">Webhooks reçus</h2>
          </div>
          <Button size="sm" variant="outline" className="text-xs text-red-400 border-red-500/30" onClick={() => requestSensitiveAction({ kind: "clearWebhooks" }, "Effacer définitivement tout l'historique des webhooks ?")}>
            <Trash className="w-3.5 h-3.5 mr-1" /> Effacer
          </Button>
        </div>
        {webhookLogs.length === 0 ? (
          <p className="text-foreground/60 text-sm text-center py-10">Aucun webhook reçu</p>
        ) : (
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {webhookLogs.map((w) => (
              <div key={w.id} className="glass rounded-xl p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge className="text-[10px]">{w.provider}</Badge>
                    <code className="text-xs font-mono text-purple-300">{w.event}</code>
                    <Badge className={cn("text-[10px]", w.status === "processed" ? "bg-green-500/10 text-green-400" : w.status === "failed" ? "bg-red-500/10 text-red-400" : "bg-amber-500/10 text-amber-400")}>
                      {w.status}
                    </Badge>
                  </div>
                  <pre className="text-[11px] text-foreground/60 font-mono truncate max-w-[500px]">{w.payload}</pre>
                  <p className="text-[11px] text-foreground/20 mt-1">{new Date(w.created_at).toLocaleString("fr-FR")}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}


