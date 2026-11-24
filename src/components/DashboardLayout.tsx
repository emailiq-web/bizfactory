import { useState, useMemo, useEffect, useCallback } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Sparkles, Store, Package, ShoppingCart, ShoppingBag, Globe, BarChart2, CalendarIcon,
  Megaphone, Heart, Settings, LogOut, Menu, X, Zap, TrendingUp,
  Wallet, Users, Image, ShieldCheck, Share2, Trophy, Crown, Lock, Send, ChevronDown,
} from "lucide-react";
import { cn } from "../lib/utils";
import { OnboardingWizard, useOnboarding } from "./OnboardingWizard";
import { Breadcrumbs } from "./Breadcrumbs";
import { GlobalSearch } from "./GlobalSearch";
import { supabase } from "../lib/supabase";
import { useCurrentUser } from "../lib/queries";
import { useTranslation } from "../lib/i18n";
import { useAuth } from "../context/AuthContext";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { BottomNavBar } from "./ui/bottom-nav-bar";
import { Button } from "./ui/button";
import type { PlanId } from "../lib/types";
import {
  PLAN_LEVEL,
  fetchFlags,
  getFeatureStatus,
  isFeatureVisible,
  readCachedFlags,
  type GlobalFeatureFlags,
} from "../lib/featureFlags";

const FEATURE_BADGE: Record<string, { label: string; className: string }> = {
  new: { label: "NEW", className: "bg-[#c084fc]/20 text-[#c084fc] border border-[#c084fc]/40" },
  beta: { label: "BETA", className: "bg-[#a56afc]/20 text-[#a56afc] border border-[#a56afc]/40" },
};

type NavItem = {
  to: string; icon: any; labelKey: string; end?: boolean; badge?: string; minPlan?: PlanId; featureKey?: string;
  /** Étape du parcours principal « une boutique prête à vendre en 5 minutes ». */
  step?: number; stepLabel?: string;
};

/**
 * Le parcours principal est volontairement court : cinq étapes, du concept à la
 * mise en vente. Il reste accessible quel que soit le plan. Les autres rubriques
 * ne disparaissent pas, elles sont regroupées sous « Outils avancés ».
 */
const primaryNavItems: NavItem[] = [
  { to: "/dashboard", icon: LayoutDashboard, labelKey: "sidebar.overview", end: true, minPlan: "free" },
  { to: "/ai-generator", icon: Sparkles, labelKey: "sidebar.ai_generator", badge: "NEW", minPlan: "free", featureKey: "ai_generator", step: 1, stepLabel: "Décrivez votre idée" },
  { to: "/my-store", icon: Store, labelKey: "sidebar.my_store", minPlan: "free", step: 2, stepLabel: "Votre boutique" },
  { to: "/products", icon: Package, labelKey: "sidebar.products", minPlan: "free", step: 3, stepLabel: "Vos produits" },
  { to: "/orders", icon: ShoppingCart, labelKey: "sidebar.orders", minPlan: "free", step: 4, stepLabel: "Paiements & commandes" },
  { to: "/conversion", icon: TrendingUp, labelKey: "sidebar.conversion", minPlan: "free", step: 5, stepLabel: "Prêt à vendre" },
  { to: "/settings", icon: Settings, labelKey: "sidebar.settings", minPlan: "free" },
];

