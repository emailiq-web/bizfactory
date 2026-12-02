import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "framer-motion";
import {
  ShieldCheck, Users, ShoppingCart, Key, Settings, BarChart3, Activity, Link2, AlertTriangle,
  Database, Search, Table, Loader2,
} from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import { useAuth } from "../../context/AuthContext";
import { useResselPlatformConnections, useResselOrders } from "../../lib/queries";
import { exportCSV, exportXLSX } from "../../lib/export";
import LiveFeed from "../../components/LiveFeed";
import { supabase } from "../../lib/supabase";
import { getAdminTotpStatus } from "../../lib/admin2fa";
import { useResselMaintenance } from "../../lib/resselMaintenance";
import { AdminSensitiveConfirm } from "../../components/AdminSensitiveConfirm";
import { AdminVerifyModal } from "../../components/AdminVerifyModal";
import { ResselLoadError } from "../../components/ressel/ResselLoadError";

type Tab = "overview" | "users" | "connections" | "orders" | "licenses" | "analytics" | "settings" | "logs";

const tabs: { id: Tab; label: string; icon: typeof ShieldCheck }[] = [
  { id: "overview", label: "Vue d'ensemble", icon: ShieldCheck },
  { id: "users", label: "Utilisateurs", icon: Users },
  { id: "connections", label: "Connexions", icon: Link2 },
  { id: "orders", label: "Commandes", icon: ShoppingCart },
  { id: "licenses", label: "Licences", icon: Key },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Paramètres", icon: Settings },
  { id: "logs", label: "Journaux", icon: Activity },
];

type ResselAccount = { id: string; name: string; email: string; role: string };

export default function ResselAdmin() {
  const [tab, setTab] = useState<Tab>("overview");
  // useAuth charge le rôle depuis profiles : c'est la seule autorité.
  // Les métadonnées portées par le jeton sont modifiables par l'utilisateur :
  // elles ne constituent jamais une preuve d'administrateur.
  const { user, isLoading } = useAuth();
  const isAdmin = user?.role === "admin";
  const accounts = useQuery({
    queryKey: ["ressel", user?.id, "admin-accounts"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles")
        .select("id, name, email, role").eq("role", "ressel").order("name");
      if (error) throw error;
      return (data ?? []) as ResselAccount[];
    },
  });
  const users = accounts.data ?? [];
  const accountsMessage = accounts.isPending
    ? <p role="status">Chargement des comptes Ressel…</p>
    : accounts.isError
      ? <ResselLoadError message="Impossible de charger les comptes Ressel." retry={() => void accounts.refetch()} retrying={accounts.isFetching} />
      : null;

  const renderTab = () => {
    switch (tab) {
      case "overview": return accountsMessage ?? <OverviewTab users={users} />;
      case "users": return accountsMessage ?? <UsersTab users={users} />;
      case "connections": return <ConnectionsTab />;
      case "orders": return <OrdersTab />;
      case "licenses": return <LicensesTab />;
      case "analytics": return <AnalyticsTab />;
      case "settings": return <SettingsTab />;
      case "logs": return user ? <LogsTab userId={user.id} /> : null;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <GlassCard className="p-10 text-center max-w-md">
          <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-red-400" />
          <h2 className="text-xl font-bold text-foreground mb-2">Accès restreint</h2>
          <p className="text-sm text-foreground/50">Cette section est réservée aux administrateurs.</p>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-400" /> Admin Ressel
          </h1>
          <p className="text-foreground/60 text-sm mt-1">Gestion et administration du module Ressel</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-foreground/[0.04] border border-foreground/10">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap", tab === t.id ? "bg-emerald-500/15 text-emerald-300" : "text-foreground/60 hover:text-foreground/60")}>
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      <m.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {renderTab()}
      </m.div>
    </div>
  );
}

