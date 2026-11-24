import { useLocation, useResolvedPath } from "react-router-dom";
import { ChevronRight, Home, LayoutDashboard, Store, Package, ShoppingCart, TrendingUp, Settings, Key } from "lucide-react";
import { m } from "framer-motion";

const ROUTE_LABELS: Record<string, { label: string; icon: any }> = {
  "/dashboard": { label: "Dashboard", icon: LayoutDashboard },
  "/my-store": { label: "Ma boutique", icon: Store },
  "/products": { label: "Produits", icon: Package },
  "/orders": { label: "Commandes", icon: ShoppingCart },
  "/analytics": { label: "Statistiques", icon: TrendingUp },
  "/settings": { label: "Paramètres", icon: Settings },
  "/mes-licences": { label: "Mes licences", icon: Key },
};

export function Breadcrumbs() {
  const location = useLocation();
  const path = useResolvedPath(location.pathname).pathname;

  const crumbs = path.split("/").filter(Boolean).reduce((acc: { label: string; to: string }[], _, i) => {
    const to = "/" + acc.map(a => a.to).concat(path.split("/").filter(Boolean).slice(0, i + 1)).join("/");
    const label = ROUTE_LABELS[to]?.label || path.split("/").filter(Boolean)[i];
    return [...acc, { label, to }];
  }, []);

  return (
    <m.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-1 text-[11px] text-[#a78bfa] mb-4"
    >
      <button
        onClick={() => window.location.href = "/dashboard"}
        className="flex items-center gap-1 hover:text-[#c084fc] transition-colors"
      >
        <Home className="w-3 h-3" /> <span>Accueil</span>
      </button>
      {crumbs.map((crumb, i) => (
        <span key={crumb.to} className="flex items-center gap-1 text-[#c084fc]/80">
          <ChevronRight className="w-3 h-3" />
          <button
            onClick={() => window.location.href = crumb.to}
            className={`hover:text-[#c084fc] transition-colors ${i === crumbs.length - 1 ? "text-[#c084fc] font-medium" : ""}`}
          >
            {crumb.label}
          </button>
        </span>
      ))}
    </m.div>
  );
}
