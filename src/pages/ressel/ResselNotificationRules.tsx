import { useState } from "react";
import { m } from "framer-motion";
import { Bell, ToggleLeft, ToggleRight, Mail, Bell as BellIcon, AlertTriangle, TrendingUp, ShoppingCart, Truck, Percent } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselNotificationRules } from "../../lib/queries";

const typeIcons: Record<string, React.FC<{ className?: string }>> = {
  stock: AlertTriangle,
  pricing: TrendingUp,
  trend: TrendingUp,
  order: ShoppingCart,
  margin: Percent,
  shipping: Truck,
};

export default function ResselNotificationRules() {
  const { data: initialRules = [] } = useResselNotificationRules();
  const [rules, setRules] = useState(initialRules);

  const toggleRule = (id: string) => {
    setRules((prev) => prev.map((r) => r.id === id ? { ...r, enabled: !r.enabled } : r));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Règles de Notification</h1>
        <p className="text-foreground/60 text-sm mt-1">Personnalisez les alertes que vous souhaitez recevoir</p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { icon: Bell, label: "Règles actives", value: rules.filter((r) => r.enabled).length.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: BellIcon, label: "Notifications", value: rules.length.toString(), color: "from-blue-400 to-indigo-500" },
          { icon: Mail, label: "Alertes email", value: rules.filter((r) => r.channel.includes("email")).length.toString(), color: "from-violet-400 to-purple-500" },
          { icon: BellIcon, label: "In-app", value: rules.filter((r) => r.channel.includes("notification")).length.toString(), color: "from-amber-400 to-orange-500" },
        ].map((s, i) => (
          <m.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <GlassCard className="p-4">
              <div className={cn("w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center mb-3", s.color)}>
                <s.icon className="w-4 h-4 text-foreground" />
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-[11px] text-foreground/60 mt-0.5">{s.label}</p>
            </GlassCard>
          </m.div>
        ))}
      </div>

      <GlassCard className="overflow-hidden">
        <div className="p-5 pb-0">
          <h2 className="font-grotesk font-semibold text-foreground mb-1">Règles configurées</h2>
          <p className="text-xs text-foreground/60 mb-4">Activez ou désactivez chaque règle selon vos besoins</p>
        </div>
        <div className="space-y-1 px-5 pb-5">
          {rules.map((rule, i) => {
            const Icon = typeIcons[rule.type] || Bell;
            return (
              <m.div
                key={rule.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className={cn(
                  "flex items-center justify-between p-4 rounded-xl transition-colors",
                  rule.enabled ? "bg-foreground/[0.03] hover:bg-foreground/[0.06]" : "bg-foreground/[0.01] opacity-60"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", rule.enabled ? "bg-emerald-500/10" : "bg-foreground/5")}>
                    <Icon className={cn("w-4 h-4", rule.enabled ? "text-emerald-400" : "text-foreground/50")} />
                  </div>
                  <div>
                    <p className={cn("text-sm font-medium", rule.enabled ? "text-foreground" : "text-foreground/50")}>{rule.name}</p>
                    <p className="text-[11px] text-foreground/60">{rule.condition}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    {rule.channel.map((ch: string) => (
                      <span key={ch} className={cn("text-[10px] px-1.5 py-0.5 rounded border", rule.enabled ? "bg-foreground/[0.04] text-foreground/60 border-foreground/10" : "bg-foreground/[0.02] text-foreground/20 border-foreground/5")}>
                        {ch === "email" ? "✉" : "🔔"}
                      </span>
                    ))}
                  </div>
                  <button onClick={() => toggleRule(rule.id)} className="transition-colors">
                    {rule.enabled ? <ToggleRight className="w-6 h-6 text-emerald-400" /> : <ToggleLeft className="w-6 h-6 text-foreground/50" />}
                  </button>
                </div>
              </m.div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}