const advancedNavItems: NavItem[] = [
  { to: "/ai-builder", icon: Sparkles, labelKey: "sidebar.ai_builder", badge: "NEW", minPlan: "free", featureKey: "ai_builder" },
  { to: "/builder", icon: Sparkles, labelKey: "sidebar.builder", badge: "BETA", minPlan: "free", featureKey: "ai_builder" },
  { to: "/analytics", icon: TrendingUp, labelKey: "sidebar.analytics", badge: "LIVE", minPlan: "starter", featureKey: "analytics_advanced" },
  { to: "/marketing", icon: Megaphone, labelKey: "sidebar.marketing", badge: "IA", minPlan: "starter", featureKey: "marketing" },
  { to: "/packs", icon: Globe, labelKey: "sidebar.packs", minPlan: "starter", featureKey: "pack_access" },
  { to: "/my-packs", icon: ShoppingBag, labelKey: "sidebar.my_packs", minPlan: "free" },
  { to: "/payouts", icon: Wallet, labelKey: "sidebar.payouts", badge: "NEW", minPlan: "starter", featureKey: "payouts" },
  { to: "/aliexpress-import", icon: Globe, labelKey: "AliExpress Import", badge: "NEW", minPlan: "free", featureKey: "aliexpress_import" },
  { to: "/ai-image", icon: Image, labelKey: "ai_image.title", badge: "NEW", minPlan: "starter", featureKey: "ai_image_gen" },
  { to: "/compare-packs", icon: BarChart2, labelKey: "sidebar.compare", minPlan: "pro" },
  { to: "/team", icon: Users, labelKey: "sidebar.team", minPlan: "pro", featureKey: "team_members" },
  { to: "/affiliate", icon: Share2, labelKey: "affiliate.title", minPlan: "pro", featureKey: "affiliate_program" },
  { to: "/achievements", icon: Trophy, labelKey: "Achievements", minPlan: "free" },
  { to: "/leaderboard", icon: Trophy, labelKey: "Leaderboard", minPlan: "free" },
  { to: "/calendar", icon: CalendarIcon, labelKey: "sidebar.calendar", minPlan: "free" },
  { to: "/favorites", icon: Heart, labelKey: "sidebar.favorites", minPlan: "free" },
  { to: "/telegram-scraper", icon: Send, labelKey: "Telegram Scraper", badge: "NEW", minPlan: "free", featureKey: "telegram_scraper" },
  { to: "/ressel", icon: TrendingUp, labelKey: "Ressel", badge: "NEW", minPlan: "ressel", featureKey: "ressel" },
];

const allNavItems: NavItem[] = [...primaryNavItems, ...advancedNavItems];

// Module-level : référence stable pour les useMemo, sans recréation à chaque rendu.
const MOBILE_NAV_PATHS = ["/ai-generator", "/my-store", "/products", "/orders", "/conversion"];

