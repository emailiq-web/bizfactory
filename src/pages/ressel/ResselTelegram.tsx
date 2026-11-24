import { useState, useMemo } from "react";
import { ExternalLink, MessageCircle, Package, ShoppingCart, Bell, Plus, Search, X, Maximize2 } from "lucide-react";
import { useScrapedProducts, useScrapedStats, useCreateResselProduct } from "../../lib/queries";
import { KpiRow } from "../../components/ressel/KpiRow";
import { GlassCard } from "../../components/GlassCard";
import { cn, generateId } from "../../lib/utils";
import type { ScrapedProduct } from "../../lib/data/scraper";

const AUTH_COLORS: Record<string, string> = {
  authentique: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  "best replica": "bg-blue-500/10 text-blue-400 border-blue-500/20",
  replica: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  faux: "bg-red-500/10 text-red-400 border-red-500/20",
  incertain: "bg-foreground/10 text-foreground/60 border-foreground/10",
};

const AUTH_LABELS: Record<string, string> = {
  authentique: "Authentique",
  "best replica": "Best Replica",
  replica: "Replica",
  faux: "Faux",
  incertain: "Incertain",
};

function ProductDetail({ product, onClose }: { product: ScrapedProduct; onClose: () => void }) {
  const [imgIndex, setImgIndex] = useState(0);
  const images = product.images?.filter(Boolean) || [];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-8 pb-8 overflow-y-auto" onClick={onClose}>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="relative w-full max-w-lg bg-[var(--background)] rounded-2xl border border-sky-500/20 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors">
          <X className="w-4 h-4" />
        </button>

        {images.length > 0 && (
          <div className="relative aspect-square bg-foreground/5">
            <img src={images[imgIndex]} alt={product.brand}
              className="w-full h-full object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
            {images.length > 1 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                {images.map((_, i) => (
                  <button key={i} onClick={() => setImgIndex(i)}
                    className={cn("w-2 h-2 rounded-full transition-all", i === imgIndex ? "bg-white w-4" : "bg-white/40")} />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-foreground">{product.brand} {product.model}</h2>
              {product.category && <p className="text-xs text-foreground/60">{product.category}</p>}
            </div>
            <span className={cn("shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border", AUTH_COLORS[product.authenticity] || AUTH_COLORS.incertain)}>
              {AUTH_LABELS[product.authenticity] || product.authenticity}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-2xl font-bold text-emerald-400">{product.price}€</div>
            {product.best_offer && <div className="text-sm text-foreground/50 line-through">{product.best_offer}€</div>}
            {product.condition && <div className="text-xs text-foreground/60 ml-auto">{product.condition}</div>}
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            {product.size && (
              <div className="p-2.5 rounded-xl bg-foreground/5">
                <p className="text-[10px] text-foreground/60 uppercase tracking-wider">Taille</p>
                <p className="font-medium text-foreground">{product.size}</p>
              </div>
            )}
            {product.location && (
              <div className="p-2.5 rounded-xl bg-foreground/5">
                <p className="text-[10px] text-foreground/60 uppercase tracking-wider">Localisation</p>
                <p className="font-medium text-foreground">{product.location}</p>
              </div>
            )}
            {product.source_channel && (
              <div className="p-2.5 rounded-xl bg-foreground/5">
                <p className="text-[10px] text-foreground/60 uppercase tracking-wider">Source</p>
                <p className="font-medium text-sky-400">{product.source_channel}</p>
              </div>
            )}
            <div className="p-2.5 rounded-xl bg-foreground/5">
              <p className="text-[10px] text-foreground/60 uppercase tracking-wider">Prix coûtant</p>
              <p className="font-medium text-foreground">{Math.round(product.price * 0.4)}€</p>
            </div>
          </div>

          {(product.description || product.raw_text) && (
            <div>
              <p className="text-[10px] text-foreground/60 uppercase tracking-wider mb-1">Description</p>
              <p className="text-sm text-foreground/70 leading-relaxed">{product.description || product.raw_text}</p>
            </div>
          )}

          {product.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {product.tags.map((t) => (
                <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-foreground/5 text-foreground/50 border border-foreground/10">#{t}</span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <a href={product.source_url} target="_blank" rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20 text-sm font-medium hover:bg-sky-500/20 transition">
              <ExternalLink className="w-4 h-4" /> Voir sur Telegram
            </a>
            <button
              onClick={() => {
                (window as any).__addToCatalog?.(product);
              }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-sm font-medium hover:bg-emerald-500/20 transition">
              <Plus className="w-4 h-4" /> Ajouter au catalogue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResselTelegram() {
  const [search, setSearch] = useState("");
  const [authFilter, setAuthFilter] = useState("all");
  const [selected, setSelected] = useState<ScrapedProduct | null>(null);
  const { data: stats } = useScrapedStats();
  const { data: products } = useScrapedProducts({ search: search || undefined });
  const createProduct = useCreateResselProduct();

  const filtered = useMemo(() => {
    if (!products) return [];
    return products.filter((p) => {
      if (authFilter !== "all" && p.authenticity !== authFilter) return false;
      return true;
    });
  }, [products, authFilter]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Telegram Scraper</h1>
          <p className="text-foreground/60 text-sm mt-1">Meilleurs deals scrappés depuis les canaux Telegram</p>
        </div>
      </div>

      {stats && (
        <KpiRow items={[
          { icon: MessageCircle, label: "Total scannés", value: stats.total.toString(), color: "from-blue-400 to-indigo-500" },
          { icon: Package, label: "Authentiques", value: stats.authentique.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: ShoppingCart, label: "Best Replicas", value: stats.best_replica.toString(), color: "from-blue-400 to-cyan-500" },
          { icon: Bell, label: "Alertes deals", value: (stats.authentique + stats.best_replica).toString(), color: "from-amber-400 to-orange-500" },
        ]} />
      )}

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher marque, modèle..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-foreground/5 border border-foreground/10 text-sm text-foreground placeholder:text-foreground/20 outline-none focus:border-sky-500/30 focus-visible:ring-2 focus-visible:ring-[#c084fc]/60 transition-colors" />
        </div>
        <select value={authFilter} onChange={(e) => setAuthFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-foreground/5 border border-foreground/10 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc]/70 focus-visible:border-[#c084fc]/60">
          <option value="all">Toute authenticité</option>
          <option value="authentique">Authentique</option>
          <option value="best replica">Best Replica</option>
          <option value="replica">Replica</option>
          <option value="faux">Faux</option>
        </select>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((p, i) => (
          <div key={p.id} className="stagger-fade-in" style={{ animationDelay: `${i * 30}ms` }}>
            <GlassCard className="p-0 overflow-hidden group hover:border-sky-500/30 transition-colors" hover={false}>
              <div className="cursor-pointer" onClick={() => setSelected(p)}>
                <div className="relative aspect-[4/3] bg-foreground/5 overflow-hidden">
                  {p.images[0] ? (
                    <img src={p.images[0]} alt={p.brand}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl font-bold text-foreground/10">{p.brand.slice(0, 2).toUpperCase()}</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                  <div className="absolute top-2 right-2">
                    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border", AUTH_COLORS[p.authenticity] || AUTH_COLORS.incertain)}>
                      {AUTH_LABELS[p.authenticity] || p.authenticity}
                    </span>
                  </div>
                  {p.best_offer && (
                    <div className="absolute top-2 left-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        Best offer: {p.best_offer}€
                      </span>
                    </div>
                  )}
                  <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40 text-white text-[10px] backdrop-blur-sm">
                      <Maximize2 className="w-3 h-3" /> Détails
                    </span>
                  </div>
                </div>
                <div className="p-3 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-medium text-foreground truncate">{p.brand} {p.model}</h3>
                      <p className="text-[11px] text-foreground/50 truncate">{p.category}</p>
                    </div>
                    <div className="text-right flex-shrink-0 ml-2">
                      <div className="text-sm font-bold text-emerald-400">{p.price}€</div>
                      {p.best_offer && <div className="text-[10px] text-foreground/50 line-through">{p.best_offer}€</div>}
                    </div>
                  </div>
                  <p className="text-[11px] text-foreground/50 line-clamp-2">{p.description || p.raw_text}</p>
                  <div className="flex flex-wrap gap-1">
                    {p.tags?.slice(0, 3).map((t: string) => (
                      <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-foreground/5 text-foreground/60">#{t}</span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-foreground/[0.06]">
                    <div className="flex items-center gap-1 text-[10px] text-foreground/50">
                      {p.size && <span>{p.size}</span>}
                      {p.size && p.location && <span>•</span>}
                      {p.location && <span>{p.location}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const name = `${p.brand} ${p.model}`.trim() || p.brand;
                          createProduct.mutate({
                            id: `PRD-${generateId()}`,
                            name,
                            image: p.images[0] || "📦",
                            costPrice: Math.round(p.price * 0.4),
                            sellPrice: p.price,
                            stock: 1,
                            platform: "Telegram",
                            category: p.category || "Vêtement",
                            status: "actif",
                            margin: 60,
                            addedDate: new Date().toISOString().split("T")[0],
                            description: p.description,
                            images: p.images,
                            tags: p.tags,
                          } as any);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[10px] hover:bg-sky-500/20 transition"
                      >
                        <Plus className="w-3 h-3" /> Catalogue
                      </button>
                      <a href={p.source_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-foreground/20 hover:text-sky-400 transition-colors">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>
          </div>
        ))}
      </div>

      {selected && <ProductDetail product={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
