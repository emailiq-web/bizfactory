import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { ToggleLeft, ToggleRight } from "lucide-react";
import { Badge } from "../../../../components/ui/badge";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { planColors } from "../shared";
import type { PlanId } from "../../../../lib/types";

export default function UsersTab() {
  const { users, t, changeUserPlan, toggleUserSubStatus } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
      {users.length === 0 && <p className="text-foreground/60 text-sm text-center py-10">{t("admin.no_users")}</p>}
      {users.map((u) => (
        <GlassCard key={u.id} className="p-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full gradient-primary flex items-center justify-center text-xs font-bold shrink-0">
                {u.name?.charAt(0) || "U"}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{u.name || "User"}</p>
                  <Badge className={cn("text-[10px]", u.role === "admin" ? "bg-amber-500/10 text-amber-400 border-amber-500/30" : "bg-foreground/5 text-foreground/50")}>
                    {u.role}
                  </Badge>
                  {u.subscription?.status && (
                    <Badge className={cn("text-[10px]", u.subscription.status === "active" ? "bg-green-500/10 text-green-400" : u.subscription.status === "trialing" ? "bg-purple-500/10 text-purple-400" : "bg-red-500/10 text-red-400")}>
                      {u.subscription.status}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-foreground/60">{u.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className={cn("text-xs font-medium", u.subscription ? planColors[u.subscription.plan as PlanId] || "text-foreground/50" : "text-foreground/50")}>
                {u.subscription ? u.subscription.plan : "—"}
              </span>
              <div className="flex gap-1">
                {(["free", "starter", "pro", "enterprise"] as PlanId[]).map((plan) => (
                  <button
                    key={plan}
                    onClick={() => changeUserPlan(u.id, plan)}
                    disabled={u.subscription?.plan === plan}
                    className={cn(
                      "px-2 py-1 rounded text-[10px] font-medium transition-all uppercase",
                      u.subscription?.plan === plan
                        ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                        : "bg-foreground/5 text-foreground/50 hover:text-foreground hover:bg-foreground/10 border border-transparent"
                    )}
                  >
                    {plan}
                  </button>
                ))}
              </div>
              {u.role !== "admin" && u.subscription && (
                <button
                  onClick={() => toggleUserSubStatus(u.id, u.subscription!.status)}
                  className={cn("p-1.5 rounded-lg transition-colors", u.subscription.status === "active" ? "text-red-400 hover:bg-red-500/10" : "text-green-400 hover:bg-green-500/10")}
                  title={u.subscription.status === "active" ? "Désactiver" : "Activer"}
                >
                  {u.subscription.status === "active" ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>
        </GlassCard>
      ))}
    </m.div>
  );
}