// Libelles courts de la barre mobile : 5 boutons a 320 px laissent ~48 px au
// libelle de l'etape active. L'aria-label complet reste celui de itemLabel.
const MOBILE_SHORT_LABELS: Record<string, string> = {
  "/ai-generator": "Idée",
  "/my-store": "Boutique",
  "/products": "Produits",
  "/orders": "Payer",
  "/conversion": "Vendre",
};

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: user } = useCurrentUser();
  const { t } = useTranslation();
  const { done: onboardingDone, setDone: setOnboardingDone } = useOnboarding();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const userPlan = (user?.subscription?.plan ?? "free") as PlanId;
  const userLevel = PLAN_LEVEL[userPlan];

  // Le cache local évite un flash de navigation avant la réponse Supabase.
  const [flags, setFlags] = useState<GlobalFeatureFlags>(readCachedFlags);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [announcementType, setAnnouncementType] = useState<"info" | "warning" | "success" | "danger">("info");

  useEffect(() => {
    supabase.from("site_settings").select("*").single().then(({ data: s }) => {
      setAnnouncement(s?.announcement ?? null);
      const type = s?.announcement_type;
      setAnnouncementType(
        type === "warning" || type === "success" || type === "danger" ? type : "info"
      );
    }, () => {});
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void fetchFlags().then((next) => {
        if (active) setFlags(next);
      });
    };
    refresh();
    window.addEventListener("features-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener("features-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  /** Un flag bloqué/maintenance masque l'entrée partout, même pour un admin. */
  const isServerBlocked = useCallback(
    (featureKey?: string) => {
      if (!featureKey) return false;
      const status = getFeatureStatus(flags, featureKey);
      return status === "blocked" || status === "maintenance";
    },
    [flags],
  );

  const isItemVisible = useCallback(
    (item: NavItem) =>
      !isServerBlocked(item.featureKey) &&
      isFeatureVisible(item.featureKey, userPlan, flags) &&
      (!item.minPlan || PLAN_LEVEL[item.minPlan] <= userLevel),
    [flags, isServerBlocked, userPlan, userLevel],
  );

  const primaryItems = useMemo(() => primaryNavItems.filter(isItemVisible), [isItemVisible]);
  const advancedItems = useMemo(() => advancedNavItems.filter(isItemVisible), [isItemVisible]);

  /** Les entrées premium restent visibles avec un cadenas ; un flag serveur masque, sans upsell. */
  const lockedItems = useMemo(
    () => allNavItems.filter((item) => {
      if (isServerBlocked(item.featureKey)) return false;
      const planLocked = !!item.minPlan && PLAN_LEVEL[item.minPlan] > userLevel;
      const moduleLocked = !!item.featureKey && !isFeatureVisible(item.featureKey, userPlan, flags);
      return planLocked || moduleLocked;
    }),
    [flags, isServerBlocked, userPlan, userLevel],
  );

  // La barre basse suit exactement les cinq étapes du parcours principal.
  const mobileNavItemsData = useMemo(
    () => MOBILE_NAV_PATHS
      .map((path) => primaryNavItems.find((item) => item.to === path))
      .filter((item): item is NavItem => !!item && isItemVisible(item)),
    [isItemVisible]
  );

  const itemLabel = useCallback((item: NavItem) => {
    const label = item.stepLabel ?? t(item.labelKey);
    // t() renvoie "" pour une clé absente : garder la clé comme libellé de secours
    // pour qu'aucun lien de navigation ne soit annoncé sans nom aux lecteurs d'écran.
    return label.trim() ? label : item.labelKey;
  }, [t]);

  const mobileNavItems = useMemo(
    () => mobileNavItemsData.map((item) => ({
      label: itemLabel(item),
      shortLabel: MOBILE_SHORT_LABELS[item.to],
      icon: item.icon,
    })),
    [mobileNavItemsData, itemLabel]
  );

  // L'étape active suit la route à chaque rendu, y compris après un lien
  // interne, une navigation latérale ou le bouton retour. Hors du parcours
  // (dashboard, réglages, admin…), aucune étape n'est faussement annoncée.
  const mobileActiveIndex = useMemo(() => {
    const idx = mobileNavItemsData.findIndex((item) => item.to === location.pathname);
    return idx >= 0 ? idx : -1;
  }, [mobileNavItemsData, location.pathname]);

  const handleMobileNav = useCallback(
    (index: number) => {
      const item = mobileNavItemsData[index];
      if (item) navigate(item.to);
    },
    [mobileNavItemsData, navigate]
  );

  const creditsUsed = user?.subscription?.ai_credits_used ?? 0;
  const creditsLimit = user?.subscription?.ai_credits_limit ?? 10;
  const creditsPercent = Math.min((creditsUsed / creditsLimit) * 100, 100);

  const { signOut } = useAuth();

  const handleLogout = () => {
    signOut();
    navigate("/");
  };

  const NavEntry = ({ item: it, onClick, locked, index }: { item: NavItem; onClick?: () => void; locked?: boolean; index?: number }) => {
    const status = it.featureKey ? getFeatureStatus(flags, it.featureKey) : undefined;
    const badgeInfo = status ? FEATURE_BADGE[status] : null;

    return (
      <NavLink
        to={locked ? "/pricing" : it.to}
        end={it.end}
        aria-label={itemLabel(it)}
        onClick={locked ? undefined : onClick}
        className={({ isActive }) =>
          cn(
            "group flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-200",
            locked
              ? "text-[#5a4a6e] cursor-not-allowed"
              : isActive
                ? "bg-[#c084fc]/15 text-[#c084fc] font-medium shadow-[0_0_20px_rgba(192,132,252,0.2)]"
                : "text-[#7a6a8e] hover:text-[#c084fc] hover:bg-[#151021]"
          )
        }
        style={index !== undefined ? { animationDelay: `${index * 30}ms` } : undefined}
      >
        {({ isActive }) => (
          <>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200",
              isActive && !locked
                ? "bg-[#c084fc]/25 border border-[#c084fc]/35"
                : "group-hover:bg-[#1a1a2e]"
            )}>
              {it.step !== undefined ? (
                <span className={cn(
                  "text-[11px] font-bold tabular-nums",
                  isActive && !locked ? "text-[#c084fc]" : "text-[#7a6a8e]"
                )}>{String(it.step).padStart(2, "0")}</span>
              ) : (
                <it.icon className={cn(
                  "w-4 h-4 transition-colors duration-200",
                  isActive && !locked && "text-[#c084fc]",
                  locked && "opacity-40"
                )} />
              )}
            </div>
            <span className="flex-1 min-w-0 leading-tight break-words" title={itemLabel(it)}>{itemLabel(it)}</span>
            {locked && <Lock className="w-3 h-3 text-amber-500/50 shrink-0" />}
            {badgeInfo && !locked && (
              <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0", badgeInfo.className)}>
                {badgeInfo.label}
              </span>
            )}
            {it.badge && !badgeInfo && !locked && (
              <span className={cn(
                "text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0",
                it.badge === "NEW"
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "bg-[#c084fc]/20 text-[#c084fc] border border-[#c084fc]/30"
              )}>
                {it.badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  const planLabel = userPlan === "free" ? "Free" : userPlan === "starter" ? "Starter" : userPlan === "pro" ? "Pro" : "Enterprise";

  return (
    <div className="dark flex h-screen overflow-hidden bg-[#090711] text-[#e0d8f0]">
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-50 flex flex-col",
          "w-60 shrink-0",
          "transform transition-all duration-300 ease-out lg:transform-none",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
        style={{
          background: "linear-gradient(180deg, #0b0813, #090711)",
          borderRight: "1px solid #1a1a2e",
        }}
      >
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c084fc]/30 to-transparent" />

        {/* Header */}
        <div className="px-5 py-5 flex items-center justify-between shrink-0">
          <NavLink to="/dashboard" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ae73ff] to-[#5a22d4] flex items-center justify-center shadow-[0_0_30px_rgba(174,115,255,0.3)]">
              <Zap className="w-4 h-4 text-[#c084fc]" />
            </div>
            <span className="font-['Space_Grotesk'] font-bold text-sm tracking-tight">
              Biz<span className="text-[#c084fc]">Factory</span>
            </span>
          </NavLink>
          <button
            type="button"
            aria-label="Fermer le menu"
            className="lg:hidden p-2 -m-2 text-[#7a6a8e] hover:text-[#c084fc] transition-colors"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Plan badge + Navigation */}
        <nav className="flex-1 overflow-y-auto px-4 py-2 space-y-0.5 scrollbar-none">
          {/* Plan label */}
          <div className="px-1 mb-3">
            <div className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wider",
              userPlan === "free" ? "text-[#5a4a6e] border border-[#1a1a2e]" :
              userPlan === "starter" ? "text-[#c084fc] border border-[#c084fc]/30" :
              userPlan === "pro" ? "text-[#a56afc] border border-[#a56afc]/30" :
              "text-[#f59e0b] border border-[#f59e0b]/30"
            )}>
              {userPlan === "enterprise" ? <Crown className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
              {planLabel}
            </div>
          </div>

          <div className="px-1 mb-2">
            <p className="text-[10px] text-[#7a6a8e] uppercase tracking-widest font-semibold">
              Votre parcours
            </p>
          </div>

          {primaryItems.map((item, i) => (
            <NavEntry key={item.to} item={item} index={i} onClick={() => setSidebarOpen(false)} />
          ))}

          {/* Outils avancés : repliés par défaut pour préserver le parcours principal */}
          {advancedItems.length > 0 && (
            <>
              <div className="pt-4 pb-1 px-1">
                <div className="h-px bg-gradient-to-r from-transparent via-[#2a1a3e]/40 to-transparent" />
              </div>
              <button
                type="button"
                aria-expanded={advancedOpen}
                onClick={() => setAdvancedOpen((open) => !open)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] uppercase tracking-widest font-medium text-[#5a4a6e] hover:text-[#c084fc] hover:bg-[#151021] transition-all"
              >
                <ChevronDown className={cn("w-3 h-3 transition-transform", advancedOpen && "rotate-180")} />
                <span className="flex-1 text-left">Outils avancés</span>
                <span className="tabular-nums">{advancedItems.length}</span>
              </button>
              {advancedOpen && advancedItems.map((item) => (
                <NavEntry key={item.to} item={item} onClick={() => setSidebarOpen(false)} />
              ))}
            </>
          )}

          {/* Locked items preview */}
          {lockedItems.length > 0 && (
            <>
              <div className="pt-4 pb-1 px-1">
                <div className="h-px bg-gradient-to-r from-transparent via-[#2a1a3e]/40 to-transparent" />
              </div>
              <div className="px-1 pb-2">
                <p className="text-[10px] text-[#5a4a6e] uppercase tracking-widest font-medium">
                  Premium
                </p>
              </div>
              {lockedItems.map((item) => (
                <NavEntry key={item.to} item={item} locked />
              ))}
            </>
          )}

          {user?.role === "admin" && (
            <>
              <div className="pt-4 pb-1 px-1">
                <div className="h-px bg-gradient-to-r from-transparent via-[#c084fc]/30 to-transparent" />
              </div>
              <NavEntry
                item={{ to: "/admin", icon: ShieldCheck, labelKey: "sidebar.admin", badge: "" }}
                onClick={() => setSidebarOpen(false)}
              />
            </>
          )}
        </nav>

        {/* Bottom section */}
        <div className="shrink-0 border-t border-[#1a1a2e]">
          {/* Upgrade CTA */}
          {userPlan === "free" && (
            <div className="px-4 pt-4 pb-2">
              <button
                onClick={() => navigate("/pricing")}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#c084fc] to-[#5a22d4] text-[#000000] text-xs font-bold hover:opacity-90 transition-all shadow-[0_0_25px_rgba(192,132,252,0.4)]"
              >
                <Crown className="w-3.5 h-3.5" />
                Passer à Starter
              </button>
            </div>
          )}

          {/* Credits */}
          <div className="px-4 py-3">
            <div className="bg-[#1a1a2e] border border-[#2a1a3e] rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] text-[#5a4a6e] uppercase tracking-wider">{t("sidebar.ai_credits")}</span>
                <span className="text-[11px] font-bold text-[#c084fc]">{creditsUsed}/{creditsLimit}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#1a1a2e] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#c084fc] to-[#5a22d4] rounded-full transition-all duration-500"
                  style={{ width: `${creditsPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* User + Lang */}
          <div className="px-4 pb-4 space-y-3">
            <div className="flex items-center justify-between">
              <LanguageSwitcher className="text-[#5a4a6e] hover:text-[#c084fc] transition-colors" />
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 w-full p-3 rounded-xl bg-[#1a1a2e] border border-[#2a1a3e] hover:bg-[#2a1a3e] hover:border-[#c084fc]/30 transition-all group"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#ae73ff] to-[#5a22d4] flex items-center justify-center text-[10px] font-bold shrink-0 shadow-sm">
                {user?.name?.charAt(0) || "U"}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <p className="text-sm font-bold leading-tight break-words" title={user?.name || "User"}>{user?.name || "User"}</p>
                <p className="text-[10px] text-[#5a4a6e] leading-tight break-all" title={user?.email || undefined}>{user?.email}</p>
              </div>
              <LogOut className="w-4 h-4 text-[#5a4a6e] group-hover:text-[#c084fc] transition-colors shrink-0" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden bg-[#090711]">
        {/* Announcement Banner */}
        {(() => {
          if (!announcement) return null;
          const annColors = {
            info: "bg-[#c084fc]/10 border-[#c084fc]/20 text-[#c084fc]",
            warning: "bg-[#f59e0b]/10 border-[#f59e0b]/20 text-[#f59e0b]",
            success: "bg-[#10b981]/10 border-[#10b981]/20 text-[#10b981]",
            danger: "bg-[#ef4444]/10 border-[#ef4444]/20 text-[#ef4444]",
          };
          return (
            <div className={cn("flex items-center gap-2 px-6 md:px-10 py-3 border-b border-[#1a1a2e] text-sm", annColors[announcementType])}>
              <Megaphone className="w-4 h-4 shrink-0" />
              <span className="flex-1">{announcement}</span>
            </div>
          );
        })()}

        <header className="shrink-0 h-18 flex items-center justify-between px-6 md:px-10 border-b border-[#1a1a2e]" style={{ background: "#090711" }}>
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label="Ouvrir le menu"
              className="lg:hidden p-2 -m-2 text-[#7a6a8e] hover:text-[#c084fc] transition-colors"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-3">
            {!user?.license_active && (
              <Button
                size="sm"
                asChild
                className="bg-gradient-to-br from-[#c084fc] to-[#5a22d4] text-[#000000] text-xs font-bold shadow-[0_0_20px_rgba(192,132,252,0.4)]"
              >
                <a href="/license-activation">
                  <span className="sm:hidden">Licence</span>
                  <span className="hidden sm:inline">Activer votre licence</span>
                </a>
              </Button>
            )}
            <a
              href={window.location.origin}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium px-4 py-2.5 rounded-xl bg-[#c084fc]/10 border border-[#c084fc]/20 text-[#c084fc] hover:bg-[#c084fc]/20 hover:text-[#c084fc] transition-all"
            >
              {t("sidebar.view_site")}
            </a>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 md:p-10 pb-24 lg:pb-0">
          <Breadcrumbs />
          {children}
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <BottomNavBar
        stickyBottom
        className="lg:hidden"
        items={mobileNavItems}
        activeIndex={mobileActiveIndex}
        defaultIndex={0}
        onNavigate={handleMobileNav}
      />

      {!onboardingDone && user && (
        <OnboardingWizard onComplete={() => setOnboardingDone(true)} />
      )}

      {searchOpen && <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
