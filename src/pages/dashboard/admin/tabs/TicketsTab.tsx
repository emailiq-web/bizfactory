import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { MessageSquare, RefreshCw } from "lucide-react";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { supabase } from "../../../../lib/supabase";

export default function TicketsTab() {
  const { t, tickets, setTickets } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <MessageSquare className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">{t("admin.tickets.title")}</h2>
          </div>
          <Button size="sm" variant="outline" className="text-xs" onClick={async () => { console.log("[Admin] Refreshing tickets..."); const { data } = await supabase.from("tickets").select("*");
              setTickets(data ?? []); }}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> {t("admin.tickets.refresh")}
          </Button>
        </div>
        {tickets.length === 0 ? (
          <p className="text-foreground/60 text-sm text-center py-10">{t("admin.tickets.empty")}</p>
        ) : (
          <div className="space-y-3 max-h-[700px] overflow-y-auto">
            {tickets.map((ticket: any) => (
              <GlassCard key={ticket.id} className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-foreground">{ticket.subject}</span>
                      <Badge className={cn("text-[10px]", ticket.status === "open" ? "bg-green-500/10 text-green-400" : ticket.status === "in_progress" ? "bg-purple-500/10 text-purple-400" : "bg-foreground/5 text-foreground/50")}>
                        {ticket.status}
                      </Badge>
                      <Badge className={cn("text-[10px]", ticket.priority === "high" ? "bg-red-500/10 text-red-400" : ticket.priority === "medium" ? "bg-amber-500/10 text-amber-400" : "bg-foreground/5 text-foreground/50")}>
                        {ticket.priority}
                      </Badge>
                    </div>
                    <p className="text-xs text-foreground/60">{ticket.customer_name} &lt;{ticket.customer_email}&gt;</p>
                  </div>
                  <div className="text-xs text-foreground/50 shrink-0">{new Date(ticket.created_at).toLocaleDateString("fr-FR")}</div>
                </div>
                <div className="text-sm text-foreground/70 mb-3 bg-foreground/5 rounded-lg p-3">{ticket.message}</div>
                {ticket.replies.length > 0 && (
                  <div className="space-y-2 mb-3 ml-4 border-l border-foreground/10 pl-4">
                    {ticket.replies.map((r: any) => (
                      <div key={r.id} className="text-sm">
                        <span className={cn("text-xs font-medium", r.author === "admin" ? "text-purple-400" : "text-foreground/60")}>
                          {r.author === "admin" ? t("admin.tickets.you") : ticket.customer_name}
                        </span>
                        <p className="text-foreground/60 text-sm">{r.message}</p>
                        <p className="text-[11px] text-foreground/20">{new Date(r.created_at).toLocaleString("fr-FR")}</p>
                      </div>
                    ))}
                  </div>
                )}
                {ticket.status !== "closed" && (
                  <div className="flex gap-2 items-center">
                    <Input
                      placeholder={t("admin.tickets.replyPlaceholder")}
                      className="text-sm flex-1"
                      id={`reply-${ticket.id}`}
onKeyDown={async (e) => {
 if (e.key === "Enter") {
                          const input = document.getElementById(`reply-${ticket.id}`) as HTMLInputElement;
                          if (input?.value) {
                            try {
                              await supabase.from("tickets").update({ status: "in_progress" }).eq("id", ticket.id);
                              const { error } = await supabase.from("ticket_replies").insert({
                                ticket_id: ticket.id, author: "admin", message: input.value, created_at: new Date().toISOString()
                              });
                              if (error) throw error;
                            } catch (err) { console.error("[Admin] reply error:", err); }
                            input.value = "";
                            const { data } = await supabase.from("tickets").select("*");
                            setTickets(data ?? []);
                          }
                        }
                      }}
                    />
                    <Button size="sm" onClick={async () => { try { await supabase.from("tickets").update({ status: "closed" }).eq("id", ticket.id); } catch (err) { console.error("[Admin] close error:", err); } const { data } = await supabase.from("tickets").select("*");
                          setTickets(data ?? []); }} variant="outline" className="text-xs">
                      {t("admin.tickets.close")}
                    </Button>
                  </div>
                )}
              </GlassCard>
            ))}
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}


