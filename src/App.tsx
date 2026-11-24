import { lazy, Suspense, useEffect, useMemo, useState, Component, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, LazyMotion, domAnimation } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DashboardLayout } from "./components/DashboardLayout";
import { LicenseGuard } from "./components/LicenseGuard";
import { ResselGuard } from "./components/ResselGuard";
import { SplashScreen } from "./components/SplashScreen";
import { I18nProvider } from "./lib/I18nProvider";
import { NavigationProvider } from "./lib/useNavigation";
import { ToastProvider } from "./components/Toast";
import { TopLoader } from "./components/TopLoader";
import { PageTransition } from "./components/PageTransition";
import { ChatWidget } from "./components/ChatWidget";
import { AuthProvider, safeNextPath, useAuth } from "./context/AuthContext";
import { MaintenancePage } from "./components/MaintenancePage";
import { OpeningCountdown } from "./components/OpeningCountdown";
import { getSubdomain } from "./lib/hostname";
import type { SiteSettings } from "./lib/types";
import { supabase } from "./lib/supabase";
import { fetchWaitlistConfig, readCachedWaitlistConfig, WAITLIST_BETA_SESSION_KEY } from "./lib/waitlist";
import {
  EARLY_ACCESS_FOCUS_EVENT,
  EARLY_ACCESS_STATUS_EVENT,
  hasEarlyAccessForCurrentAuthUser,
  refreshEarlyAccessStatus,
  isEarlyAccessFocusActive,
  isEarlyAccessRoute,
  setCurrentAuthUserId,
} from "./lib/earlyAccess";
import { shouldBlockByWaitlist } from "./lib/waitlistRoutes";

