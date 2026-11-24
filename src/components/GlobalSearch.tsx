import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { X, ArrowRight, LayoutDashboard, Store, Package, ShoppingCart, TrendingUp, Key, Settings } from "lucide-react";
import { Input } from "../components/ui/input";
import { useNavigate } from "react-router-dom";

const SEARCH_ITEMS = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Ma boutique", to: "/my-store", icon: Store },
  { label: "Produits", to: "/products", icon: Package },
  { label: "Commandes", to: "/orders", icon: ShoppingCart },
  { label: "Statistiques", to: "/analytics", icon: TrendingUp },
  { label: "Mes licences", to: "/mes-licences", icon: Key },
  { label: "Paramètres", to: "/settings", icon: Settings },
];

export function SearchModal({ onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const navigate = useNavigate();

  const results = SEARCH_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelected(0);
  }, [query]);

  const handleSelect = (item: typeof SEARCH_ITEMS[number]) => {
    navigate(item.to);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
    if (e.key === "Enter") {
      e.preventDefault();
      if (results[selected]) handleSelect(results[selected]);
    }
  };

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <m.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-[#0b0813] border border-[#1a1a2e] rounded-2xl p-6 w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-grotesk font-bold text-foreground text-sm">Recherche rapide</h2>
          <button onClick={onClose} className="text-[#5a4a6e] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Chercher une page, une commande, un produit..."
          className="mb-4"
          onKeyDown={handleKeyDown}
          autoFocus
        />
        <div className="max-h-60 overflow-y-auto space-y-1">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[#5a4a6e]">Aucun résultat</div>
          ) : (
            results.map((item, i) => (
              <button
                key={item.to}
                onClick={() => handleSelect(item)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors text-left ${
                  i === selected ? "bg-[#c084fc]/10 text-[#c084fc]" : "text-[#7a6a8e] hover:bg-[#1a1a2e]"
                }`}
              >
                <item.icon className={`w-4 h-4 shrink-0 ${i === selected ? "text-[#c084fc]" : "text-[#1a1a2e]"}`} />
                <span className="flex-1">{item.label}</span>
                <ArrowRight className="w-3 h-3 opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            ))
          )}
        </div>
        <p className="mt-3 text-[10px] text-[#5a4a6e]">Ou appuyez sur <kbd className="px-1.5 py-0.5 rounded bg-[#1a1a2e] border border-[#2a1a3e] text-xs">Ctrl + K</kbd> pour ouvrir</p>
      </m.div>
    </m.div>
  );
}

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <SearchModal open={open} onClose={onClose} />;
}
