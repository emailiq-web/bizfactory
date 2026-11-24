import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ShoppingCart, TrendingUp, MessageSquare, Sparkles, Package, BarChart3, Bell,
  Menu, X, LogOut, ChevronRight, Coins, Building2, Truck, RotateCcw, Users, DollarSign, Eye, AlertTriangle,
  FileText, Landmark, Percent, Upload, BellPlus, Link2, HelpCircle, ShieldCheck,
  ChevronDown, Globe, Send, Loader2, Warehouse, Star, Mail, CreditCard, Bot,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { useAuth } from "../../context/AuthContext";
import ResselOnboarding from "../../components/ResselOnboarding";

type NavItem = { to: string; icon: React.FC<{ className?: string }>; label: string; end?: boolean; badge?: string };

const navSections: { label: string; items: NavItem[] }[] = [
  {
    label: "Général",
    items: [
      { to: "/ressel", icon: LayoutDashboard, label: "Vue d'ensemble", end: true },
    ],
  },
  {
    label: "Opérationnel",
    items: [
      { to: "/ressel/orders", icon: ShoppingCart, label: "Commandes" },
      { to: "/ressel/products", icon: Package, label: "Produits" },
      { to: "/ressel/suppliers", icon: Building2, label: "Fournisseurs" },
      { to: "/ressel/shipments", icon: Truck, label: "Expéditions" },
      { to: "/ressel/returns", icon: RotateCcw, label: "Retours & Remb." },
      { to: "/ressel/clients", icon: Users, label: "Clients" },
      { to: "/ressel/shipping-zones", icon: Truck, label: "Zones d'expédition" },
      { to: "/ressel/warehouses", icon: Warehouse, label: "Entrepôts" },
      { to: "/ressel/purchase-orders", icon: FileText, label: "Bons de commande" },
    ],
  },
  {
    label: "Finances",
    items: [
      { to: "/ressel/revenue", icon: TrendingUp, label: "Revenus & Profits" },
      { to: "/ressel/margin-by-platform", icon: Percent, label: "Marge par Plateforme" },
      { to: "/ressel/tax-reports", icon: Landmark, label: "Rapports Fiscaux" },
      { to: "/ressel/subscription", icon: DollarSign, label: "Abonnement Ressel" },
      { to: "/ressel/coupons", icon: Percent, label: "Coupons & Promos" },
      { to: "/ressel/invoices", icon: FileText, label: "Factures" },
      { to: "/ressel/vat", icon: Percent, label: "TVA" },
      { to: "/ressel/bank-reconciliation", icon: CreditCard, label: "Rapprochement Bancaire" },
      { to: "/ressel/payments", icon: CreditCard, label: "Paiements" },
    ],
  },
  {
    label: "Analytics & IA",
    items: [
      { to: "/ressel/analytics", icon: BarChart3, label: "Analytics" },
      { to: "/ressel/pricing", icon: Eye, label: "Pricing Dynamique" },
      { to: "/ressel/competitors", icon: TrendingUp, label: "Analyse Concurrents" },
      { to: "/ressel/stock-forecast", icon: AlertTriangle, label: "Prévisions Stock" },
      { to: "/ressel/reports", icon: FileText, label: "Rapports & Export" },
      { to: "/ressel/product-reviews", icon: Star, label: "Avis Produits" },
      { to: "/ressel/ai-descriptions", icon: Sparkles, label: "Descriptions IA" },
      { to: "/ressel/repricing", icon: TrendingUp, label: "Repricing" },
    ],
  },
  {
    label: "Productivité",
    items: [
      { to: "/ressel/import-export", icon: Upload, label: "Import/Export CSV" },
      { to: "/ressel/aliexpress-import", icon: Globe, label: "Import AliExpress", badge: "NEW" },
      { to: "/ressel/notification-rules", icon: BellPlus, label: "Règles Notifications", badge: "NEW" },
      { to: "/ressel/platforms-connect", icon: Link2, label: "Multi-comptes" },
      { to: "/ressel/affiliate", icon: Users, label: "Affiliation" },
      { to: "/ressel/connectors", icon: Link2, label: "Connecteurs E-commerce" },
    ],
  },
  {
    label: "IA & Support",
    items: [
      { to: "/ressel/product-finder", icon: Sparkles, label: "Product Finder IA" },
      { to: "/ressel/estimator", icon: Sparkles, label: "Estimateur Photo IA" },
      { to: "/ressel/alerts", icon: Bell, label: "Alertes IA" },
      { to: "/ressel/telegram", icon: Send, label: "Telegram Scraper", badge: "NEW" },
      { to: "/ressel/support", icon: MessageSquare, label: "Support" },
      { to: "/ressel/newsletter", icon: Mail, label: "Newsletter" },
      { to: "/ressel/chatbot", icon: Bot, label: "Chatbot" },
    ],
  },
];

