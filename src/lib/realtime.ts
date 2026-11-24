"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

type Channel = ReturnType<typeof supabase.channel>;

/**
 * Canal Realtime partagé par tous les clients pour la présence.
 * Un seul objet de canal par onglet évite les conflits de topic Phoenix
 * entre le suivi (AuthProvider) et la lecture (vue admin).
 */
export const PRESENCE_CHANNEL = "bf-presence";

export interface PresenceUser {
  id: string;
  name: string;
  role: string;
  onlineAt: number;
}

export interface PresenceSnapshot {
  users: PresenceUser[];
  status: "idle" | "connecting" | "connected";
}

type PresenceListener = (snapshot: PresenceSnapshot) => void;

class PresenceManager {
  private channel: Channel | null = null;
  private listeners = new Set<PresenceListener>();
  private me: PresenceUser | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private ready = false;

  connect(user: { id: string; name: string; role: string }) {
    const next: PresenceUser = {
      id: user.id,
      name: user.name,
      role: user.role,
      onlineAt: Date.now(),
    };
    const userChanged = this.me?.id !== next.id;
    this.me = next;

    if (!this.channel) {
      this.openChannel(next.id);
      return;
    }
    if (userChanged) {
      // La clé de présence est liée à l'utilisateur : recréer le canal.
      this.closeChannel();
      this.openChannel(next.id);
      return;
    }
    this.track();
  }

  disconnect() {
    this.me = null;
    this.closeChannel();
    this.emit();
  }

  subscribe(listener: PresenceListener) {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private openChannel(key: string) {
    const channel = supabase.channel(PRESENCE_CHANNEL, {
      config: { presence: { key } },
    });
    this.channel = channel;
    this.ready = false;
    this.emit();

    channel.on("presence", { event: "sync" }, () => this.emit());
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        this.ready = true;
        this.track();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        this.ready = false;
      }
      this.emit();
    });

    // Rafraîchit l'horodatage pour que les utilisateurs inactifs finissent
    // par disparaître si le client ne se déconnecte pas proprement.
    this.heartbeat = setInterval(() => this.track(), 30_000);
  }

  private closeChannel() {
    if (this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
    this.ready = false;
    if (this.channel) {
      const channel = this.channel;
      this.channel = null;
      void supabase.removeChannel(channel).catch(() => {});
    }
  }

  private track() {
    if (!this.ready || !this.channel || !this.me) return;
    void this.channel.track({ ...this.me, onlineAt: Date.now() }).catch(() => {});
  }

  snapshot(): PresenceSnapshot {
    const status: PresenceSnapshot["status"] = !this.channel
      ? "idle"
      : this.ready
        ? "connected"
        : "connecting";
    if (!this.channel) return { users: [], status };

    const state = this.channel.presenceState<PresenceUser>();
    const users = Object.keys(state)
      .map((key) => state[key] ?? [])
      .filter((entries) => entries.length > 0)
      .map((entries) =>
        entries.reduce((latest, entry) => (entry.onlineAt > latest.onlineAt ? entry : latest))
      );
    return { users, status };
  }

  private emit() {
    const snapshot = this.snapshot();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}

/** Instance unique : le suivi et la lecture partagent le même canal. */
export const presence = new PresenceManager();

/** Publie la présence de l'utilisateur connecté. À monter une seule fois (AuthProvider). */
export function usePresenceTracker(user: { id: string; name: string; role: string } | null) {
  const id = user?.id;
  const name = user?.name;
  const role = user?.role;

  useEffect(() => {
    if (!id || !name || !role) {
      presence.disconnect();
      return;
    }
    presence.connect({ id, name, role });
    return () => {
      presence.disconnect();
    };
  }, [id, name, role]);
}

/** Lit la liste des utilisateurs actuellement connectés. */
export function useOnlineUsers() {
  const [snapshot, setSnapshot] = useState<PresenceSnapshot>(() => presence.snapshot());
  useEffect(() => presence.subscribe(setSnapshot), []);
  return snapshot;
}

// ── Flux d'activité serveur (Postgres Changes) ─────────────────────────

export type LiveEventKind = "signup" | "activation" | "order" | "activity";

export interface LiveEvent {
  id: string;
  kind: LiveEventKind;
  title: string;
  detail: string;
  at: string;
}

/**
 * Abonnements aux changements de tables necesaires a la vue admin temps reel.
 * Les evenements ne sont recus que si les tables sont ajoutees a la publication
 * `supabase_realtime` (voir AUTH_SETUP.md) et si les politiques RLS Allow
 * la lecture a l'administrateur connecte.
 */
export function useAdminLiveEvents(maxItems = 60) {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const channel = supabase.channel("bf-admin-live-events");
    const push = (event: LiveEvent) => {
      setEvents((prev) => [event, ...prev].slice(0, maxItems));
    };

    channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles" }, (payload) => {
        const row = payload.new as Record<string, any>;
        push({
          id: `signup-${row.id ?? Date.now()}`,
          kind: "signup",
          title: "Nouvelle inscription",
          detail: String(row.email ?? row.name ?? "—"),
          at: String(row.created_at ?? new Date().toISOString()),
        });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "license_keys" }, (payload) => {
        const row = payload.new as Record<string, any> | null;
        const old = payload.old as Record<string, any> | null;
        if (!row || row.status !== "active" || old?.status === "active") return;
        push({
          id: `activation-${row.id ?? Date.now()}`,
          kind: "activation",
          title: "Licence activée",
          detail: [row.key, row.plan_label ?? row.plan].filter(Boolean).join(" · "),
          at: String(row.activated_at ?? new Date().toISOString()),
        });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, (payload) => {
        const row = payload.new as Record<string, any>;
        push({
          id: `order-${row.id ?? Date.now()}`,
          kind: "order",
          title: "Nouvelle commande",
          detail: [row.customer_email, `${Number(row.total ?? 0).toFixed(2)} €`].filter(Boolean).join(" · "),
          at: String(row.created_at ?? new Date().toISOString()),
        });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity_logs" }, (payload) => {
        const row = payload.new as Record<string, any>;
        push({
          id: `activity-${row.id ?? Date.now()}`,
          kind: "activity",
          title: String(row.action ?? "Activité"),
          detail: String(row.details || row.user_email || ""),
          at: String(row.created_at ?? new Date().toISOString()),
        });
      })
      .subscribe((status) => setConnected(status === "SUBSCRIBED"));

    return () => {
      void supabase.removeChannel(channel).catch(() => {});
    };
  }, [maxItems]);

  return { events, connected };
}