const WaitlistGate = lazy(() => import("./components/WaitlistGate"));
const EarlyAccess = lazy(() => import("./pages/EarlyAccess"));
const LandingPremium = lazy(() => import("./pages/LandingPremium"));
const Pricing = lazy(() => import("./pages/Pricing"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const PublicPacks = lazy(() => import("./pages/PublicPacks"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const PlanCheckout = lazy(() => import("./pages/PlanCheckout"));
const Contact = lazy(() => import("./pages/Contact"));
const Enterprise = lazy(() => import("./pages/Enterprise"));
const StorePreview = lazy(() => import("./pages/StorePreview"));
const StoreBySubdomain = lazy(() => import("./pages/StoreBySubdomain"));
const ConversionStudio = lazy(() => import("./pages/dashboard/ConversionStudio"));
const Launcher = lazy(() => import("./pages/launcher/LauncherLayout"));
const Library = lazy(() => import("./pages/launcher/Library"));
const AppDetail = lazy(() => import("./pages/launcher/AppDetail"));
const DownloadsPage = lazy(() => import("./pages/launcher/Downloads"));
const Terms = lazy(() => import("./pages/legal/Terms"));
const Privacy = lazy(() => import("./pages/legal/Privacy"));
const LegalNotice = lazy(() => import("./pages/legal/LegalNotice"));
const Overview = lazy(() => import("./pages/dashboard/Overview"));
const AIGenerator = lazy(() => import("./pages/dashboard/AIGenerator"));
const MyStore = lazy(() => import("./pages/dashboard/MyStore"));
const Products = lazy(() => import("./pages/dashboard/Products"));
const Orders = lazy(() => import("./pages/dashboard/Orders"));
const ComparePacks = lazy(() => import("./pages/dashboard/ComparePacks"));
const MyPacks = lazy(() => import("./pages/dashboard/MyPacks"));
const Calendrier = lazy(() => import("./pages/dashboard/Calendar"));
const AIBuilder = lazy(() => import("./pages/dashboard/AIBuilder"));
const Marketing = lazy(() => import("./pages/dashboard/Marketing"));
const Analytics = lazy(() => import("./pages/dashboard/Analytics"));
const Payouts = lazy(() => import("./pages/dashboard/Payouts"));
const Favorites = lazy(() => import("./pages/dashboard/Favorites"));
const Achievements = lazy(() => import("./pages/dashboard/Achievements"));
const Leaderboard = lazy(() => import("./pages/dashboard/Leaderboard"));
const Affiliate = lazy(() => import("./pages/dashboard/Affiliate"));
const Settings = lazy(() => import("./pages/dashboard/Settings"));
const TeamPage = lazy(() => import("./pages/dashboard/TeamPage"));
const AIImageGen = lazy(() => import("./pages/dashboard/AIImageGen"));
const MesLicences = lazy(() => import("./pages/dashboard/MesLicences"));
const Admin = lazy(() => import("./pages/dashboard/Admin"));
const Builder = lazy(() => import("./pages/dashboard/Builder"));
const AliExpressImportPage = lazy(() => import("./pages/dashboard/AliExpressImportPage"));
const TelegramScraper = lazy(() => import("./pages/dashboard/TelegramScraper"));
const ResselLayout = lazy(() => import("./pages/ressel/ResselLayout"));
const ResselOverview = lazy(() => import("./pages/ressel/ResselOverview"));
const ResselOrders = lazy(() => import("./pages/ressel/ResselOrders"));
const ResselRevenue = lazy(() => import("./pages/ressel/ResselRevenue"));
const ResselSupport = lazy(() => import("./pages/ressel/ResselSupport"));
const ResselProductFinder = lazy(() => import("./pages/ressel/ResselProductFinder"));
const ResselEstimator = lazy(() => import("./pages/ressel/ResselEstimator"));
const ResselProducts = lazy(() => import("./pages/ressel/ResselProducts"));
const ResselAnalytics = lazy(() => import("./pages/ressel/ResselAnalytics"));
const ResselAlerts = lazy(() => import("./pages/ressel/ResselAlerts"));
const ResselCheckout = lazy(() => import("./pages/ressel/ResselCheckout"));
const ResselSuppliers = lazy(() => import("./pages/ressel/ResselSuppliers"));
const ResselShipments = lazy(() => import("./pages/ressel/ResselShipments"));
const ResselReturns = lazy(() => import("./pages/ressel/ResselReturns"));
const ResselClients = lazy(() => import("./pages/ressel/ResselClients"));
const ResselPricing = lazy(() => import("./pages/ressel/ResselPricing"));
const ResselCompetitors = lazy(() => import("./pages/ressel/ResselCompetitors"));
const ResselStockForecast = lazy(() => import("./pages/ressel/ResselStockForecast"));
const ResselReports = lazy(() => import("./pages/ressel/ResselReports"));
const ResselTaxReports = lazy(() => import("./pages/ressel/ResselTaxReports"));
const ResselMarginByPlatform = lazy(() => import("./pages/ressel/ResselMarginByPlatform"));
const ResselMargins = lazy(() => import("./pages/ressel/ResselMargins"));
const ResselSubscription = lazy(() => import("./pages/ressel/ResselSubscription"));
const ResselImportExport = lazy(() => import("./pages/ressel/ResselImportExport"));
const ResselNotificationRules = lazy(() => import("./pages/ressel/ResselNotificationRules"));
const ResselPlatformsConnect = lazy(() => import("./pages/ressel/ResselPlatformsConnect"));
const ResselAdmin = lazy(() => import("./pages/ressel/ResselAdmin"));
const ResselAliExpressImport = lazy(() => import("./pages/ressel/ResselAliExpressImport"));
const ResselProductDetail = lazy(() => import("./pages/ressel/ResselProductDetail"));
const ResselTelegram = lazy(() => import("./pages/ressel/ResselTelegram"));
const LicenseActivation = lazy(() => import("./pages/LicenseActivation"));
const ResselShippingZones = lazy(() => import("./pages/ressel/ResselShippingZones"));
const ResselWarehouses = lazy(() => import("./pages/ressel/ResselWarehouses"));
const ResselPurchaseOrders = lazy(() => import("./pages/ressel/ResselPurchaseOrders"));
const ResselCoupons = lazy(() => import("./pages/ressel/ResselCoupons"));
const ResselAffiliate = lazy(() => import("./pages/ressel/ResselAffiliate"));
const ResselProductReviews = lazy(() => import("./pages/ressel/ResselProductReviews"));
const ResselNewsletter = lazy(() => import("./pages/ressel/ResselNewsletter"));
const ResselInvoices = lazy(() => import("./pages/ressel/ResselInvoices"));
const ResselVAT = lazy(() => import("./pages/ressel/ResselVAT"));
const ResselBankReconciliation = lazy(() => import("./pages/ressel/ResselBankReconciliation"));
const ResselConnectors = lazy(() => import("./pages/ressel/ResselConnectors"));
const ResselPayments = lazy(() => import("./pages/ressel/ResselPayments"));
const ResselAIDescriptions = lazy(() => import("./pages/ressel/ResselAIDescriptions"));
const ResselRepricing = lazy(() => import("./pages/ressel/ResselRepricing"));
const ResselChatbot = lazy(() => import("./pages/ressel/ResselChatbot"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30_000,
    },
  },
});

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error?: Error }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <h1 className="text-2xl font-bold text-foreground mb-2">Une erreur est survenue</h1>
            <p className="text-foreground/50 text-sm mb-4">{this.state.error?.message}</p>
            <button onClick={() => { this.setState({ hasError: false }); window.location.href = "/"; }}
              className="px-4 py-2 bg-emerald-500 text-foreground rounded-lg hover:bg-emerald-400 transition">
              Retour à l'accueil
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user || user.role !== "admin") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function FallbackLoader() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// Les routes protégées par licence passent par LicenseGuard, qui conserve la
// destination d'origine dans le paramètre `next` de /login. Les autres routes
// du dashboard restent sous AuthGuard : le plan Free donne accès au dashboard
// sans licence payante, et /ressel/checkout est la page d'achat de Ressel Elite
// (un prospect ne peut donc pas être soumis au garde Ressel avant paiement).
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  return (
    <LicenseGuard>
      <DashboardLayout>{children}</DashboardLayout>
    </LicenseGuard>
  );
}

