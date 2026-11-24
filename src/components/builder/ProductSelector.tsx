import { useState, useEffect } from "react";
import { Package, Search, Check, X, Loader2, ShoppingBag } from "lucide-react";
import { cn } from "../../lib/utils";
import { supabase } from "../../lib/supabase";
import type { Product } from "../../lib/types";

export function ProductSelector({ selected, onSelect, onClose }: {
  selected: Product[];
  onSelect: (products: Product[]) => void;
  onClose: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(selected.map((p) => p.id)));

  useEffect(() => {
    supabase.from("products").select("*").then(({ data: all, error }) => {
      if (error) { setLoading(false); return; }
      setProducts((all || []).filter((p: Product) => p.status === "active"));
      setLoading(false);
    });
  }, []);

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.category?.toLowerCase().includes(search.toLowerCase())
  );

  const toggle = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelectedIds(next);
  };

  const confirm = () => {
    onSelect(products.filter((p) => selectedIds.has(p.id)));
    onClose();
  };

  return (
    <div className="h-full flex flex-col bg-foreground/[0.02]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-foreground/10">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-medium text-foreground/60">Products ({selectedIds.size} selected)</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-foreground/5 text-foreground/50 hover:text-foreground transition">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-3 py-2 border-b border-foreground/10">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-foreground/50" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full bg-foreground/5 border border-foreground/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-sky-500/50 transition"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-foreground/50" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-foreground/50 text-xs">
            <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No products found</p>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {filtered.map((p) => (
              <button
                key={p.id}
                onClick={() => toggle(p.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition text-xs",
                  selectedIds.has(p.id)
                    ? "bg-sky-500/10 border border-sky-500/30"
                    : "hover:bg-foreground/5 border border-transparent",
                )}
              >
                <div className={cn(
                  "w-4 h-4 rounded border flex items-center justify-center shrink-0 transition",
                  selectedIds.has(p.id)
                    ? "bg-sky-500 border-sky-500"
                    : "border-foreground/20",
                )}>
                  {selectedIds.has(p.id) && <Check className="w-3 h-3 text-foreground" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-foreground/80 truncate">{p.name}</div>
                  <div className="text-foreground/50 mt-0.5">{p.category} · ${p.price}</div>
                </div>
                {p.image_url && (
                  <img src={p.image_url} alt="" className="w-8 h-8 rounded object-cover bg-foreground/5" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 border-t border-foreground/10 flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 px-3 py-2 rounded-lg border border-foreground/10 text-xs text-foreground/50 hover:bg-foreground/5 transition"
        >
          Cancel
        </button>
        <button
          onClick={confirm}
          disabled={selectedIds.size === 0}
          className="flex-1 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-xs font-medium transition"
        >
          Add {selectedIds.size > 0 ? `(${selectedIds.size})` : ""} to builder
        </button>
      </div>
    </div>
  );
}
