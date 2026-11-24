import { Fragment, useState, useEffect, useCallback, lazy, Suspense } from "react";
import {
  Users, BarChart3, Crown, ShoppingCart, Key, Tag, Star, Zap,
  MessageSquare, Mail, History, Wrench, ShieldCheck, Flag, Activity, KeyRound, Loader2, Store,
  LayoutDashboard, ShieldAlert, Database, Megaphone, Radio,
  BellRing, UsersRound, CreditCard, Radar, Sparkles,
} from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { AdminVerifyModal } from "../../components/AdminVerifyModal";
import { AdminSensitiveConfirm } from "../../components/AdminSensitiveConfirm";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
import { cn } from "../../lib/utils";
import { useTranslation } from "../../lib/i18n";
import { useToast } from "../../components/Toast";
import { sumPaidOrders } from "../../lib/paidSales";
import type { User, PlanId, PlanFeature, LicenseKey, Coupon, SiteSettings, ActivityLog, Review, WebhookLog, Ticket } from "../../lib/types";
import { DEFAULT_FEATURES } from "./admin/shared";
import { AdminProvider, type SensitiveAdminAction } from "./admin/AdminContext";
import "./admin/admin-dashboard.css";
import type { AdminContextValue } from "./admin/AdminContext";
import { emitLicenseEvent, emitUserEvent } from "../../lib/event-emitters";
import {
  getAdminTotpStatus,
  setupAdminTotp,
  enableAdminTotp,
  disableAdminTotp,
} from "../../lib/admin2fa";

type Tab = "overview" | "actions" | "customers" | "payments" | "radar" | "bizia" | "live" | "users" | "plans" | "orders" | "licenses" | "coupons" | "reviews" | "webhooks" | "tickets" | "newsletter" | "logs" | "stats" | "settings" | "admins" | "features" | "health" | "apikeys" | "stores" | "security" | "maintenance" | "announcements" | "integrations" | "backup";

const TABS_LOADERS: Record<string, () => Promise<any>> = {
  overview: () => import("./admin/tabs/OverviewTab.tsx"),
  actions: () => import("./admin/tabs/ActionCenterTab.tsx"),
  customers: () => import("./admin/tabs/CustomersTab.tsx"),
  payments: () => import("./admin/tabs/PaymentsTab.tsx"),
  radar: () => import("./admin/tabs/RadarTab.tsx"),
  bizia: () => import("./admin/tabs/BiziaTab.tsx"),
  live: () => import("./admin/tabs/LiveTab.tsx"),
  users: () => import("./admin/tabs/UsersTab.tsx"),
  plans: () => import("./admin/tabs/PlansTab.tsx"),
  coupons: () => import("./admin/tabs/CouponsTab.tsx"),
  orders: () => import("./admin/tabs/OrdersTab.tsx"),
  licenses: () => import("./admin/tabs/LicensesTab.tsx"),
  reviews: () => import("./admin/tabs/ReviewsTab.tsx"),
  webhooks: () => import("./admin/tabs/WebhooksTab.tsx"),
  tickets: () => import("./admin/tabs/TicketsTab.tsx"),
  stores: () => import("./admin/tabs/StoresTab.tsx"),
  newsletter: () => import("./admin/tabs/NewsletterTab.tsx"),
  logs: () => import("./admin/tabs/LogsTab.tsx"),
  stats: () => import("./admin/tabs/StatsTab.tsx"),
  settings: () => import("./admin/tabs/SettingsTab.tsx"),
  admins: () => import("./admin/tabs/AdminsTab.tsx"),
  features: () => import("./admin/tabs/FeaturesTab.tsx"),
  health: () => import("./admin/tabs/HealthTab.tsx"),
  apikeys: () => import("./admin/tabs/ApiKeysTab.tsx"),
  security: () => import("./admin/tabs/SecurityTab.tsx"),
  maintenance: () => import("./admin/tabs/MaintenanceTab.tsx"),
  announcements: () => import("./admin/tabs/AnnouncementsTab.tsx"),
  integrations: () => import("./admin/tabs/IntegrationsTab.tsx"),
  backup: () => import("./admin/tabs/BackupTab.tsx"),
};
const Tabs: Record<string, any> = {};
Object.keys(TABS_LOADERS).forEach((key) => {
  Tabs[key] = lazy(TABS_LOADERS[key]);
});

