import { useState, useMemo } from "react";
import { ExternalLink, MessageCircle, Shield, TrendingUp, AlertTriangle, DollarSign, Search, Filter } from "lucide-react";
import { useScrapedProducts, useScrapedStats } from "../../lib/queries";
import { KpiRow } from "../../components/ressel/KpiRow";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import type { ScrapedProduct } from "../../lib/data/scraper";

const AUTHENTICITY_COLORS: Record<string, string> = {
  authentique: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  "best replica": "bg-purple-500/10 text-purple-400 border-purple-500/20",
  replica: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  faux: "bg-red-500/10 text-red-400 border-red-500/20",
  incertain: "bg-foreground/10 text-foreground/60 border-foreground/10",
};

const AUTHENTICITY_LABELS: Record<string, string> = {
  authentique: "Authentique",
  "best replica": "Best Replica",
  replica: "Replica",
  faux: "Faux",
  incertain: "Incertain",
};

const CATEGORIES = ["Toutes", "Sneakers", "T-shirt", "Veste", "Pantalon", "Sac", "Accessoire"];

export default function TelegramScraper() {
  const [search, setSearch] = useState("");
  const [authFilter, setAuthFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const { data: stats, isLoading: statsLoading } = useScrapedStats();
  const { data: products, isLoading } = useScrapedProducts({ search: search || undefined });

  const filtered = useMemo(() => {
    if (!products) return [];
    return products.filter((p) => {
      if (authFilter !== "all" && p.authenticity !== authFilter) return false;
      if (categoryFilter !== "all") {
        const cat = p.category.toLowerCase();
        const filter = categoryFilter.toLowerCase();
        if (filter === "sneakers" && !cat.includes("sneaker")) return false;
        if (filter !== "sneakers" && !cat.includes(filter)) return false;
      }
      return true;
    });
  }, [products, authFilter, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Telegram Scraper</h1>
          <p className="text-foreground/60 text-sm mt-1">
            Produits scannés depuis les canaux Telegram vêtements
          </p>
        </div>
        <a
          href="https://t.me/BizFactoryScraperBot"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 text-sm hover:bg-purple-500/20 transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          Configurer le Bot
        </a>
      </div>

      {!statsLoading && stats && (
        <KpiRow items={[
          { icon: MessageCircle, label: "Total scannés", value: stats.total.toString(), color: "from-purple-400 to-indigo-500" },
          { icon: Shield, label: "Authentiques", value: stats.authentique.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: TrendingUp, label: "Best Replicas", value: stats.best_replica.toString(), color: "from-purple-400 to-purple-500" },
          { icon: AlertTriangle, label: "Faux", value: stats.faux.toString(), color: "from-red-400 to-rose-500" },
          { icon: DollarSign, label: "Prix moyen", value: `${stats.avgPrice}€`, color: "from-amber-400 to-orange-500" },
        ]} />
      )}

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher marque, modèle..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-foreground/5 border border-foreground/10 text-sm text-foreground placeholder:text-foreground/20 outline-none focus:border-purple-500/30 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-foreground/60" />
          <select
            value={authFilter}
            onChange={(e) => setAuthFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-foreground/5 border border-foreground/10 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc]/70 focus-visible:border-[#c084fc]/60"
          >
            <option value="all">Toute authenticité</option>
            <option value="authentique">Authentique</option>
            <option value="best replica">Best Replica</option>
            <option value="replica">Replica</option>
            <option value="faux">Faux</option>
            <option value="incertain">Incertain</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-foreground/5 border border-foreground/10 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc]/70 focus-visible:border-[#c084fc]/60"
          >
            <option value="all">Toute catégorie</option>
            {CATEGORIES.filter(c => c !== "Toutes").map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-64 rounded-xl bg-foreground/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <MessageCircle className="w-12 h-12 mx-auto text-foreground/20 mb-4" />
          <p className="text-foreground/60">Aucun produit trouvé</p>
          <p className="text-foreground/20 text-sm mt-1">
            Ajoute le bot dans un canal Telegram pour commencer le scraping
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProductCard({ product: p, index }: { product: ScrapedProduct; index: number }) {
  const [imgError, setImgError] = useState(false);
  const initials = p.brand.slice(0, 2).toUpperCase();

  return (
    <div
      className="stagger-fade-in group"
      style={{ animationDelay: `${index * 30}ms` }}
    >
      <GlassCard className="p-0 overflow-hidden transition-colors group-hover:border-purple-500/30">
        {/* Image */}
        <a href={p.source_url} target="_blank" rel="noopener noreferrer" className="block">
          <div className="relative aspect-[4/3] bg-foreground/5 overflow-hidden">
            {!imgError && p.images[0] ? (
              <img
                src={p.images[0]}
                alt={`${p.brand} ${p.model}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                onError={() => setImgError(true)}
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-4xl font-bold text-foreground/10">{initials}</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
            <div className="absolute top-2 right-2">
              <span className={cn(
                "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border",
                AUTHENTICITY_COLORS[p.authenticity] || AUTHENTICITY_COLORS.incertain
              )}>
                {AUTHENTICITY_LABELS[p.authenticity] || p.authenticity}
              </span>
            </div>
            {p.best_offer && (
              <div className="absolute top-2 left-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Best offer: {p.best_offer}€
                </span>
              </div>
            )}
          </div>
        </a>

        {/* Content */}
        <div className="p-3 space-y-2">
          <div className="flex items-start justify-between">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-medium text-foreground truncate group-hover:text-emerald-300 transition-colors">
                {p.brand} {p.model}
              </h3>
              <p className="text-[11px] text-foreground/50 truncate">{p.category}</p>
            </div>
            <div className="text-right flex-shrink-0 ml-2">
              <div className="text-sm font-bold text-emerald-400">{p.price}€</div>
              {p.best_offer && (
                <div className="text-[10px] text-foreground/50 line-through">{p.best_offer}€</div>
              )}
            </div>
          </div>

          <p className="text-[11px] text-foreground/50 line-clamp-2 leading-relaxed">
            {p.description || p.raw_text}
          </p>

          <div className="flex flex-wrap gap-1">
            {p.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-foreground/5 text-foreground/60">
                #{tag}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-foreground/[0.06]">
            <div className="flex items-center gap-1 text-[10px] text-foreground/50">
              {p.size && <span>{p.size}</span>}
              {p.size && p.location && <span>•</span>}
              {p.location && <span>{p.location}</span>}
              {p.seller_username && (
                <>
                  <span>•</span>
                  <span className="text-purple-400/60">{p.seller_username}</span>
                </>
              )}
            </div>
            <a
              href={p.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground/20 hover:text-purple-400 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

