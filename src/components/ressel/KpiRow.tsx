import { m } from "framer-motion";
import { type LucideIcon, ArrowUp, ArrowDown, Package } from "lucide-react";
import { GlassCard } from "../GlassCard";
import { cn } from "../../lib/utils";

interface KpiItem {
  icon: LucideIcon;
  label: string;
  value: string;
  color?: string;
  change?: string;
  positive?: boolean;
}

interface KpiRowProps {
  items: KpiItem[];
  className?: string;
}

export function KpiRow({ items, className }: KpiRowProps) {
  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 gap-3", className)}>
      {items.map((k, i) => {
        const Icon = k.icon || Package;
        return (
          <m.div
            key={k.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
            <GlassCard className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className={cn(
                  "w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center",
                  k.color || "from-emerald-400 to-teal-500"
                )}>
                  <Icon className="w-4 h-4 text-foreground" />
                </div>
                {k.change && (
                  <span className={cn(
                    "flex items-center gap-0.5 text-[11px] font-medium",
                    k.positive ? "text-emerald-400" : "text-red-400"
                  )}>
                    {k.positive ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                    {k.change}
                  </span>
                )}
              </div>
              <p className="text-2xl font-bold text-foreground">{k.value}</p>
              <p className="text-[11px] text-foreground/60 mt-0.5">{k.label}</p>
            </GlassCard>
          </m.div>
        );
      })}
    </div>
  );
}