function AuthGuard({ children, standalone = false }: { children: React.ReactNode; standalone?: boolean }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  // Attendre la restauration de la session Supabase avant de décider : sinon
  // l'utilisateur connecté est redirigé vers /login au rechargement de la page.
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#090711] flex items-center justify-center">
        <div className="w-8 h-8 animate-spin rounded-full border-2 border-white/15 border-t-[#c084fc]" />
      </div>
    );
  }
  if (!user) {
    const next = safeNextPath(`${location.pathname}${location.search}${location.hash}`) ?? "/dashboard";
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return standalone ? <>{children}</> : <DashboardLayout>{children}</DashboardLayout>;
}

function ResselRoute({ children }: { children: React.ReactNode }) {
  return (
    <ResselGuard>
      {children}
    </ResselGuard>
  );
}

/**
 * Pendant l'offre, toute tentative d'aller ailleurs (navbar, widget de chat,
 * lien du footer, URL tapée) ramène à la page d'accès anticipé. La sortie se
 * fait uniquement via les boutons explicites qui effacent le marqueur.
 */
function EarlyAccessFocusGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  if (isEarlyAccessFocusActive() && !isEarlyAccessRoute(location.pathname)) {
    return <Navigate to="/acces-anticipe" replace />;
  }
  return <>{children}</>;
}

/**
 * Charge l'éligibilité à l'accès anticipé depuis la source de vérité serveur.
 * Le cache local n'accorde jamais la remise par lui-même : il ne reflète que la
 * RPC `get_early_access_status`. Aucun marqueur local ne suffit à rendre un
 * utilisateur éligible.
 */
function EarlyAccessStatusSync() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  useEffect(() => {
    setCurrentAuthUserId(userId);
    if (userId) void refreshEarlyAccessStatus(userId);
    return () => setCurrentAuthUserId(null);
  }, [userId]);
  return null;
}

function AnimatedRoutes() {
  const location = useLocation();

  // Chaque changement de page recommence en haut : notamment connexion → inscription.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <AnimatePresence mode="wait">
      <Suspense fallback={<FallbackLoader />}>
        <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><LandingPremium /></PageTransition>} />
        <Route path="/pricing" element={<PageTransition><Pricing /></PageTransition>} />
        <Route path="/acces-anticipe" element={<PageTransition><EarlyAccess /></PageTransition>} />
        <Route path="/license-activation" element={<PageTransition><LicenseActivation /></PageTransition>} />
        <Route path="/activate" element={<Navigate to="/license-activation" replace />} />
        <Route path="/login" element={<PageTransition><LoginPage /></PageTransition>} />
        <Route path="/forgot-password" element={<PageTransition><ForgotPassword /></PageTransition>} />
        <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
        <Route path="/auth/callback" element={<PageTransition><AuthCallback /></PageTransition>} />
        <Route path="/register" element={<PageTransition><RegisterPage /></PageTransition>} />
        <Route path="/checkout/:storeId" element={<PageTransition><CheckoutPage /></PageTransition>} />
        <Route path="/profile" element={<PageTransition><ProtectedRoute><ProfilePage /></ProtectedRoute></PageTransition>} />
        <Route path="/blog" element={<PageTransition><Blog /></PageTransition>} />
        <Route path="/blog/:slug" element={<PageTransition><BlogPost /></PageTransition>} />
        <Route path="/legal/cgv" element={<PageTransition><Terms /></PageTransition>} />
        <Route path="/legal/confidentialite" element={<PageTransition><Privacy /></PageTransition>} />
        <Route path="/legal/mentions-legales" element={<PageTransition><LegalNotice /></PageTransition>} />
        <Route path="/packs" element={<PageTransition><PublicPacks /></PageTransition>} />
        <Route path="/plan-checkout/:planId" element={<PageTransition><PlanCheckout /></PageTransition>} />
        <Route path="/contact" element={<PageTransition><Contact /></PageTransition>} />
        <Route path="/enterprise" element={<PageTransition><Enterprise /></PageTransition>} />
        <Route path="/store/:id" element={<PageTransition><StorePreview /></PageTransition>} />
        <Route path="/store/:id/products/:productId" element={<PageTransition><StorePreview /></PageTransition>} />
        <Route path="/dashboard" element={<PageTransition><AuthGuard><Overview /></AuthGuard></PageTransition>} />