function OverviewTab({ users }: { users: ResselAccount[] }) {
  const platforms = useResselPlatformConnections();
  const orders = useResselOrders();
  const ordersData = orders.data ?? [];
  const totalUsers = users.length;
  const totalConnections = platforms.data?.filter((c) => c.connected).length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {[
          { icon: Users, label: "Comptes avec accès Ressel", value: totalUsers.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: Link2, label: "Connexions plateformes", value: platforms.isError ? "Indisponible" : totalConnections ?? "…", color: "from-violet-400 to-purple-500" },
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
      <div className="grid lg:grid-cols-2 gap-4">
        <GlassCard className="p-5">
          <h2 className="font-grotesk font-semibold text-foreground mb-3">Export</h2>
          {orders.isError && <ResselLoadError message="Impossible de charger les commandes à exporter." retry={() => void orders.refetch()} retrying={orders.isFetching} />}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!users.length} onClick={() => exportCSV("ressel_users", users, ["id", "email", "name", "role"])}>
              <Database className="w-3 h-3 mr-1" /> CSV Comptes
            </Button>
            <Button size="sm" variant="outline" disabled={orders.isError || !ordersData.length} onClick={() => exportXLSX("ressel_orders", ordersData)}>
              <Table className="w-3 h-3 mr-1" /> XLSX Commandes
            </Button>
          </div>
        </GlassCard>
        <GlassCard className="p-0 overflow-hidden">
          <LiveFeed height="h-48" />
        </GlassCard>
      </div>
    </div>
  );
}

function UsersTab({ users }: { users: ResselAccount[] }) {
  const [search, setSearch] = useState("");
  const filtered = users.filter((u) => u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));
  return (
    <GlassCard className="overflow-hidden">
      <div className="p-4 pb-0 flex flex-wrap items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher..." className="w-full bg-foreground/[0.04] border border-foreground/10 rounded-xl pl-9 pr-4 py-2 text-sm text-foreground placeholder:text-foreground/25 focus:outline-none focus:border-emerald-500/50 transition" />
        </div>
        <Button size="sm" variant="outline" disabled={!filtered.length} onClick={() => exportXLSX("ressel_users", filtered)}>
          <Table className="w-3 h-3 mr-1" /> XLSX
        </Button>
      </div>
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium">Utilisateur</th>
              <th className="text-left px-4 py-3 font-medium">Email</th>
              <th className="text-right px-4 py-3 font-medium">Rôle</th>
            </tr>
          </thead>
          <tbody>
            {!filtered.length && <tr><td colSpan={3} className="px-4 py-3 text-foreground/60">Aucun compte Ressel trouvé.</td></tr>}
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-foreground/[0.04] hover:bg-foreground/[0.02]">
                <td className="px-4 py-3 text-foreground font-medium">{u.name || "—"}</td>
                <td className="px-4 py-3 text-foreground/60">{u.email}</td>
                <td className="px-4 py-3 text-right"><span className={cn("text-[10px] px-2 py-0.5 rounded", u.role === "admin" ? "bg-amber-500/10 text-amber-400" : "text-foreground/60")}>{u.role}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}