export default function ResselLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const navigate = useNavigate();
  const { user, signOut, isLoading } = useAuth();

  useEffect(() => {
    const done = localStorage.getItem("ressel_tutorial_done");
    if (!done) {
      const timer = setTimeout(() => setShowTutorial(true), 300);
      return () => clearTimeout(timer);
    }
  }, []);

  // Restore collapsed state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ressel_sidebar_collapsed");
      if (saved) setCollapsedSections(new Set(JSON.parse(saved)));
    } catch {
      // Données localStorage invalides : on garde l'état de départ des sections.
    }
  }, []);

  // Tous les hooks sont appelés avant ce retour conditionnel (règle des hooks React).
  if (isLoading) return <div className="min-h-screen bg-[#050505] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-emerald-400" /></div>;

  const toggleSection = (label: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label); else next.add(label);
      localStorage.setItem("ressel_sidebar_collapsed", JSON.stringify([...next]));
      return next;
    });
  };

  const handleCloseTutorial = () => {
    setShowTutorial(false);
    localStorage.setItem("ressel_tutorial_done", "true");
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  const NavEntry = ({ item, onClick }: { item: NavItem; onClick?: () => void }) => (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          "group flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200",
          isActive
            ? "bg-emerald-500/15 text-emerald-300 font-medium border border-emerald-500/20"
            : "text-foreground/60 hover:text-foreground/80 hover:bg-foreground/[0.04]"
        )
      }
    >
      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200">
        <item.icon className="w-4 h-4" />
      </div>
      <span className="flex-1">{item.label}</span>
      {item.badge && (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
          {item.badge}
        </span>
      )}
      <ChevronRight className="w-3 h-3 opacity-0 -ml-2 group-hover:opacity-40 transition-all" />
    </NavLink>
  );

  // admin link
  const adminItem = user?.role === "admin" ? { to: "/ressel/admin", icon: ShieldCheck, label: "Admin Ressel" } : null;

  return (
    <div className="min-h-screen bg-[#050505] flex">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={cn(
        "fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#0a0a0a] border-r border-foreground/[0.06] flex flex-col transition-transform duration-300 lg:translate-x-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-foreground/[0.06]">
          <button onClick={() => navigate("/ressel")} className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-[10px] font-bold text-foreground">R</div>
            <span className="font-grotesk font-bold text-sm text-foreground">Ressel</span>
          </button>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 rounded hover:bg-foreground/5 text-foreground/60">
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navSections.map((section) => {
            const isCollapsed = collapsedSections.has(section.label);
            return (
              <div key={section.label}>
                <button
                  onClick={() => toggleSection(section.label)}
                  className="flex items-center gap-1.5 w-full px-3 py-1.5 text-[9px] text-foreground/20 uppercase tracking-widest font-medium hover:text-foreground/60 transition"
                >
                  <ChevronDown className={cn("w-3 h-3 transition-transform", isCollapsed && "-rotate-90")} />
                  {section.label}
                </button>
                {!isCollapsed && (
                  <div className="space-y-0.5 mt-0.5">
                    {section.items.map((item) => (
                      <NavEntry key={item.to} item={item} onClick={() => setSidebarOpen(false)} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {adminItem && (
            <div>
              <div className="px-3 py-1.5 text-[9px] text-foreground/20 uppercase tracking-widest font-medium">Administration</div>
              <NavEntry item={adminItem} onClick={() => setSidebarOpen(false)} />
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-foreground/[0.06] space-y-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-foreground/[0.03]">
            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <div className="flex-1 min-w-0 flex items-center justify-between text-[10px]">
              <span className="text-foreground/60">Compte Ressel</span>
              <span className={user?.license_active ? "text-emerald-400" : "text-amber-400"}>
                {user?.license_active ? "Licence active" : "Licence inactive"}
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-foreground/50 hover:text-foreground/60 hover:bg-foreground/[0.03] transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 h-14 bg-[#050505]/80 backdrop-blur-lg border-b border-foreground/[0.06] flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-2">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded-lg hover:bg-foreground/5 text-foreground/60">
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => { setShowTutorial(true); localStorage.removeItem("ressel_tutorial_done"); }}
              className="p-1.5 rounded-lg hover:bg-foreground/5 text-foreground/50 hover:text-emerald-400 transition-colors"
              title="Tutoriel du dashboard"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center gap-2 text-xs text-foreground/60">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-[9px] font-bold text-foreground">
                {user?.name?.charAt(0) || "U"}
              </div>
              {user?.name}
            </div>
          </div>
        </header>

        <main className="p-4 lg:p-6 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>

      {showTutorial && <ResselOnboarding onClose={handleCloseTutorial} />}
    </div>
  );
}
