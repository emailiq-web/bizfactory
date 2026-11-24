import { useState, useEffect, useRef } from "react";
import { m, AnimatePresence } from "framer-motion";
import { eventBus } from "../lib/event-bus";
import {
  ShoppingCart, UserPlus, AlertTriangle, Key, RefreshCw,
  Activity, Zap, CheckCircle, XCircle
} from "lucide-react";
import { cn } from "../lib/utils";

interface FeedEvent {
  id: number;
  event: string;
  data: any;
  timestamp: number;
}

const EVENT_ICONS: Record<string, any> = {
  "order.created": ShoppingCart,
  "order.paid": CheckCircle,
  "order.refunded": XCircle,
  "user.registered": UserPlus,
  "user.login": UserPlus,
  "license.activated": Key,
  "license.revoke": XCircle,
  "platform.synced": RefreshCw,
  "platform.error": AlertTriangle,
  "webhook.received": Zap,
  "plan.change": Activity,
};

const EVENT_COLORS: Record<string, string> = {
  "order.created": "text-sky-400",
  "order.paid": "text-emerald-400",
  "order.refunded": "text-red-400",
  "user.registered": "text-blue-400",
  "user.login": "text-blue-400",
  "license.activated": "text-emerald-400",
  "license.revoke": "text-red-400",
  "platform.synced": "text-cyan-400",
  "platform.error": "text-amber-400",
  "webhook.received": "text-purple-400",
  "plan.change": "text-orange-400",
};

function formatTime(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function LiveFeed({ maxItems = 20, height = "h-96" }: { maxItems?: number; height?: string }) {
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [paused, setPaused] = useState(false);
  const idRef = useRef(0);

  useEffect(() => {
    const history = eventBus.getHistory(10);
    setEvents(history.map((h, i) => ({ id: i, ...h })));

    const unsub = eventBus.on("*", (event: string, data: any) => {
      if (paused) return;
      idRef.current++;
      setEvents(prev => {
        const next = [{ id: idRef.current, event, data, timestamp: Date.now() }, ...prev];
        return next.slice(0, maxItems);
      });
    });

    return () => unsub();
  }, [paused, maxItems]);

  return (
    <div className={cn("flex flex-col", height)}>
      <div className="flex items-center justify-between px-4 py-2 border-b border-foreground/5">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-medium text-foreground/70">Live Feed</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        </div>
        <button
          onClick={() => setPaused(!paused)}
          className={cn("text-[10px] px-2 py-0.5 rounded transition-colors", paused ? "bg-amber-500/10 text-amber-400" : "text-foreground/50 hover:text-foreground")}
        >
          {paused ? "PAUSED" : "LIVE"}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto space-y-0.5 p-2">
        <AnimatePresence initial={false}>
          {events.map((ev) => {
            const Icon = EVENT_ICONS[ev.event] || Activity;
            const color = EVENT_COLORS[ev.event] || "text-foreground/60";
            return (
              <m.div
                key={ev.id}
                initial={{ opacity: 0, x: -20, height: 0 }}
                animate={{ opacity: 1, x: 0, height: "auto" }}
                exit={{ opacity: 0, x: 20, height: 0 }}
                transition={{ duration: 0.2 }}
                className="flex items-start gap-2 p-2 rounded-lg hover:bg-foreground/[0.03] transition-colors text-xs"
              >
                <Icon className={cn("w-3.5 h-3.5 mt-0.5 shrink-0", color)} />
                <div className="flex-1 min-w-0">
                  <p className="text-foreground/80 truncate">{ev.data?.details || ev.data?.message || ev.event}</p>
                  <p className="text-[10px] text-foreground/50">{formatTime(ev.timestamp)}</p>
                </div>
              </m.div>
            );
          })}
        </AnimatePresence>
        {events.length === 0 && (
          <div className="flex items-center justify-center h-full text-xs text-foreground/60">
            Aucun événement récent
          </div>
        )}
      </div>
    </div>
  );
}
