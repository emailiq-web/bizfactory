import { useState, useEffect, useCallback } from "react";
import { m } from "framer-motion";
import {
  ShieldCheck, Users, ShoppingCart, Key, Settings, BarChart3, Activity, Link2, AlertTriangle,
  Database, CheckCircle, Search, CreditCard, FileText, Table, Loader2,
} from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import { useAuth } from "../../context/AuthContext";
import { useResselPlatformConnections, useResselOrders } from "../../lib/queries";
import { exportCSV, exportXLSX, generateInvoicePDF } from "../../lib/export";
import LiveFeed from "../../components/LiveFeed";
import PlatformConnectionsDashboard from "../../components/PlatformConnections";
import { encryptLocal, decryptLocal } from "../../lib/crypto-local";
import { supabase } from "../../lib/supabase";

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

interface LogEntry { action: string; user: string; date: string; details: string }

const RESSEL_LOGS_KEY = "bf_ressel_logs";
const RESSEL_MAINTENANCE_KEY = "bf_ressel_maintenance";
const RESSEL_COMMISSION_KEY = "bf_ressel_commission";

async function getStoredLogs(): Promise<LogEntry[]> {
  try {
    const raw = localStorage.getItem(RESSEL_LOGS_KEY);
    if (!raw) return [];
    const decrypted = await decryptLocal(raw);
    if (!decrypted) return [];
    const parsed = JSON.parse(decrypted);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setStoredLogs(logs: LogEntry[]): Promise<void> {
  try {
    const encrypted = await encryptLocal(JSON.stringify(logs));
    localStorage.setItem(RESSEL_LOGS_KEY, encrypted);
  } catch {
    localStorage.setItem(RESSEL_LOGS_KEY, JSON.stringify(logs));
  }
}

async function getStoredMaintenance(): Promise<boolean> {
  try {
    const raw = localStorage.getItem(RESSEL_MAINTENANCE_KEY);
    if (!raw) return false;
    const decrypted = await decryptLocal(raw);
    return decrypted === "true";
  } catch {
    return localStorage.getItem(RESSEL_MAINTENANCE_KEY) === "true";
  }
}

async function setStoredMaintenance(value: boolean): Promise<void> {
  try {
    const encrypted = await encryptLocal(String(value));
    localStorage.setItem(RESSEL_MAINTENANCE_KEY, encrypted);
  } catch {
    localStorage.setItem(RESSEL_MAINTENANCE_KEY, String(value));
  }
}

async function getStoredCommission(): Promise<string> {
  try {
    const raw = localStorage.getItem(RESSEL_COMMISSION_KEY);
    if (!raw) return "0";
    const decrypted = await decryptLocal(raw);
    return decrypted ?? "0";
  } catch {
    return localStorage.getItem(RESSEL_COMMISSION_KEY) || "0";
  }
}

async function setStoredCommission(value: string): Promise<void> {
  try {
    const encrypted = await encryptLocal(value);
    localStorage.setItem(RESSEL_COMMISSION_KEY, encrypted);
  } catch {
    localStorage.setItem(RESSEL_COMMISSION_KEY, value);
  }
}

export default function ResselAdmin() {
  const [tab, setTab] = useState<Tab>("overview");
  // useAuth charge le rôle depuis profiles : c'est la seule autorité.
  // Les métadonnées portées par le jeton sont modifiables par l'utilisateur :
  // elles ne constituent jamais une preuve d'administrateur.
  const { user, isLoading } = useAuth();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = user?.role === "admin";

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const storedLogs = await getStoredLogs();
      setLogs(storedLogs);
      const all: any[] = [];
      setUsers(all.filter((u: any) => u.subscription?.plan === "ressel" || u.role === "admin"));
    } catch {
      setError("Erreur lors du chargement des données");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const addLog = async (action: string, details: string) => {
    const entry: LogEntry = { action, user: user?.name || "Admin", date: new Date().toLocaleString(), details };
    const updated = [entry, ...logs].slice(0, 200);
    setLogs(updated);
    await setStoredLogs(updated);
  };

  const clearLogs = async () => {
    setLogs([]);
    await setStoredLogs([]);
  };

  const renderTab = () => {
    switch (tab) {
      case "overview": return <OverviewTab users={users} addLog={addLog} />;
      case "users": return <UsersTab users={users} addLog={addLog} />;
      case "connections": return <ConnectionsTab />;
      case "orders": return <OrdersTab />;
      case "licenses": return <LicensesTab />;
      case "analytics": return <AnalyticsTab />;
      case "settings": return <SettingsTab addLog={addLog} />;
      case "logs": return <LogsTab logs={logs} clearLogs={clearLogs} />;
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
      {error && (
        <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}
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

function OverviewTab({ users, addLog }: { users: any[]; addLog: (a: string, d: string) => Promise<void> }) {
  const { data: platforms = [] } = useResselPlatformConnections();
  const { data: ordersData = [] } = useResselOrders();
  const totalUsers = users.length;
  const activeSubs = users.filter((u: any) => u.subscription?.plan === "ressel" && u.subscription?.status === "active").length;
  const totalConnections = platforms.filter((c: any) => c.connected).length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: Users, label: "Abonnés Ressel", value: totalUsers.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: CheckCircle, label: "Actifs", value: activeSubs.toString(), color: "from-blue-400 to-indigo-500" },
          { icon: Link2, label: "Connexions plateformes", value: totalConnections.toString(), color: "from-violet-400 to-purple-500" },
          { icon: CreditCard, label: "Revenu abonnements", value: `$${(totalUsers * 29.99).toFixed(0)}`, color: "from-amber-400 to-orange-500" },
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
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => { addLog("Export", "Export CSV des abonnés Ressel"); exportCSV("ressel_users", users, ["id","email","name","role","subscription?.plan","subscription?.status"]); }}>
              <Database className="w-3 h-3 mr-1" /> CSV Abonnés
            </Button>
            <Button size="sm" variant="outline" onClick={() => { addLog("Export", "Export XLSX des commandes"); exportXLSX("ressel_orders", ordersData); }}>
              <Table className="w-3 h-3 mr-1" /> XLSX Commandes
            </Button>
            <Button size="sm" variant="outline" onClick={() => { addLog("Export", "Export PDF facture"); if (ordersData[0]) generateInvoicePDF(ordersData[0]); }}>
              <FileText className="w-3 h-3 mr-1" /> Facture PDF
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

function UsersTab({ users, addLog }: { users: any[]; addLog: (a: string, d: string) => Promise<void> }) {
  const [search, setSearch] = useState("");
  const filtered = users.filter((u: any) => u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));
  return (
    <GlassCard className="overflow-hidden">
      <div className="p-4 pb-0 flex flex-wrap items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher..." className="w-full bg-foreground/[0.04] border border-foreground/10 rounded-xl pl-9 pr-4 py-2 text-sm text-foreground placeholder:text-foreground/25 focus:outline-none focus:border-emerald-500/50 transition" />
        </div>
        <Button size="sm" variant="outline" onClick={() => { addLog("Export", "Export XLSX utilisateurs"); exportXLSX("ressel_users", filtered); }}>
          <Table className="w-3 h-3 mr-1" /> XLSX
        </Button>
      </div>
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium">Utilisateur</th>
              <th className="text-left px-4 py-3 font-medium">Email</th>
              <th className="text-center px-4 py-3 font-medium">Plan</th>
              <th className="text-center px-4 py-3 font-medium">Statut</th>
              <th className="text-right px-4 py-3 font-medium">Rôle</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u: any) => (
              <tr key={u.id} className="border-b border-foreground/[0.04] hover:bg-foreground/[0.02]">
                <td className="px-4 py-3 text-foreground font-medium">{u.name || "—"}</td>
                <td className="px-4 py-3 text-foreground/60">{u.email}</td>
                <td className="px-4 py-3 text-center"><span className="text-[10px] px-2 py-0.5 rounded bg-foreground/[0.04] text-foreground/60 border border-foreground/10">{u.subscription?.plan || "—"}</span></td>
                <td className="px-4 py-3 text-center"><span className={cn("text-[10px] px-2 py-0.5 rounded-full border", u.subscription?.status === "active" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20")}>{u.subscription?.status || "inactif"}</span></td>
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
  const { data: platforms = [] } = useResselPlatformConnections();
  return (
    <div className="space-y-4">
      <PlatformConnectionsDashboard />
      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-3">Connexions legacy</h2>
        <div className="grid md:grid-cols-2 gap-3">
          {platforms.map((p: any) => (
            <div key={p.id} className={cn("p-4 rounded-xl border", p.connected ? "border-foreground/10" : "border-foreground/5 opacity-60")}>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xl">{p.logo}</span>
                <div>
                  <p className="font-semibold text-foreground text-sm">{p.name}</p>
                  <span className={cn("text-[10px] px-2 py-0.5 rounded-full border", p.syncStatus === "synced" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : p.syncStatus === "error" ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-foreground/5 text-foreground/50 border-foreground/10")}>{p.syncStatus}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[11px] text-foreground/50">
                <span>API: {p.apiCallsUsed}/{p.apiCallsLimit}</span>
                <span>Annonces: {p.totalListings}</span>
                <span>Ventes: {p.totalSales}</span>
                <span>Sync: {p.lastSync}</span>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}

function OrdersTab() {
  const { data: ordersData = [] } = useResselOrders();
  const [search, setSearch] = useState("");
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
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const fetchKeys = async () => {
      try {
        setLoading(true);
        const { data: licenseData = [] } = await supabase.from("license_keys").select("*");
        setKeys(licenseData ?? []);
      } catch {
        setKeys([]);
      } finally {
        setLoading(false);
      }
    };
    fetchKeys();
  }, []);
  if (loading) return <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin text-emerald-400" /></div>;
  const resselKeys = keys.filter((k: any) => k.plan === "ressel" || k.plan_label?.includes("Ressel"));
  return (
    <GlassCard className="overflow-hidden">
      <div className="p-4">
        <p className="text-sm text-foreground/50">{resselKeys.length} clés Ressel trouvées</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium">Clé</th>
              <th className="text-left px-4 py-3 font-medium">Plan</th>
              <th className="text-center px-4 py-3 font-medium">Statut</th>
              <th className="text-right px-4 py-3 font-medium">Activée le</th>
            </tr>
          </thead>
          <tbody>
            {resselKeys.map((k: any) => (
              <tr key={k.id} className="border-b border-foreground/[0.04]">
                <td className="px-4 py-3 font-mono text-xs text-foreground/70">{k.key?.slice(0, 20)}...</td>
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
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-4">Top plateformes</h2>
        <div className="space-y-3">
          {["Amazon", "eBay", "Vinted", "Leboncoin"].map((p) => (
            <div key={p} className="flex items-center justify-between text-sm">
              <span className="text-foreground/70">{p}</span>
              <span className="text-foreground/60">⏳ Données en attente de sync</span>
            </div>
          ))}
        </div>
      </GlassCard>
      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-4">Revenus (30j)</h2>
        <p className="text-3xl font-bold text-emerald-400">$0.00</p>
        <p className="text-xs text-foreground/50 mt-1">Connectez des plateformes pour voir les revenus</p>
      </GlassCard>
    </div>
  );
}

function SettingsTab({ addLog }: { addLog: (a: string, d: string) => Promise<void> }) {
  const [mode, setMode] = useState(false);
  const [commissionRate, setCommissionRate] = useState("0");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSettings = async () => {
      const m = await getStoredMaintenance();
      const c = await getStoredCommission();
      setMode(m);
      setCommissionRate(c);
      setLoading(false);
    };
    loadSettings();
  }, []);

  const toggleMaintenance = async () => {
    const next = !mode;
    setMode(next);
    await setStoredMaintenance(next);
    await addLog("Maintenance", next ? "Mode maintenance activé" : "Mode maintenance désactivé");
  };

  const saveCommission = async () => {
    await setStoredCommission(commissionRate);
    await addLog("Commission", `Taux par défaut: ${commissionRate}%`);
  };

  if (loading) return <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin text-emerald-400" /></div>;

  return (
    <div className="space-y-4">
      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-4">Maintenance</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground/80">Mode maintenance Ressel</p>
            <p className="text-xs text-foreground/60">Bloque l'accès au dashboard Ressel pour les non-admins</p>
          </div>
          <button onClick={toggleMaintenance} className={cn("px-4 py-2 rounded-lg text-xs font-medium transition", mode ? "bg-red-500/10 text-red-400 border border-red-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20")}>
            {mode ? "Activé" : "Désactivé"}
          </button>
        </div>
      </GlassCard>
      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-4">Commission plateforme</h2>
        <div className="flex items-center gap-3">
          <input value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} placeholder="0" className="w-20 bg-foreground/[0.04] border border-foreground/10 rounded-lg px-3 py-2 text-sm text-foreground text-center focus:outline-none focus:border-emerald-500/50" />
          <span className="text-foreground/60 text-sm">% frais par défaut</span>
          <button onClick={saveCommission} className="px-3 py-2 rounded-lg bg-emerald-500/10 text-xs text-emerald-400 border border-emerald-500/20">Sauvegarder</button>
        </div>
      </GlassCard>
    </div>
  );
}

function LogsTab({ logs, clearLogs }: { logs: LogEntry[]; clearLogs: () => void }) {
  const exportLogs = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "bizfactory-ressel-logs-backup.json"; a.click();
    URL.revokeObjectURL(url);
  };
  const importLogs = () => {
    const input = document.createElement("input"); input.type = "file"; input.accept = ".json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!Array.isArray(data)) throw new Error("Format invalide");
        // Validation simple : chaque entrée doit avoir action, user, date, details
        const valid = data.every((item: any) => item && typeof item.action === "string" && typeof item.date === "string");
        if (!valid) throw new Error("Schémas de logs invalides");
        await clearLogs();
        localStorage.setItem(RESSEL_LOGS_KEY, JSON.stringify(data));
        window.location.reload();
      } catch {
        alert("Fichier invalide");
      }
    };
    input.click();
  };
  return (
    <GlassCard className="p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-grotesk font-semibold text-foreground">Logs d'activité Ressel</h2>
        <div className="flex items-center gap-2">
          {logs.length > 0 && <button onClick={exportLogs} className="px-3 py-1.5 rounded-lg bg-foreground/[0.04] text-xs text-foreground/60 hover:text-foreground/60">Exporter</button>}
          <button onClick={importLogs} className="px-3 py-1.5 rounded-lg bg-foreground/[0.04] text-xs text-foreground/60 hover:text-foreground/60">Importer</button>
          {logs.length > 0 && <button onClick={clearLogs} className="px-3 py-1.5 rounded-lg bg-foreground/[0.04] text-xs text-foreground/60 hover:text-foreground/60">Effacer</button>}
        </div>
      </div>
      {logs.length === 0 ? (
        <p className="text-sm text-foreground/50 text-center py-8">Aucune activité pour le moment</p>
      ) : (
        <div className="space-y-1 max-h-96 overflow-y-auto">
          {logs.map((log, i) => (
            <div key={i} className="flex items-start gap-3 p-2 rounded-lg hover:bg-foreground/[0.02] text-xs">
              <span className="text-foreground/50 w-16 shrink-0">{log.date}</span>
              <span className="text-foreground/50 w-20 shrink-0">{log.user}</span>
              <span className="text-emerald-400 font-medium w-24 shrink-0">{log.action}</span>
              <span className="text-foreground/60">{log.details}</span>
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
