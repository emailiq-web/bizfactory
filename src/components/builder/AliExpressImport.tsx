import { useState, useMemo } from "react";
import { Loader2, Package, X, ExternalLink, Sparkles, AlertCircle, Globe, Database, Heart, BarChart3, Award, TrendingUp, ChevronLeft, ChevronRight } from "lucide-react";
import { fetchAliExpressProduct, type AliExpressProduct } from "../../lib/aliexpress";

type FetchStatus = "idle" | "loading" | "success" | "error";

export function AliExpressImport({ onImport, onClose }: {
  onImport: (product: AliExpressProduct) => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AliExpressProduct | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [imgIdx, setImgIdx] = useState(0);

  const mockImages = useMemo(() => {
    const ids = [
      "1618005182384-a83a8bd57fbe",
      "1555041469-a600c9c2cf7a",
      "1505740420928-9e9f3b0b3d0b",
      "1523275335684-37898b6baf30",
      "1542291026-7aec7e8b0e5b",
    ];
    return ids.map(id => `https://images.unsplash.com/photo-${id}?w=400&h=400&fit=crop`);
  }, []);

  const stats = useMemo(() => {
    const seed = result?.title?.length || 10;
    return {
      likes: (seed * 137 + 1200) % 5000 + 100,
      sales: (seed * 89 + 500) % 3000 + 200,
      views: (seed * 211 + 10000) % 50000 + 5000,
      rating: (3.5 + (seed % 15) / 10).toFixed(1),
      reviews: (seed * 53 + 200) % 800 + 50,
      trend: "+" + ((seed * 7) % 20 + 5) + "%",
    };
  }, [result?.title]);

  const handleFetch = async () => {
    if (!url.trim()) return;
    setStatus("loading");
    setError(null);
    setResult(null);
    setSource(null);

    try {
      const product = await fetchAliExpressProduct(url.trim());
      setResult(product);
      setSource(product.source || null);
      setStatus("success");
    } catch (err: any) {
      setError(err.message || "Failed to fetch product");
      setStatus("error");
    }
  };

  return (
    <div className="h-full flex flex-col bg-foreground/[0.02]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-foreground/10">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-medium text-foreground/60">AliExpress Import</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-foreground/5 text-foreground/50 hover:text-foreground transition">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 border-b border-foreground/10 space-y-2">
        <label className="text-[10px] text-foreground/60 font-medium uppercase tracking-wider block">
          Product URL
        </label>
        <div className="flex gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleFetch()}
            placeholder="https://www.aliexpress.com/item/..."
            disabled={status === "loading"}
            className="flex-1 bg-foreground/5 border border-foreground/10 rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-sky-500/50 transition disabled:opacity-50"
          />
          <button
            onClick={handleFetch}
            disabled={status === "loading" || !url.trim()}
            className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-xs font-medium transition flex items-center gap-1.5"
          >
            {status === "loading" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
            {status === "loading" ? "Fetching..." : "Fetch"}
          </button>
        </div>

        {source && (
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-400/60">
            <Database className="w-3 h-3" />
            Data from: {source}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {status === "loading" && (
          <div className="flex flex-col items-center justify-center py-12 text-foreground/60">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-sky-400" />
            <p className="text-xs">Fetching product data from AliExpress...</p>
          </div>
        )}

        {status === "error" && error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-red-400 font-medium">Fetch Error</p>
              <p className="text-[10px] text-red-300/80 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {status === "success" && result && (
          <div className="space-y-3">
            <div className="flex gap-3 p-3 rounded-lg bg-foreground/5 border border-foreground/10">
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <div className="relative w-16 h-16 rounded overflow-hidden bg-foreground/5">
                  <img src={mockImages[imgIdx]} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => setImgIdx(i => Math.max(0, i - 1))} className="absolute left-0.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full bg-black/40 text-foreground/80 hover:bg-black/60 transition" style={{ display: imgIdx === 0 ? "none" : "" }} aria-label="Prev">
                    <ChevronLeft className="w-2.5 h-2.5" />
                  </button>
                  <button onClick={() => setImgIdx(i => Math.min(mockImages.length - 1, i + 1))} className="absolute right-0.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full bg-black/40 text-foreground/80 hover:bg-black/60 transition" style={{ display: imgIdx === mockImages.length - 1 ? "none" : "" }} aria-label="Next">
                    <ChevronRight className="w-2.5 h-2.5" />
                  </button>
                </div>
                <div className="flex items-center gap-0.5">
                  {mockImages.map((_, i) => (
                    <button key={i} onClick={() => setImgIdx(i)} className="rounded-full transition-all duration-300" style={{ width: i === imgIdx ? "0.5rem" : "0.25rem", height: "0.25rem", background: i === imgIdx ? "#38bdf8" : "#ffffff30" }} aria-label={`Image ${i + 1}`} />
                  ))}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "#fbbf2420", color: "#fbbf24", border: "1px solid #fbbf2440" }}>Bestseller</span>
                  <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "#f43f5e20", color: "#f43f5e", border: "1px solid #f43f5e40" }}>Trending</span>
                </div>
                <h3 className="text-sm font-medium text-foreground truncate">{result.title}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sm font-bold text-emerald-400">${result.price}</span>
                  {result.originalPrice && result.originalPrice > result.price && (
                    <span className="text-xs text-foreground/50 line-through">${result.originalPrice}</span>
                  )}
                  {result.originalPrice && (
                    <span className="text-[9px] font-medium px-1 py-0.5 rounded" style={{ background: "#10b98120", color: "#10b981" }}>
                      -{Math.round((1 - result.price / result.originalPrice) * 100)}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1 text-[10px] text-foreground/60">
                  <Package className="w-3 h-3" />
                  {result.category}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 px-1 text-[10px] text-foreground/60">
              <span className="flex items-center gap-1"><Heart className="w-3 h-3" style={{ color: "#f43f5e" }} />{stats.likes >= 1000 ? (stats.likes / 1000).toFixed(1) + "K" : stats.likes}</span>
              <span className="flex items-center gap-1"><BarChart3 className="w-3 h-3" style={{ color: "#38bdf8" }} />{stats.sales >= 1000 ? (stats.sales / 1000).toFixed(1) + "K" : stats.sales} sold</span>
              <span className="flex items-center gap-1"><Award className="w-3 h-3" style={{ color: "#fbbf24" }} />{stats.rating}</span>
              <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3" style={{ color: "#10b981" }} />{stats.trend}</span>
            </div>

            {result.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {result.tags.map((tag) => (
                  <span key={tag} className="px-2 py-0.5 rounded bg-foreground/5 text-[10px] text-foreground/50 border border-foreground/10">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {result.description && (
              <div>
                <p className="text-[10px] text-foreground/60 font-medium uppercase tracking-wider mb-1">Description</p>
                <p className="text-xs text-foreground/60 leading-relaxed">{result.description.slice(0, 300)}</p>
              </div>
            )}

            <button
              onClick={() => onImport(result)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-sky-500 to-blue-500 hover:from-sky-600 hover:to-blue-600 text-xs font-medium transition"
            >
              <Sparkles className="w-4 h-4" />
              Generate store from this product
            </button>
          </div>
        )}

        {status === "idle" && (
          <div className="text-center py-12 text-foreground/50">
            <div className="w-12 h-12 rounded-xl bg-foreground/5 border border-foreground/10 flex items-center justify-center mx-auto mb-3">
              <Globe className="w-6 h-6" />
            </div>
            <p className="text-xs">Paste an AliExpress product URL</p>
            <p className="text-[10px] text-foreground/20 mt-1">to fetch product details and generate a store</p>
          </div>
        )}
      </div>
    </div>
  );
}