const TAB_ICONS: Record<string, any> = {
  overview: BarChart3, actions: BellRing, customers: UsersRound, payments: CreditCard,
  radar: Radar, bizia: Sparkles, live: Radio, users: Users, plans: Crown, orders: ShoppingCart,
  licenses: Key, coupons: Tag, reviews: Star, webhooks: Zap,
  tickets: MessageSquare, stores: Store, newsletter: Mail, logs: History, stats: BarChart3,
  settings: Wrench, admins: ShieldCheck, features: Flag, health: Activity, apikeys: KeyRound,
  security: ShieldAlert, maintenance: Wrench, announcements: Megaphone, integrations: ShieldCheck, backup: Database,
};

const TABS: { key: Tab; label: string; group?: string }[] = [
  { key: "overview", label: "Vue d'ensemble" },
  { key: "actions", label: "À traiter", group: "Priorités" },
  { key: "customers", label: "Fiche client 360°", group: "Priorités" },
  { key: "payments", label: "Paiements réels", group: "Priorités" },
  { key: "radar", label: "Radar clients", group: "Priorités" },
  { key: "bizia", label: "Assistant Bizia", group: "Priorités" },
  { key: "live", label: "Temps réel" },
  { key: "users", label: "Utilisateurs" },
  { key: "stores", label: "Boutiques" },
  { key: "plans", label: "Plans & Features" },
  { key: "coupons", label: "Coupons" },
  { key: "orders", label: "Commandes" },
  { key: "licenses", label: "Licences" },
  { key: "reviews", label: "Avis" },
  { key: "webhooks", label: "Webhooks" },
  { key: "tickets", label: "Support" },
  { key: "newsletter", label: "Newsletter" },
  { key: "logs", label: "Journal" },
  { key: "stats", label: "Statistiques" },
  { key: "settings", label: "Paramètres" },
  { key: "admins", label: "Admins" },
  { key: "features", label: "Feature Flags" },
  { key: "health", label: "Santé" },
  { key: "apikeys", label: "API Keys" },
  { key: "security", label: "Sécurité" },
  { key: "maintenance", label: "Maintenance" },
  { key: "announcements", label: "Annonces" },
  { key: "integrations", label: "Intégrations" },
  { key: "backup", label: "Sauvegardes" },
];