<Route path="/ai-generator" element={<PageTransition><AuthGuard><AIGenerator /></AuthGuard></PageTransition>} />
        <Route path="/my-store" element={<PageTransition><AuthGuard><MyStore /></AuthGuard></PageTransition>} />
        <Route path="/products" element={<PageTransition><AuthGuard><Products /></AuthGuard></PageTransition>} />
        <Route path="/orders" element={<PageTransition><AuthGuard><Orders /></AuthGuard></PageTransition>} />
        <Route path="/analytics" element={<PageTransition><AuthGuard><Analytics /></AuthGuard></PageTransition>} />
        <Route path="/payouts" element={<PageTransition><AuthGuard><Payouts /></AuthGuard></PageTransition>} />
        <Route path="/compare-packs" element={<PageTransition><AuthGuard><ComparePacks /></AuthGuard></PageTransition>} />
        <Route path="/my-packs" element={<PageTransition><AuthGuard><MyPacks /></AuthGuard></PageTransition>} />
        <Route path="/calendar" element={<PageTransition><AuthGuard><Calendrier /></AuthGuard></PageTransition>} />
                <Route path="/ai-builder" element={<PageTransition><AuthGuard><AIBuilder /></AuthGuard></PageTransition>} />
                <Route path="/builder" element={<PageTransition><AuthGuard><Builder /></AuthGuard></PageTransition>} />
                <Route path="/aliexpress-import" element={<PageTransition><AuthGuard><AliExpressImportPage /></AuthGuard></PageTransition>} />
        <Route path="/marketing" element={<PageTransition><AuthGuard><Marketing /></AuthGuard></PageTransition>} />
        <Route path="/conversion" element={<PageTransition><AuthGuard><ConversionStudio /></AuthGuard></PageTransition>} />
        <Route path="/favorites" element={<PageTransition><AuthGuard><Favorites /></AuthGuard></PageTransition>} />
        <Route path="/achievements" element={<PageTransition><AuthGuard><Achievements /></AuthGuard></PageTransition>} />
        <Route path="/leaderboard" element={<PageTransition><AuthGuard><Leaderboard /></AuthGuard></PageTransition>} />
        <Route path="/affiliate" element={<PageTransition><AuthGuard><Affiliate /></AuthGuard></PageTransition>} />
        <Route path="/settings" element={<PageTransition><AuthGuard><Settings /></AuthGuard></PageTransition>} />
        <Route path="/team" element={<PageTransition><AuthGuard><TeamPage /></AuthGuard></PageTransition>} />
        <Route path="/mes-licences" element={<PageTransition><AuthGuard><MesLicences /></AuthGuard></PageTransition>} />
        <Route path="/admin" element={<PageTransition><AuthGuard standalone><AdminGuard><Admin /></AdminGuard></AuthGuard></PageTransition>} />
        <Route path="/ai-image" element={<PageTransition><AuthGuard><AIImageGen /></AuthGuard></PageTransition>} />
        <Route path="/telegram-scraper" element={<PageTransition><AuthGuard><TelegramScraper /></AuthGuard></PageTransition>} />
        <Route path="/ressel/checkout" element={<PageTransition><AuthGuard><ResselCheckout /></AuthGuard></PageTransition>} />
        <Route path="/ressel" element={<PageTransition><ResselRoute><ResselLayout /></ResselRoute></PageTransition>}>
          <Route index element={<ResselOverview />} />
          <Route path="orders" element={<ResselOrders />} />
          <Route path="revenue" element={<ResselRevenue />} />
          <Route path="support" element={<ResselSupport />} />
          <Route path="products" element={<ResselProducts />} />
          <Route path="products/:id" element={<ResselProductDetail />} />
          <Route path="analytics" element={<ResselAnalytics />} />
          <Route path="alerts" element={<ResselAlerts />} />
          <Route path="product-finder" element={<ResselProductFinder />} />
          <Route path="estimator" element={<ResselEstimator />} />
          <Route path="suppliers" element={<ResselSuppliers />} />
          <Route path="shipments" element={<ResselShipments />} />
          <Route path="returns" element={<ResselReturns />} />
          <Route path="clients" element={<ResselClients />} />
          <Route path="pricing" element={<ResselPricing />} />
          <Route path="competitors" element={<ResselCompetitors />} />
          <Route path="stock-forecast" element={<ResselStockForecast />} />
          <Route path="reports" element={<ResselReports />} />
          <Route path="tax-reports" element={<ResselTaxReports />} />
          <Route path="margin-by-platform" element={<ResselMarginByPlatform />} />
          <Route path="margins" element={<ResselMargins />} />
          <Route path="subscription" element={<ResselSubscription />} />
          <Route path="import-export" element={<ResselImportExport />} />
          <Route path="notification-rules" element={<ResselNotificationRules />} />
          <Route path="platforms-connect" element={<ResselPlatformsConnect />} />
          <Route path="aliexpress-import" element={<ResselAliExpressImport />} />
          <Route path="admin" element={<ResselAdmin />} />
          <Route path="telegram" element={<ResselTelegram />} />
          <Route path="shipping-zones" element={<ResselShippingZones />} />
          <Route path="warehouses" element={<ResselWarehouses />} />
          <Route path="purchase-orders" element={<ResselPurchaseOrders />} />
          <Route path="coupons" element={<ResselCoupons />} />
          <Route path="affiliate" element={<ResselAffiliate />} />
          <Route path="product-reviews" element={<ResselProductReviews />} />
          <Route path="newsletter" element={<ResselNewsletter />} />
          <Route path="invoices" element={<ResselInvoices />} />
          <Route path="vat" element={<ResselVAT />} />
          <Route path="bank-reconciliation" element={<ResselBankReconciliation />} />
          <Route path="connectors" element={<ResselConnectors />} />
          <Route path="payments" element={<ResselPayments />} />
          <Route path="ai-descriptions" element={<ResselAIDescriptions />} />
          <Route path="repricing" element={<ResselRepricing />} />
          <Route path="chatbot" element={<ResselChatbot />} />
        </Route>
        <Route path="/launcher" element={<Launcher />}>
          <Route index element={<Library />} />
          <Route path="app/:appId" element={<AppDetail />} />
          <Route path="downloads" element={<DownloadsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </AnimatePresence>
  );
}

