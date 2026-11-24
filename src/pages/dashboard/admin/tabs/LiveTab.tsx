import { useMemo } from "react";
import { m, AnimatePresence } from "framer-motion";
import {
  Activity, UserPlus, Key, ShoppingCart, Wifi, WifiOff,
  CircleUserRound, Clock3, ShieldCheck, Radio,
} from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { StatsCard } from "../shared";
import { useAdmin } from "../AdminContext";
import {
  useOnlineUsers,
  useAdminLiveEvents,
  type LiveEvent,
  type LiveEventKind,
} from "../../../../lib/realtime";
import { cn } from "../../../../lib/utils";

const KIND_ICONS: Record<LiveEventKind, any> = {
  signup: UserPlus,
  activation: Key,
  order: ShoppingCart,
  activity: Activity,
};
const KIND_COLORS: Record<LiveEventKind, string> = {
  signup: "text-blue-400",
  activation: "text-emerald-400",
  order: "text-sky-400",
  activity: "text-purple-400",
};

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatSince(ts: number) {
  const seconds = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h`;
}

export default function LiveTab() {
  const { user: admin } = useAdmin();
  const { users: online, status } = useOnlineUsers();
  const { events, connected } = useAdminLiveEvents(60);

  const counts = useMemo(() => ({
    signups: events.filter((e) => e.kind === "signup").length,
    activations: events.filter((e) => e.kind === "activation").length,
    orders: events.filter((e) => e.kind === "order").length,
  }), [events]);

  const presenceReady = status === "connected";

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Radio className="w-5 h-5 text-purple-400" />
          <div>
            <h2 className="font-grotesk font-semibold">Temps réel</h2>
            <p className="text-[11px] text-foreground/50">
              Connectés, inscriptions, activations et commandes en direct
            </p>
          </div>
        </div>
        <div
          className={cn(
            "flex items-center gap-2 rounded-full px-3 py-1 text-[11px] border",
            presenceReady
              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
              : "border-amber-500/20 bg-amber-500/10 text-amber-400"
          )}
        >
          {presenceReady ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {presenceReady ? "Présence connectée" : "Présence indisponible"}
          {presenceReady && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatsCard icon={CircleUserRound} label="Connectés maintenant" value={online.length} />
        <StatsCard icon={UserPlus} label="Inscriptions (session)" value={counts.signups} />
        <StatsCard icon={Key} label="Activations (session)" value={counts.activations} />
        <StatsCard icon={ShoppingCart} label="Commandes (session)" value={counts.orders} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-foreground/5">
            <div className="flex items-center gap-2">
              <CircleUserRound className="w-4 h-4 text-purple-400" />
              <span className="text-xs font-medium text-foreground/70">Utilisateurs connectés</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/10 text-purple-400">
              {online.length} en ligne
            </span>
          </div>
          <div className="max-h-[440px] overflow-y-auto p-2 space-y-1">
            <AnimatePresence initial={false}>
              {online.map((u) => (
                <m.div
                  key={u.id}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-foreground/[0.04] transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-sm font-medium text-purple-400 shrink-0">
                    {(u.name || u.id).slice(0, 1).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground font-medium truncate">{u.name}</p>
                    <p className="text-[10px] text-foreground/50 truncate">{u.id}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-foreground/5 text-foreground/60 flex items-center gap-1">
                      {u.role === "admin" ? <ShieldCheck className="w-3 h-3 text-red-400" /> : null}
                      {u.role}
                    </span>
                    <span className="text-[10px] text-foreground/40 flex items-center gap-1">
                      <Clock3 className="w-3 h-3" /> {formatSince(u.onlineAt)}
                    </span>
                  </div>
                  {u.id === admin?.id ? (
                    <span className="text-[10px] text-purple-400 shrink-0">vous</span>
                  ) : null}
                </m.div>
              ))}
            </AnimatePresence>
            {online.length === 0 && (
              <div className="flex flex-col items-center justify-center h-40 text-center text-xs text-foreground/40 gap-2">
                <CircleUserRound className="w-6 h-6" />
                <p>Aucun utilisateur connecté</p>
                {!presenceReady && (
                  <p className="text-[10px] text-foreground/30">
                    Le canal de présence n'est pas disponible.
                  </p>
                )}
              </div>
            )}
          </div>
        </GlassCard>

        <GlassCard className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-foreground/5">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400" />
              <span className="text-xs font-medium text-foreground/70">Activité en direct</span>
            </div>
            <span
              className={cn(
                "text-[10px] px-2 py-0.5 rounded flex items-center gap-1.5",
                connected ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"
              )}
            >
              <span className={cn("w-1.5 h-1.5 rounded-full", connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400")} />
              {connected ? "LIVE" : "EN ATTENTE"}
            </span>
          </div>
          <div className="max-h-[440px] overflow-y-auto p-2 space-y-0.5">
            <AnimatePresence initial={false}>
              {events.map((ev: LiveEvent) => {
                const Icon = KIND_ICONS[ev.kind] ?? Activity;
                const color = KIND_COLORS[ev.kind] ?? "text-foreground/60";
                return (
                  <m.div
                    key={ev.id}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.18 }}
                    className="flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-foreground/[0.03] transition-colors"
                  >
                    <Icon className={cn("w-3.5 h-3.5 mt-0.5 shrink-0", color)} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-foreground font-medium truncate">{ev.title}</p>
                      <p className="text-[11px] text-foreground/60 truncate">{ev.detail || "—"}</p>
                    </div>
                    <span className="text-[10px] text-foreground/40 shrink-0">{formatTime(ev.at)}</span>
                  </m.div>
                );
              })}
            </AnimatePresence>
            {events.length === 0 && (
              <div className="flex flex-col items-center justify-center h-40 text-center text-xs text-foreground/40 gap-2">
                <Activity className="w-6 h-6" />
                <p>Aucun événement récent</p>
                <p className="text-[10px] text-foreground/30 max-w-[260px]">
                  Les événements apparaissent quand une inscription, une activation ou une commande est enregistrée.
                </p>
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      <GlassCard className="p-4">
        <p className="text-[11px] text-foreground/50 leading-relaxed">
          Le flux utilise Supabase Realtime. Si aucun événement n'apparaît, vérifiez que les tables{" "}
          <code className="text-purple-400">profiles</code>,{" "}
          <code className="text-purple-400">license_keys</code>,{" "}
          <code className="text-purple-400">orders</code> et{" "}
          <code className="text-purple-400">activity_logs</code> sont ajoutées à la publication{" "}
          <code className="text-purple-400">supabase_realtime</code> (procédure dans{" "}
          <code className="text-purple-400">AUTH_SETUP.md</code>). La présence ne conserve ni email ni
          donnée sensible : seul l'identifiant, le nom et le rôle sont diffusés aux clients abonnés.
        </p>
      </GlassCard>
    </m.div>
  );
}