function ConnectionsTab() {
  const { data: platforms = [], isLoading, isError, isFetching, refetch } = useResselPlatformConnections();
  if (isLoading) return <p role="status">Chargement des connexions…</p>;
  if (isError) return <ResselLoadError message="Impossible de charger les connexions." retry={() => void refetch()} retrying={isFetching} />;
  return (
    <div className="space-y-4">
      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-3">Connexions enregistrées</h2>
        {!platforms.length && <p>Aucune connexion enregistrée.</p>}
        <div className="grid md:grid-cols-2 gap-3">
          {platforms.map((p) => (
            <div key={p.id} className={cn("p-4 rounded-xl border", p.connected ? "border-foreground/10" : "border-foreground/5 opacity-60")}>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xl">{p.logo}</span>
                <div>
                  <p className="font-semibold text-foreground text-sm">{p.name}</p>
                  <span className={cn("text-[10px] px-2 py-0.5 rounded-full border", p.sync_status === "synced" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : p.sync_status === "error" ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-foreground/5 text-foreground/50 border-foreground/10")}>{p.sync_status ?? "Non renseigné"}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[11px] text-foreground/50">
                <span>API : {p.api_calls_used}/{p.api_calls_limit}</span>
                <span>Annonces : {p.total_listings}</span>
                <span>Ventes : {p.total_sales}</span>
                <span>Dernière synchronisation : {p.last_sync ?? "—"}</span>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}

function OrdersTab() {
  const { data: ordersData = [], isLoading, isError, isFetching, refetch } = useResselOrders();
  const [search, setSearch] = useState("");
  if (isLoading) return <p role="status">Chargement des commandes…</p>;
  if (isError) return <ResselLoadError message="Impossible de charger les commandes." retry={() => void refetch()} retrying={isFetching} />;
  return (
    <GlassCard className="overflow-hidden">
      <div className="p-4 pb-0">
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher commande..." className="w-full bg-foreground/[0.04] border border-foreground/10 rounded-xl pl-9 pr-4 py-2 text-sm text-foreground placeholder:text-foreground/25 focus:outline-none focus:border-emerald-500/50 transition" />
        </div>
      </div>
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium">ID</th>
              <th className="text-left px-4 py-3 font-medium">Produit</th>
              <th className="text-left px-4 py-3 font-medium">Client</th>
              <th className="text-right px-4 py-3 font-medium">Montant</th>
              <th className="text-right px-4 py-3 font-medium">Profit</th>
              <th className="text-center px-4 py-3 font-medium">Statut</th>
            </tr>
          </thead>
          <tbody>
            {ordersData.filter((o: any) => !search || o.product.toLowerCase().includes(search.toLowerCase())).map((o: any) => (
              <tr key={o.id} className="border-b border-foreground/[0.04]">
                <td className="px-4 py-3 text-foreground/60 text-xs">{o.id}</td>
                <td className="px-4 py-3 text-foreground font-medium">{o.product}</td>
                <td className="px-4 py-3 text-foreground/60">{o.customer}</td>
                <td className="px-4 py-3 text-right text-foreground">${o.amount.toFixed(2)}</td>
                <td className="px-4 py-3 text-right text-emerald-400">+${o.profit.toFixed(2)}</td>
                <td className="px-4 py-3 text-center"><span className={cn("text-[10px] px-2 py-0.5 rounded-full border", o.status === "livré" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border-amber-500/20")}>{o.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}

function LicensesTab() {
  const { user } = useAuth();
  const licenses = useQuery({
    queryKey: ["ressel", user?.id, "admin-licenses"],
    queryFn: async () => {
      const { data, error } = await supabase.from("license_keys")
        .select("id, plan, plan_label, status, activated_at")
        .or("plan.eq.ressel,plan_label.ilike.*Ressel*");
      if (error) throw error;
      return data ?? [];
    },
  });
  if (licenses.isPending) return <p role="status">Chargement des licences…</p>;
  if (licenses.isError) return <ResselLoadError message="Impossible de charger les licences." retry={() => void licenses.refetch()} retrying={licenses.isFetching} />;
  const resselKeys = licenses.data;
  return (
    <GlassCard className="overflow-hidden">
      <div className="p-4">
        <p className="text-sm text-foreground/50">{resselKeys.length} clés Ressel trouvées</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium">Plan</th>
              <th className="text-center px-4 py-3 font-medium">Statut</th>
              <th className="text-right px-4 py-3 font-medium">Activée le</th>
            </tr>
          </thead>
          <tbody>
            {resselKeys.map((k) => (
              <tr key={k.id} className="border-b border-foreground/[0.04]">
                <td className="px-4 py-3 text-foreground/60">{k.plan_label || k.plan}</td>
                <td className="px-4 py-3 text-center"><span className={cn("text-[10px] px-2 py-0.5 rounded-full border", k.status === "active" ? "bg-emerald-500/10 text-emerald-400" : k.status === "pending" ? "bg-amber-500/10 text-amber-400" : "bg-red-500/10 text-red-400")}>{k.status}</span></td>
                <td className="px-4 py-3 text-right text-foreground/60 text-xs">{k.activated_at ? new Date(k.activated_at).toLocaleDateString() : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}

function AnalyticsTab() {
  const orders = useResselOrders();
  if (orders.isPending) return <p role="status">Chargement des commandes…</p>;
  if (orders.isError) return <ResselLoadError message="Impossible de charger les statistiques." retry={() => void orders.refetch()} retrying={orders.isFetching} />;
  const byPlatform = new Map<string, number>();
  for (const order of orders.data) {
    const platform = order.platform || "Plateforme non renseignée";
    byPlatform.set(platform, (byPlatform.get(platform) ?? 0) + 1);
  }
  return (
      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-4">Commandes enregistrées par plateforme</h2>
        {!byPlatform.size && <p>Aucune commande enregistrée.</p>}
        <div className="space-y-3">
          {[...byPlatform].sort((a, b) => b[1] - a[1]).map(([p, count]) => (
            <div key={p} className="flex items-center justify-between text-sm">
              <span className="text-foreground/70">{p}</span>
              <span className="text-foreground/60">{count}</span>
            </div>
          ))}
        </div>
      </GlassCard>
  );
}

function SettingsTab() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const maintenance = useResselMaintenance(user?.id);
  const [change, setChange] = useState<{ expected: boolean; enabled: boolean } | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const saveMaintenance = async () => {
    if (!change) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("admin_set_ressel_maintenance", {
        p_expected: change.expected,
        p_enabled: change.enabled,
      });
      if (error || data !== change.enabled) {
        throw new Error(error?.message || "maintenance_update_failed");
      }
      queryClient.setQueryData(["ressel", user?.id, "maintenance"], change.enabled);
      void queryClient.invalidateQueries({ queryKey: ["ressel", user?.id, "admin-audit"] });
    } catch (err) {
      setError(err instanceof Error && err.message === "maintenance_status_changed"
        ? "Le réglage a changé entre-temps. Vérifiez son état avant de réessayer."
        : "Impossible de modifier la maintenance. Réessayez avec une nouvelle vérification.");
      void maintenance.refetch();
    } finally {
      setBusy(false);
      setChange(null);
    }
  };

  const startVerification = async () => {
    setBusy(true);
    try {
      const status = await getAdminTotpStatus();
      if (!status.enabled) {
        setError("Activez la double authentification dans l’onglet Sécurité de l’admin BizFactory.");
        setChange(null);
      } else if (status.verified) {
        await saveMaintenance();
      } else {
        setVerifyOpen(true);
      }
    } catch {
      setError("La vérification administrateur est indisponible.");
      setChange(null);
    } finally {
      setBusy(false);
    }
  };

  const mode = maintenance.data;
  return (
    <GlassCard className="p-5 space-y-4">
      <h2 className="font-grotesk font-semibold">Maintenance Ressel</h2>
      <p className="text-sm text-foreground/70">Suspend l’accès au tableau de bord des revendeurs. Les administrateurs conservent l’accès.</p>
      {maintenance.isError ? <ResselLoadError message="Impossible de lire l’état de la maintenance." retry={() => void maintenance.refetch()} retrying={maintenance.isFetching} />
        : mode === undefined ? <p role="status">Chargement du réglage…</p>
        : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status">Maintenance {mode ? "activée" : "désactivée"}.</p>
            <Button type="button" disabled={busy || !!change} onClick={() => {
              setError("");
              setChange({ expected: mode, enabled: !mode });
            }}>
              {mode ? "Désactiver la maintenance" : "Activer la maintenance"}
            </Button>
          </div>
        )}
      {error && <p role="alert" className="text-sm">{error}</p>}
      <AdminSensitiveConfirm
        open={!!change && !verifyOpen && !busy}
        title="Maintenance Ressel"
        description={change?.enabled ? "Suspendre l’accès des revendeurs au tableau de bord Ressel ?" : "Rétablir l’accès des revendeurs au tableau de bord Ressel ?"}
        confirmLabel="Continuer avec la vérification"
        onConfirm={startVerification}
        onCancel={() => setChange(null)}
      />
      <AdminVerifyModal
        open={verifyOpen}
        email={user?.email ?? ""}
        totpOnly
        onVerified={async () => { setVerifyOpen(false); await saveMaintenance(); }}
        onCancel={() => { setVerifyOpen(false); setChange(null); }}
      />
    </GlassCard>
  );
}

function LogsTab({ userId }: { userId: string }) {
  const logs = useQuery({
    queryKey: ["ressel", userId, "admin-audit"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ressel_admin_audit")
        .select("id, actor_name, maintenance_enabled, created_at")
        .order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <GlassCard className="p-5 space-y-4">
      <h2 className="font-grotesk font-semibold">Journal de maintenance</h2>
      {logs.isError ? <ResselLoadError message="Impossible de charger le journal." retry={() => void logs.refetch()} retrying={logs.isFetching} />
        : logs.isPending ? <p role="status">Chargement du journal…</p>
        : !logs.data.length ? <p>Aucun changement de maintenance enregistré.</p>
        : <ul className="space-y-2">
          {logs.data.map((log) => (
            <li key={log.id} className="text-sm">
              <time dateTime={log.created_at}>{new Date(log.created_at).toLocaleString("fr-FR")}</time>
              {" · "}{log.actor_name}{" · "}{log.maintenance_enabled ? "Maintenance activée" : "Maintenance désactivée"}
            </li>
          ))}
        </ul>}
    </GlassCard>
  );
}