function AppRouter() {
  const subdomain = getSubdomain();
  if (subdomain) {
    return (
      <Suspense fallback={<FallbackLoader />}>
        <Routes>
          <Route path="/checkout/:storeId" element={<CheckoutPage />} />
          <Route path="/store/:id/products/:productId" element={<StorePreview />} />
          <Route path="*" element={<StoreBySubdomain subdomain={subdomain} />} />
        </Routes>
      </Suspense>
    );
  }
  return <AnimatedRoutes />;
}

export default function App() {
  const [theme] = useState<"dark" | "light">(() => {
    const stored = localStorage.getItem("bf_theme");
    return stored === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const [maintenanceActive] = useState(() => {
    try {
      const settings: SiteSettings = JSON.parse(localStorage.getItem("bf_site_settings") || "{}");
      return settings.maintenance_mode === true;
    } catch {
      return false;
    }
  });

  // Poll Supabase for maintenance mode changes → auto-reload all connected clients
  useEffect(() => {
    if (maintenanceActive) return; // already in maintenance, MaintenancePage handles polling
    const check = async () => {
      try {
        const { data } = await supabase.from("site_settings").select("maintenance_mode").single();
        if (data?.maintenance_mode === true) {
          localStorage.setItem("bf_site_settings", JSON.stringify({ ...(JSON.parse(localStorage.getItem("bf_site_settings") || "{}")), maintenance_mode: true }));
          window.location.reload();
        }
      } catch {
        // ignore
      }
    };
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, [maintenanceActive]);

  // Liste d'attente : état initial depuis le cache (pas de flash), puis
  // synchronisation Supabase. Le basculement se fait sans rechargement.
  const [waitlistConfig, setWaitlistConfig] = useState(readCachedWaitlistConfig);
  const [betaBypass] = useState(() => {
    try {
      return sessionStorage.getItem(WAITLIST_BETA_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let active = true;
    const check = async () => {
      const next = await fetchWaitlistConfig();
      if (!active) return;
      setWaitlistConfig((prev) =>
        prev.enabled === next.enabled &&
        prev.title === next.title &&
        prev.description === next.description &&
        prev.targetDate === next.targetDate &&
        prev.betaLabel === next.betaLabel
          ? prev
          : next,
      );
    };
    void check();
    const interval = setInterval(check, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // Parcours « offre seule » : état réactif pour le gate, le chat et la garde de routes.
  const [focusActive, setFocusActive] = useState(isEarlyAccessFocusActive);
  useEffect(() => {
    const sync = () => setFocusActive(isEarlyAccessFocusActive());
    window.addEventListener(EARLY_ACCESS_FOCUS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EARLY_ACCESS_FOCUS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Le statut serveur peut arriver après le premier rendu ; on force un nouveau
  // calcul du gate dès que le cache est mis à jour (RPC ou retour de paiement).
  const [, setEarlyAccessStatusVersion] = useState(0);
  useEffect(() => {
    const sync = () => setEarlyAccessStatusVersion((value) => value + 1);
    window.addEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
    return () => window.removeEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
  }, []);

  const [openingTimer] = useState(() => {
    try {
      const settings: SiteSettings = JSON.parse(localStorage.getItem("bf_site_settings") || "{}");
      return settings.opening_timer || null;
    } catch {
      return null;
    }
  });

  const isTimerExpired = useMemo(() => {
    if (!openingTimer) return false;
    try {
      return new Date(openingTimer + ":00").getTime() <= Date.now();
    } catch {
      return false;
    }
  }, [openingTimer]);

  const [openingMessage] = useState(() => {
    try {
      const settings: SiteSettings = JSON.parse(localStorage.getItem("bf_site_settings") || "{}");
      return settings.opening_message || "";
    } catch {
      return "";
    }
  });

  const [dismissCountdown, setDismissCountdown] = useState(false);

  if (maintenanceActive) {
    return (
      <I18nProvider>
        <MaintenancePage />
      </I18nProvider>
    );
  }

  // L'offre d'accès anticipé reste joignable pendant la liste d'attente, sans
  // contourner le gate pour le reste du site. Les acheteurs gardent l'accès,
  // mais uniquement sur la foi du statut vérifié côté serveur — jamais d'un
  // simple marqueur de session.
  const earlyAccessPaths = ["/acces-anticipe", "/plan-checkout/early_access"];
  const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
  let earlyAccessBypass = earlyAccessPaths.includes(currentPath) || focusActive;
  if (!earlyAccessBypass) {
    earlyAccessBypass = hasEarlyAccessForCurrentAuthUser();
  }

  const blockByWaitlist = shouldBlockByWaitlist({
    waitlistEnabled: waitlistConfig.enabled,
    betaBypass,
    earlyAccessBypass,
    pathname: currentPath,
    subdomain: getSubdomain(),
  });

  if (blockByWaitlist) {
    return (
      <I18nProvider>
        <AuthProvider>
          <EarlyAccessStatusSync />
          <Suspense fallback={<div className="min-h-screen bg-[#f8f7fc] dark:bg-[#100d1c]" />}>
            <WaitlistGate config={waitlistConfig} />
          </Suspense>
        </AuthProvider>
      </I18nProvider>
    );
  }

  if (openingTimer && !isTimerExpired && !dismissCountdown) {
    return (
      <I18nProvider>
        <OpeningCountdown
          targetDate={openingTimer}
          message={openingMessage}
          onDismiss={() => setDismissCountdown(true)}
          onExpired={() => setDismissCountdown(true)}
        />
      </I18nProvider>
    );
  }

  return (
    <SplashScreen>
      <LazyMotion features={domAnimation}>
      <QueryClientProvider client={queryClient}>
      <I18nProvider>
      <NavigationProvider>
      <ToastProvider>
      <ErrorBoundary>
      <BrowserRouter>
      <AuthProvider>
      <EarlyAccessStatusSync />
      <TopLoader />
      <EarlyAccessFocusGuard>
        <AppRouter />
      </EarlyAccessFocusGuard>
    </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
    {!focusActive && <ChatWidget />}
    </ToastProvider>
    </NavigationProvider>
    </I18nProvider>
    </QueryClientProvider>
      </LazyMotion>
    </SplashScreen>
  );
}
