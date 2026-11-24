import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { History, RefreshCw, Trash } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { supabase } from "../../../../lib/supabase";

export default function LogsTab() {
  const { t, logs, setLogs, requestSensitiveAction } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <History className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">{t("admin.logs.title")}</h2>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="text-xs" onClick={async () => { const { data } = await supabase.from("activity_logs").select("*").order("created_at", { ascending: false });
              setLogs(data ?? []);
            }}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> {t("admin.logs.refresh")}
            </Button>
<Button size="sm" variant="outline" className="text-xs text-red-400 border-red-500/30 hover:bg-red-500/10" onClick={() => requestSensitiveAction({ kind: "clearLogs" }, "Effacer définitivement tout le journal d'activité ?")}>
              <Trash className="w-3.5 h-3.5 mr-1" /> {t("admin.logs.clear")}
            </Button>
          </div>
        </div>
        {logs.length === 0 ? (
          <p className="text-foreground/60 text-sm text-center py-10">{t("admin.logs.empty")}</p>
        ) : (
          <div className="space-y-1 max-h-[600px] overflow-y-auto">
            {logs.map((log: any) => (
              <div key={log.id} className="flex items-start gap-3 p-3 rounded-lg hover:bg-foreground/5 transition-colors">
                <div className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-purple-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground font-medium">{log.details}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] text-foreground/60">{log.user_name} ({log.user_email})</span>
                    <span className="text-[11px] text-foreground/50">•</span>
                    <span className="text-[11px] text-foreground/50">{new Date(log.created_at).toLocaleString("fr-FR")}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}