export default function Admin() {
  const [tab, setTab] = useState<Tab>("overview");
  const [navSearch, setNavSearch] = useState("");
  const [stores, setStores] = useState<any[]>([]);
  const [focusedCustomerId, setFocusedCustomerId] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [licenses, setLicenses] = useState<LicenseKey[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalStores: 0, totalOrders: 0, totalRevenue: 0, totalProducts: 0, totalLicenseKeys: 0, activeSubscriptions: 0 });
  const [dataState, setDataState] = useState<{ loading: boolean; failures: string[] }>({ loading: true, failures: [] });
  const [features, setFeatures] = useState<Record<PlanId, PlanFeature[]>>(DEFAULT_FEATURES);
  const [featuresRev, setFeaturesRev] = useState(0);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [redemptions, setRedemptions] = useState<{ code: string; email: string; plan: string; discount: number; date: string }[]>([]);
  const [showNewCoupon, setShowNewCoupon] = useState(false);
  const [newCoupon, setNewCoupon] = useState({ code: "", type: "percentage" as "percentage" | "fixed", value: 0, max_uses: 100, expires_at: "", min_amount: 0, plan_ids: [] as string[] });
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({} as SiteSettings);
  const [newAdmin, setNewAdmin] = useState({ email: "", name: "", password: "" });
  const [adminMsg, setAdminMsg] = useState("");
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<WebhookLog[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [newsletterSubject, setNewsletterSubject] = useState("");
  const [newsletterBody, setNewsletterBody] = useState("");
  const [newsletterSending, setNewsletterSending] = useState(false);
  const [newsletterSent, setNewsletterSent] = useState(false);
  const refresh = (name: string) => {
    if (name === "reviews") setReviews([]);
    if (name === "webhooks") setWebhookLogs([]);
    if (name === "tickets") setTickets([]);
  };
  const [totpStep, setTotpStep] = useState<"idle" | "setup" | "confirm" | "done">("idle");
  const [totpSecret, setTotpSecret] = useState("");
  const [totpQR, setTotpQR] = useState("");
  const [totpConfirmCode, setTotpConfirmCode] = useState("");
  const [totpError, setTotpError] = useState("");
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [adminVerified, setAdminVerified] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<SensitiveAdminAction | null>(null);
  const [confirmation, setConfirmation] = useState<{ action: SensitiveAdminAction; description: string } | null>(null);
  const [totpLoading, setTotpLoading] = useState(false);
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (tab === "logs") {
      supabase.from("activity_logs").select("id, action, details, user_email, user_name, created_at").then(({ data: logs }) => setLogs(logs || []));
    }
    if (tab === "orders") {
      supabase.from("orders").select("id, store_id, customer_name, customer_email, customer_address, items, subtotal, shipping, total, order_currency, status, payment_status, payment_mode, stripe_payment_id, notes, created_at").then(({ data: orders }) => setAllOrders(orders || []));
    }
    if (tab === "reviews") {
      supabase.from("reviews").select("id, store_id, product_id, product_name, customer_name, customer_email, rating, comment, status, created_at").then(({ data: rv }) => setReviews(rv || []));
    }
    if (tab === "webhooks") {
      supabase.from("webhook_logs").select("id, provider, event, payload, status, created_at").then(({ data: wh }) => setWebhookLogs(wh || []));
    }
    if (tab === "tickets") {
      supabase.from("tickets").select("id, subject, message, customer_name, customer_email, status, priority, created_at, updated_at, replies").then(({ data: tk }) => setTickets(tk || []));
    }
  }, [tab]);

  const checkTotpStatus = useCallback(async () => {
    try {
      const status = await getAdminTotpStatus();
      setTotpEnabled(status.enabled);
      setAdminVerified(status.verified);
    } catch {
      // Statut indisponible : échec fermé pour les actions sensibles.
      setTotpEnabled(false);
      setAdminVerified(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setDataState({ loading: true, failures: [] });
    try {
    // Colonnes explicites : aucun secret ni champ privilégié ne doit être
    // exposé par un `select("*")` (les secrets 2FA ont été déplacés en base).
    const { data: allUsers, error: usersError } = await supabase.from("profiles").select("id, email, name, role, license_key, license_active, created_at");
    setUsers(allUsers || []);
    const { data: allStores, error: storesError } = await supabase.from("stores").select("id, user_id, name, status, deploy_status, total_revenue, created_at");
    setStores(allStores || []);
    const { data: orders, error: ordersError } = await supabase.from("orders").select("id, store_id, customer_name, customer_email, customer_address, items, subtotal, shipping, total, order_currency, status, payment_status, payment_mode, stripe_payment_id, notes, created_at");
    setAllOrders(orders || []);
    const { data: licences, error: licensesError } = await supabase.from("license_keys").select("id, key, plan, plan_label, price_paid, is_lifetime, status, activated_at, email_sent, activated_by, created_at");
    setLicenses(licences || []);
    const { data: cps } = await supabase.from("coupons").select("id, code, type, value, min_amount, max_uses, used_count, expires_at, active, plan_ids, created_at");
    setCoupons(cps || []);
    const { data: rd } = await supabase.from("purchases").select("id, user_id, type, item_name, item_id, amount, date, status, license_key, created_at");
    setRedemptions((rd || []).map((p: any) => ({
      code: p.item_id || p.id,
      email: p.user_id || "",
      plan: p.item_name || p.type || "",
      discount: p.amount || 0,
      date: p.date || p.created_at || "",
    })));
    const { data: s } = await supabase.from("site_settings").select("id, maintenance_mode, maintenance_message, maintenance_end, opening_timer, opening_message, registration_open, site_name, site_description, global_feature_flags, announcement, announcement_type, updated_at").single();
    setSiteSettings(s || ({} as SiteSettings));
    const { data: rv } = await supabase.from("reviews").select("id, store_id, product_id, product_name, customer_name, customer_email, rating, comment, status, created_at");
    setReviews(rv || []);
    const { data: wh } = await supabase.from("webhook_logs").select("id, provider, event, payload, status, created_at");
    setWebhookLogs(wh || []);
    const { data: tk, error: ticketsError } = await supabase.from("tickets").select("id, subject, message, customer_name, customer_email, status, priority, created_at, updated_at, replies");
    setTickets(tk || []);
    setStats({
      totalUsers: (allUsers || []).length,
      totalStores: (allStores || []).length,
      totalOrders: (orders || []).length,
      totalRevenue: sumPaidOrders(orders || []),
      totalProducts: (allStores || []).reduce((sum: number, s: any) => sum + (s.products_count || 0), 0),
      totalLicenseKeys: (licences || []).length,
      activeSubscriptions: (allUsers || []).filter((u: any) => u.subscription?.status === "active").length,
    });
    setFeatures(DEFAULT_FEATURES);
    setDataState({ loading: false, failures: [usersError && "users", storesError && "stores", ordersError && "orders", licensesError && "licenses", ticketsError && "tickets"].filter((value): value is string => Boolean(value)) });
    } catch {
      setDataState({ loading: false, failures: ["users", "stores", "orders", "licenses", "tickets"] });
    }
  }, []);

  // Les fonctions sont déclarées avant l'effet qui les appelle.
  useEffect(() => {
    if (user?.role !== "admin") return;
    loadData();
    checkTotpStatus();
  }, []);

  const applyPlanChange = async (userId: string, plan: string) => {
    // Le navigateur n'écrit plus jamais dans profiles.role : la RPC vérifie
    // le rôle admin et une preuve TOTP récente côté base.
    const { error } = await supabase.rpc("admin_set_user_role", { p_user_id: userId, p_role: plan });
    if (error) {
      toast("error", `Changement de plan refusé : ${error.message}`);
      return;
    }
    const { data: updated } = await supabase.from("profiles").select("id, email, name, role, license_key, license_active, created_at");
    setUsers(updated || []);
    const u = (updated || []).find((x: any) => x.id === userId);
    emitUserEvent("plan_change", { email: u?.email || userId, plan });
  };

  const runSensitiveAction = async (action: SensitiveAdminAction) => {
    switch (action.kind) {
      case "plan":
        await applyPlanChange(action.userId, action.plan);
        break;
      case "revokeLicense": {
        const lic = licenses.find((l: any) => l.id === action.keyId);
        const prev = licenses;
        // Mise à jour optimiste, rollback immédiat si la RPC refuse.
        setLicenses(prev.map((l: any) => l.id === action.keyId ? { ...l, status: "revoked" } : l));
        try {
          // RPC security definer : le navigateur n'a aucun droit d'écriture
          // sur license_keys, et la RPC revérifie rôle + preuve récente.
          const { error } = await supabase.rpc("admin_revoke_license_key", { p_key_id: action.keyId });
          if (error) throw error;
          toast("success", "Licence révoquée");
          if (lic) emitLicenseEvent("revoke", lic);
        } catch (err: any) {
          setLicenses(prev);
          toast("error", "Échec de la révocation", err?.message);
        }
        break;
      }
      case "clearLogs": {
        const { error } = await supabase.from("activity_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
        if (error) { toast("error", "Suppression refusée", error.message); return; }
        setLogs([]);
        toast("success", "Journal effacé");
        break;
      }
      case "clearWebhooks": {
        const { error } = await supabase.from("webhook_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
        if (error) { toast("error", "Suppression refusée", error.message); return; }
        refresh("webhooks");
        toast("success", "Journal des webhooks effacé");
        break;
      }
    }
  };

  /** Toute action sensible passe par une confirmation explicite puis une preuve TOTP. */
  const requestSensitiveAction = (action: SensitiveAdminAction, description: string) => {
    setConfirmation({ action, description });
  };

  const executeConfirmedAction = async () => {
    const action = confirmation?.action ?? null;
    setConfirmation(null);
    if (!action) return;
    try {
      // Re-vérification à chaque action : une preuve ancienne ne suffit pas.
      const status = await getAdminTotpStatus();
      setTotpEnabled(status.enabled);
      setAdminVerified(status.verified);
      if (!status.enabled) {
        toast("error", "Activez la 2FA dans l'onglet Sécurité avant cette action.");
        return;
      }
      if (!status.verified) {
        setPendingAction(action);
        setProofOpen(true);
        return;
      }
      await runSensitiveAction(action);
    } catch {
      toast("error", "Vérification 2FA indisponible : action refusée.");
    }
  };

  const changeUserPlan = (userId: string, plan: string) =>
    requestSensitiveAction({ kind: "plan", userId, plan }, `Modifier le rôle de ce compte en « ${plan} » ?`);
  const revokeLicense = (keyId: string) =>
    requestSensitiveAction({ kind: "revokeLicense", keyId }, "Révoquer définitivement cette clé de licence ?");

  const handleProofVerified = async () => {
    setProofOpen(false);
    setAdminVerified(true);
    const pending = pendingAction;
    setPendingAction(null);
    if (pending) await runSensitiveAction(pending);
  };
  const toggleUserSubStatus = async (userId: string, status: string) => {
    const newStatus = status === "active" ? "paused" : "active";
    // Aucune écriture client dans les droits d'abonnement : cette action est
    // un événement d'audit, la modification réelle passe par le serveur.
    const { data: updated } = await supabase.from("profiles").select("id, email, name, role, license_key, license_active, created_at");
    setUsers(updated || []);
    const u = (updated || []).find((x: any) => x.id === userId);
    emitUserEvent(newStatus, { email: u?.email || userId });
  };
  const handleTotpSetup = async () => {
    setTotpLoading(true);
    setTotpError("");
    try {
      const setup = await setupAdminTotp();
      setTotpSecret(setup.secret);
      setTotpQR(setup.otpauth);
      setTotpStep("setup");
    } catch (e) {
      setTotpError(e instanceof Error ? e.message : "Erreur setup");
    } finally {
      setTotpLoading(false);
    }
  };
  const handleTotpEnable = async () => {
    if (totpConfirmCode.length !== 6) { setTotpError("Code invalide"); return; }
    setTotpLoading(true);
    setTotpError("");
    try {
      await enableAdminTotp(totpConfirmCode);
      setTotpEnabled(true);
      setTotpStep("done");
      setTimeout(() => setTotpStep("idle"), 2000);
      toast("success", "2FA activée");
    } catch (e) {
      setTotpError(e instanceof Error ? e.message : "Erreur activation");
    } finally {
      setTotpLoading(false);
    }
  };
  const handleTotpDisable = async () => {
    if (totpConfirmCode.length !== 6) { setTotpError("Code invalide"); return; }
    setTotpLoading(true);
    setTotpError("");
    try {
      await disableAdminTotp(totpConfirmCode);
      setTotpEnabled(false);
      setTotpStep("done");
      setTimeout(() => setTotpStep("idle"), 2000);
      toast("success", "2FA désactivée");
    } catch (e) {
      setTotpError(e instanceof Error ? e.message : "Erreur désactivation");
    } finally {
      setTotpLoading(false);
    }
  };

  if (user?.role !== "admin") {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <GlassCard className="p-8 text-center max-w-md">
          <ShieldCheck className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="font-grotesk text-xl font-semibold text-foreground mb-2">Accès restreint</h2>
          <p className="text-sm text-foreground/60 mb-4">Vous n'avez pas les permissions nécessaires pour accéder à ce panneau.</p>
        </GlassCard>
      </div>
    );
  }

  // L'utilisateur du AuthContext (rôle libre, licence nullable) est mappé vers le
  // type canonique User attendu par le contexte admin (rôle "admin" | "user",
  // licence optionnelle). Seuls ces champs sont consommés par les onglets admin.
  const adminUser: User | null = user ? {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role === "admin" ? "admin" : "user",
    license_key: user.license_key ?? undefined,
    license_active: user.license_active,
    subscription: user.subscription,
    referral_code: user.referral_code,
    referred_by: user.referred_by,
    referral_credits: user.referral_credits,
    trial_end: user.trial_end,
  } : null;

  const ctx: AdminContextValue = {
    t, toast, user: adminUser, users, setUsers, licenses, setLicenses, allOrders, setAllOrders, stats, dataState,
    features, setFeatures, featuresRev, setFeaturesRev,
    coupons, setCoupons, redemptions, setRedemptions,
    siteSettings, setSiteSettings, logs, setLogs, reviews, setReviews,
    webhookLogs, setWebhookLogs, tickets, setTickets,
    stores, setStores, focusedCustomerId, setFocusedCustomerId,
    requestSensitiveAction, changeUserPlan, revokeLicense, toggleUserSubStatus, refresh,
    adminMsg, setAdminMsg, newAdmin, setNewAdmin,
    showNewCoupon, setShowNewCoupon, newCoupon, setNewCoupon,
    newsletterSubject, setNewsletterSubject, newsletterBody, setNewsletterBody,
    newsletterSending, setNewsletterSending, newsletterSent, setNewsletterSent,
    totpStep, setTotpStep, totpSecret, setTotpSecret, totpQR, setTotpQR,
    totpConfirmCode, setTotpConfirmCode, totpError, setTotpError,
    totpEnabled, setTotpEnabled, adminVerified, totpLoading, setTotpLoading,
    handleTotpSetup, handleTotpEnable, handleTotpDisable,
  };

  const visibleTabs = TABS.filter(({ label }) => label.toLocaleLowerCase().includes(navSearch.toLocaleLowerCase().trim()));

  return (
    <AdminProvider value={ctx}>
      <div className="admin-workspace">
        <aside className="admin-nav" aria-label="Navigation administration">
          <div className="admin-brand"><span className="admin-brand-mark">B</span><span>BizFactory<small>ESPACE ADMIN</small></span></div>
          <label className="admin-search"><span className="sr-only">Rechercher une rubrique</span><input value={navSearch} onChange={(event) => setNavSearch(event.target.value)} placeholder="Rechercher une rubrique..." /></label>
          <div className="admin-nav-label">ESPACE DE GESTION <span>{visibleTabs.length} rubriques</span></div>
          <nav className="admin-nav-list">
            {visibleTabs.map(({ key, label, group }, index) => {
              const Icon = TAB_ICONS[key];
              const previousGroup = index > 0 ? visibleTabs[index - 1].group : undefined;
              const showGroup = Boolean(group) && group !== previousGroup;
              return (
                <Fragment key={key}>
                  {showGroup && <p className="admin-nav-label admin-nav-group">{group}</p>}
                  <button
                    onClick={() => setTab(key)}
                    aria-current={tab === key ? "page" : undefined}
                    className={cn("admin-nav-item", tab === key && "is-active")}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                </Fragment>
              );
            })}
            {navSearch.trim() && visibleTabs.length === 0 && <p className="admin-nav-empty">Aucune rubrique trouvée pour « {navSearch.trim()} ».</p>}
          </nav>
            <a
              href="/dashboard"
              className="admin-nav-item admin-return"
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>Dashboard</span>
            </a>
        </aside>
        <main className="admin-main">
          <nav className="admin-topbar" aria-label="Accès principaux">
            <span className="admin-topbar-brand"><span className="admin-topbar-dot" /> BIZFACTORY <small> / ADMIN</small></span>
            <div className="admin-topbar-links">
              {TABS.filter(({ key }) => ["overview", "actions", "customers", "payments", "bizia"].includes(key)).map(({ key, label }) => {
                const Icon = TAB_ICONS[key];
                return <button type="button" key={key} onClick={() => setTab(key)} className={cn("admin-topbar-link", tab === key && "is-active")} aria-current={tab === key ? "page" : undefined}><Icon size={15} /><span>{label}</span></button>;
              })}
            </div>
          </nav>
          <header className="admin-heading">
            <div><p className="admin-eyebrow">BIZFACTORY / ADMINISTRATION</p><h1>{TABS.find((item) => item.key === tab)?.label}</h1><p>Pilotez votre activité et gérez votre plateforme.</p></div>
            <div className="admin-profile"><span className="admin-avatar">{(user.name || user.email || "A").charAt(0).toUpperCase()}</span><span><strong>{user.name || "Administrateur"}</strong><small>Administrateur</small></span><ShieldCheck size={17} /></div>
          </header>
          <div className="admin-content">
            <Suspense fallback={
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
              </div>
            }>
              {TABS.map(({ key }) => {
                const Comp = Tabs[key];
                return tab === key ? <Comp key={key} onNavigate={setTab} /> : null;
              })}
            </Suspense>
          </div>
        </main>
      </div>
      <AdminSensitiveConfirm
        open={Boolean(confirmation)}
        title="Action sensible"
        description={confirmation?.description ?? ""}
        confirmLabel="Continuer avec la vérification"
        onConfirm={executeConfirmedAction}
        onCancel={() => setConfirmation(null)}
      />
      <AdminVerifyModal
        open={proofOpen}
        email={user?.email ?? ""}
        totpOnly
        onVerified={handleProofVerified}
        onCancel={() => {
          setProofOpen(false);
          setPendingAction(null);
        }}
      />
    </AdminProvider>
  );
}

