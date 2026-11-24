import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Globe, Link, Loader2, Package, ExternalLink, Sparkles, AlertCircle, Database, Download,
  FileText, Check, Copy, ShoppingCart, Rocket, Eye, Palette, RefreshCw, X, Smartphone,
  Monitor, Star, Tag, Zap, Wand2, Truck, Shield, RotateCcw, Heart, Share2, ChevronLeft,
  ChevronRight, BarChart3, Users, Clock, Award, TrendingUp,
} from "lucide-react";
import { fetchAliExpressProduct, type AliExpressProduct } from "../../lib/aliexpress";
import { resselProducts } from "../../lib/data/ressel";
import { generateShopifyCSV, generateShopifyLiquidTheme, downloadAsFile, createZipBlob, downloadBlob } from "../../lib/shopify";
import { generateCode } from "../../lib/builder/ai";
import { createSandbox, writeFiles, runDevServer, destroySandbox, isE2BConfigured } from "../../lib/sandbox/e2b";
import { deployAndVerify } from "../../lib/deploy/vercel";
import { BUILDER_THEMES, getThemeById, buildThemePrompt, type BuilderTheme } from "../../lib/builder/themes";
import type { BuilderFile } from "../../types/builder";
import { cn } from "../../lib/utils";
import { GenerationAnimation } from "../../components/ui/generation-animation";
import { useToast } from "../../components/Toast";

type FetchStatus = "idle" | "loading" | "success" | "error";
type Step = "input" | "scan" | "result" | "generate" | "preview" | "done";

const scanSteps = [
  "Analyse du produit...",
  "Extraction des images...",
  "Création du branding...",
  "Génération de la boutique...",
  "Optimisation conversion...",
];

function InlinePreview({ product, theme }: { product: AliExpressProduct | null; theme: BuilderTheme }) {
  const cardBg = theme.cardColor || "#0f0f0f";
  const textCol = theme.textColor || "#fafafa";
  const mutedCol = theme.secondaryColor || "#71717a";
  const primaryCol = theme.primaryColor || "#6366f1";
  const borderCol = theme.cardColor || "#1e1e2e";
  const bgCol = theme.backgroundColor || "#0a0a0a";
  const [imgIdx, setImgIdx] = useState(0);
  const mockImages = useMemo(() => {
    const ids = [
      "1618005182384-a83a8bd57fbe",
      "1555041469-a600c9c2cf7a",
      "1505740420928-9e9f3b0b3d0b",
      "1523275335684-37898b6baf30",
      "1542291026-7aec7e8b0e5b",
    ];
    return ids.map(id => `https://images.unsplash.com/photo-${id}?w=600&h=600&fit=crop`);
  }, []);
  const stats = useMemo(() => {
    const seed = product?.title.length || 10;
    return {
      likes: (seed * 137 + 1200) % 5000 + 100,
      sales: (seed * 89 + 500) % 3000 + 200,
      views: (seed * 211 + 10000) % 50000 + 5000,
      rating: (3.5 + (seed % 15) / 10).toFixed(1),
      reviews: (seed * 53 + 200) % 800 + 50,
      trend: "+" + ((seed * 7) % 20 + 5) + "%",
    };
  }, [product?.title]);

  // Tous les hooks sont appelés avant ce retour conditionnel.
  if (!product) return null;

  return (
    <div className="w-full" style={{ fontFamily: theme.fontFamily || "system-ui" }}>
      <header className="border-b px-6 py-4 flex items-center justify-between" style={{ borderColor: borderCol, background: bgCol }}>
        <h1 className="text-lg font-bold" style={{ color: primaryCol }}>{product.title.slice(0, 20)}</h1>
        <nav className="flex items-center gap-6 text-sm" style={{ color: mutedCol }} aria-label="Aperçu de la boutique">
          <span style={{ color: primaryCol }}>Shop</span>
          <span>About</span>
          <span>Contact</span>
        </nav>
      </header>

      <div className="px-6 py-16 flex flex-col md:flex-row items-center gap-10" style={{ background: bgCol }}>
        <div className="flex-1 space-y-5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium uppercase tracking-widest px-3 py-1 rounded-full border" style={{ color: primaryCol, borderColor: primaryCol + "40" }}>Premium Product</span>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ background: "#fbbf2420", color: "#fbbf24", border: "1px solid #fbbf2440" }}>Bestseller</span>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ background: "#f43f5e20", color: "#f43f5e", border: "1px solid #f43f5e40" }}>Trending</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold leading-tight" style={{ color: textCol }}>{product.title}</h2>
          <p className="text-base leading-relaxed" style={{ color: mutedCol }}>{product.description?.slice(0, 120)}...</p>
          <div className="flex items-center gap-4">
            <span className="text-3xl font-bold" style={{ color: primaryCol }}>${product.price}</span>
            {product.originalPrice && (
              <span className="text-lg line-through" style={{ color: mutedCol }}>${product.originalPrice}</span>
            )}
            {product.originalPrice && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: "#10b98120", color: "#10b981", border: "1px solid #10b98140" }}>
                -{Math.round((1 - product.price / product.originalPrice) * 100)}% OFF
              </span>
            )}
          </div>
          <div className="flex items-center gap-5 text-xs" style={{ color: mutedCol }}>
            <span className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5" style={{ color: "#f43f5e" }} />{stats.likes >= 1000 ? (stats.likes / 1000).toFixed(1) + "K" : stats.likes}</span>
            <span className="flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5" style={{ color: primaryCol }} />{stats.sales >= 1000 ? (stats.sales / 1000).toFixed(1) + "K" : stats.sales} sold</span>
            <span className="flex items-center gap-1.5"><Award className="w-3.5 h-3.5" style={{ color: "#fbbf24" }} />{stats.rating} ({stats.reviews})</span>
            <span className="flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5" style={{ color: "#10b981" }} />{stats.trend}</span>
          </div>
          <span aria-hidden="true" className="px-8 py-3 rounded-xl text-sm font-medium text-foreground" style={{ background: `linear-gradient(135deg, ${primaryCol}, ${theme.secondaryColor || "#8b5cf6"})` }}>
            Add to Cart
          </span>
        </div>
        <div className="w-80 flex flex-col items-center gap-3">
          <div className="relative w-72 h-72 rounded-2xl overflow-hidden" style={{ background: `linear-gradient(135deg, ${primaryCol}20, ${theme.secondaryColor || "#8b5cf6"}10)`, border: `1px solid ${borderCol}` }}>
            <img src={mockImages[imgIdx]} alt="" className="w-full h-full object-cover transition-opacity duration-300" />
            <button onClick={() => setImgIdx(i => Math.max(0, i - 1))} className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/40 text-foreground/80 hover:bg-black/60 transition" style={{ display: imgIdx === 0 ? "none" : "" }} aria-label="Previous image">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => setImgIdx(i => Math.min(mockImages.length - 1, i + 1))} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/40 text-foreground/80 hover:bg-black/60 transition" style={{ display: imgIdx === mockImages.length - 1 ? "none" : "" }} aria-label="Next image">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {mockImages.map((_, i) => (
              <button key={i} onClick={() => setImgIdx(i)} className="w-2 h-2 rounded-full transition-all duration-300" style={{ background: i === imgIdx ? primaryCol : borderCol, width: i === imgIdx ? "1rem" : "0.5rem" }} aria-label={`Image ${i + 1}`} />
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs" style={{ border: `1px solid ${borderCol}`, color: mutedCol }}>
              <Heart className="w-3.5 h-3.5" style={{ color: "#f43f5e" }} /> Like
            </span>
            <span aria-hidden="true" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs" style={{ border: `1px solid ${borderCol}`, color: mutedCol }}>
              <Share2 className="w-3.5 h-3.5" /> Share
            </span>
          </div>
        </div>
      </div>

      <div className="px-6 py-4 border-t border-b" style={{ background: cardBg, borderColor: borderCol }}>
        <div className="flex items-center justify-center gap-8 text-xs" style={{ color: mutedCol }}>
          <span className="flex items-center gap-2"><Users className="w-4 h-4" style={{ color: primaryCol }} />{stats.views >= 1000 ? (stats.views / 1000).toFixed(0) + "K" : stats.views} watching</span>
          <span className="flex items-center gap-2"><Clock className="w-4 h-4" /> Selling fast</span>
          <span className="flex items-center gap-2"><Heart className="w-3.5 h-3.5" style={{ color: "#f43f5e" }} />{stats.likes >= 1000 ? (stats.likes / 1000).toFixed(1) + "K" : stats.likes} wishlisted</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-8 py-4 px-6 text-xs" style={{ background: bgCol, color: mutedCol }}>
        <span className="flex items-center gap-1.5"><Truck className="w-3.5 h-3.5" /> Free Shipping</span>
        <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> Secure Checkout</span>
        <span className="flex items-center gap-1.5"><RotateCcw className="w-3.5 h-3.5" /> 30-Day Returns</span>
      </div>

      <div className="px-6 py-12" style={{ background: cardBg }}>
        <h3 className="text-2xl font-bold text-center mb-8" style={{ color: textCol }}>Why Choose Us</h3>
        <div className="grid grid-cols-3 gap-6 max-w-3xl mx-auto">
          {[
            { icon: Zap, title: "Premium Quality", desc: "Crafted with the finest materials" },
            { icon: Star, title: "Top Rated", desc: "Loved by thousands of customers" },
            { icon: Package, title: "Fast Delivery", desc: "Free shipping on all orders" },
          ].map((f) => (
            <div key={f.title} className="text-center p-4 rounded-xl" style={{ border: `1px solid ${borderCol}` }}>
              <f.icon className="w-6 h-6 mx-auto mb-2" style={{ color: primaryCol }} />
              <p className="font-medium text-sm" style={{ color: textCol }}>{f.title}</p>
              <p className="text-xs mt-1" style={{ color: mutedCol }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="px-6 py-12" style={{ background: bgCol }}>
        <h3 className="text-2xl font-bold text-center mb-8" style={{ color: textCol }}>Customer Reviews</h3>
        <div className="grid grid-cols-3 gap-4 max-w-3xl mx-auto">
          {[
            { name: "Alex M.", text: "Absolutely love it! Exceeded my expectations.", rating: 5 },
            { name: "Sarah K.", text: "Best purchase this year. Highly recommend!", rating: 5 },
            { name: "James R.", text: "Great quality and fast shipping.", rating: 4 },
          ].map((r) => (
            <div key={r.name} className="p-4 rounded-xl" style={{ border: `1px solid ${borderCol}`, background: cardBg }}>
              <div className="flex gap-0.5 mb-2">{[...Array(r.rating)].map((_, i) => <Star key={i} className="w-3 h-3 fill-yellow-500 text-yellow-500" />)}</div>
              <p className="text-xs" style={{ color: mutedCol }}>"{r.text}"</p>
              <p className="text-xs font-medium mt-1" style={{ color: textCol }}>{r.name}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="px-6 py-12 text-center" style={{ background: cardBg }}>
        <h3 className="text-xl font-bold mb-2" style={{ color: textCol }}>Stay Updated</h3>
        <p className="text-sm mb-4" style={{ color: mutedCol }}>Get notified about new arrivals and exclusive deals.</p>
        <div className="flex max-w-md mx-auto gap-2">
          <input placeholder="Enter your email" className="flex-1 px-4 py-2 rounded-lg text-sm border" style={{ background: bgCol, borderColor: borderCol, color: textCol }} />
          <span aria-hidden="true" className="px-6 py-2 rounded-lg text-sm font-medium text-foreground" style={{ background: primaryCol }}>Subscribe</span>
        </div>
      </div>

      <footer className="px-6 py-6 text-center text-xs border-t" style={{ background: bgCol, borderColor: borderCol, color: mutedCol }}>
        (c) 2024 {product.title.slice(0, 15)}. All rights reserved.
      </footer>
    </div>
  );
}

export default function AliExpressImportPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AliExpressProduct | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState("midnight");
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [files, setFiles] = useState<BuilderFile[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sandboxId, setSandboxId] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);
  const [deployedUrl, setDeployedUrl] = useState<string | null>(null);
  const previewRef = useRef<HTMLIFrameElement>(null);
  const [step, setStep] = useState<Step>("input");
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [scanIndex, setScanIndex] = useState(0);
  const exportTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isFetchingRef = useRef(false);

  const currentTheme = getThemeById(selectedThemeId);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const productImages = useMemo(() => {
    const ids = [
      "1618005182384-a83a8bd57fbe",
      "1555041469-a600c9c2cf7a",
      "1505740420928-9e9f3b0b3d0b",
      "1523275335684-37898b6baf30",
      "1542291026-7aec7e8b0e5b",
    ];
    return ids.map(id => `https://images.unsplash.com/photo-${id}?w=600&h=600&fit=crop`);
  }, []);

  const productStats = useMemo(() => {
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

  useEffect(() => {
    if (status !== "loading") return;
    setStep("scan");
    const t1 = setTimeout(() => setScanIndex(1), 600);
    const t2 = setTimeout(() => setScanIndex(2), 1200);
    const t3 = setTimeout(() => setScanIndex(3), 1800);
    const t4 = setTimeout(() => setScanIndex(4), 2400);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
  }, [status]);

  useEffect(() => {
    return () => {
      if (sandboxId) destroySandbox(sandboxId);
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    };
  }, [sandboxId]);

  const handleFetch = async () => {
    if (!url.trim() || isFetchingRef.current) return;
    isFetchingRef.current = true;
    setStatus("loading");
    setError(null);
    setResult(null);
    setSource(null);
    setGenerated(false);
    setFiles([]);
    setPreviewUrl(null);
    setDeployedUrl(null);
    setScanIndex(0);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const product = await fetchAliExpressProduct(url.trim(), controller.signal);
      clearTimeout(timeout);
      setResult(product);
      setSource(product.source || null);
      setStatus("success");
      setStep("result");
    } catch (err: any) {
      setError(err.message || "Failed to fetch product");
      setStatus("error");
      setStep("input");
    } finally {
      isFetchingRef.current = false;
    }
  };

  const handleAddToRessel = () => {
    if (!result) return;
    const exists = resselProducts.find((p) => p.name === result.title);
    if (exists) { return; }
    resselProducts.push({
      id: `PRD-${Date.now()}`,
      name: result.title,
      image: result.imageUrl || "📦",
      costPrice: Math.round(result.price * 0.6 * 100) / 100,
      sellPrice: result.price,
      stock: 0,
      platform: "AliExpress",
      category: result.category || "Non catégorisé",
      status: "actif",
      margin: 40,
      addedDate: new Date().toISOString().split("T")[0],
      description: result.description,
      tags: result.tags,
      aliexpressUrl: result.source,
      images: result.imageUrl ? [result.imageUrl] : undefined,
    });
    toast("success", "Produit ajouté au catalogue Ressel !");
    navigate("/ressel/products");
  };

  const handleGenerate = async () => {
    if (!result) return;
    setGenerating(true);
    setError(null);
    setGenerated(false);
    setPreviewUrl(null);
    setDeployedUrl(null);
    setStep("generate");
    try {
      const productContext = `PRODUCT 1:\n- Name: ${result.title}\n- Price: $${result.price}\n- Description: ${result.description}\n- Category: ${result.category || "General"}\n- Image: ${result.imageUrl || "(use gradient placeholder)"}\n- Tags: ${(result.tags || []).join(", ")}`;
      const theme = getThemeById(selectedThemeId);
      const themeContext = buildThemePrompt(theme);
      const aiResult = await generateCode([], productContext, undefined, themeContext);
      const genFiles = aiResult.files || [];
      setFiles(genFiles);
      const sbx = await createSandbox();
      setSandboxId(sbx.id);
      await writeFiles(sbx.id, genFiles);
      const url = await runDevServer(sbx.id);
      setPreviewUrl(url || sbx.url);
      setGenerated(true);
      setStep("preview");
    } catch (err: any) {
      setError(err.message || "Generation failed");
      setStep("result");
    } finally {
      setGenerating(false);
    }
  };

  const handleExportCSV = () => {
    const csv = generateShopifyCSV(files);
    downloadAsFile(csv, "shopify-products.csv");
  };

  const handleExportTheme = () => {
    setExporting(true);
    exportTimerRef.current = setTimeout(() => {
      const themeFiles = generateShopifyLiquidTheme(files);
      const zip = createZipBlob(themeFiles);
      downloadBlob(zip, "shopify-theme.zip");
      setExporting(false);
    }, 500);
  };

  const handleCopyCSV = async () => {
    const csv = generateShopifyCSV(files);
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Failed to copy to clipboard");
    }
  };

  const handleDeploy = async () => {
    if (files.length === 0) return;
    setDeploying(true);
    setError(null);
    try {
      const name = result ? result.title.slice(0, 30).replace(/[^a-zA-Z0-9]/g, "-") : "ali-express-store";
      // Lien affiché seulement après statut Vercel `ready` confirmé.
      const deployment = await deployAndVerify(name, files);
      setDeployedUrl(deployment.url);
      setStep("done");
    } catch (err: any) {
      setError(err.message || "Deploy failed");
    } finally {
      setDeploying(false);
    }
  };

  const handleRefreshPreview = () => {
    if (previewRef.current && previewUrl) {
      previewRef.current.src = previewUrl;
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-purple-500 flex items-center justify-center shadow-lg shadow-purple-500/25">
          <Globe className="w-6 h-6 text-foreground" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">AI Store Generator</h1>
          <p className="text-sm text-foreground/60">Transform any AliExpress product into a premium e-commerce store</p>
        </div>
      </div>

      {/* Step Progress */}
      <div className="flex items-center gap-2 mb-8">
        {[
          { key: "input" as Step, label: "URL" },
          { key: "scan" as Step, label: "Analyse" },
          { key: "result" as Step, label: "Theme" },
          { key: "preview" as Step, label: "Preview" },
          { key: "done" as Step, label: "Live" },
        ].map((s, i) => {
          const order: Step[] = ["input", "scan", "result", "generate", "preview", "done"];
          const currentIdx = order.indexOf(step);
          const stepIdx = order.indexOf(s.key);
          const isActive = stepIdx <= currentIdx || (step === "generate" && stepIdx <= order.indexOf("preview"));
          return (
            <div key={s.key} className="flex items-center gap-2 flex-1">
              <div className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                isActive ? "bg-purple-500/20 text-purple-300 border border-purple-500/30" : "bg-foreground/5 text-foreground/50 border border-foreground/10"
              )}>
                {isActive ? <span className="w-2 h-2 rounded-full bg-purple-400" /> : <span className="w-2 h-2 rounded-full bg-foreground/20" />}
                {s.label}
              </div>
              {i < 4 && <div className={cn("h-px flex-1", stepIdx < currentIdx ? "bg-purple-500/30" : "bg-foreground/10")} />}
            </div>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 mb-6">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm text-red-400 font-medium">Error</p>
            <p className="text-xs text-red-300/80 mt-0.5">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="p-1 rounded hover:bg-red-500/20" aria-label="Dismiss error">
            <X className="w-4 h-4 text-red-300" />
          </button>
        </div>
      )}

      {/* Step: Input URL */}
      {step === "input" && status !== "loading" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-foreground/[0.04] border border-foreground/10">
            <div className="flex items-center gap-2 mb-4">
              <Link className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-semibold text-foreground">Paste your product URL</span>
            </div>
            <div className="flex gap-2">
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleFetch()}
                placeholder="https://www.aliexpress.com/item/..."
                disabled={generating}
                className="flex-1 bg-foreground/5 border border-foreground/10 rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-foreground/25 focus:outline-none focus:border-purple-500/50 transition-all disabled:opacity-50"
              />
              <button
                onClick={handleFetch}
                disabled={!url.trim() || isFetchingRef.current}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-purple-500 hover:from-purple-600 hover:to-purple-600 disabled:opacity-50 text-sm font-medium transition-all flex items-center gap-2"
              >
                <Zap className="w-4 h-4" />
                Generate Store
              </button>
            </div>
          </div>
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-purple-500/10 to-purple-500/10 border border-foreground/10 flex items-center justify-center mx-auto mb-5">
              <Wand2 className="w-10 h-10 text-purple-400/60" />
            </div>
            <h2 className="text-xl font-bold text-foreground/80">Turn any product into a premium brand</h2>
            <p className="text-sm text-foreground/50 mt-2 max-w-md mx-auto">
              Paste an AliExpress product URL above and let AI generate a complete e-commerce store with branding, design, and marketing optimised for conversions.
            </p>
            <div className="flex items-center justify-center gap-6 mt-8 text-xs text-foreground/20">
              <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> AI Branding</span>
              <span className="flex items-center gap-1.5"><Eye className="w-3.5 h-3.5" /> Premium Design</span>
              <span className="flex items-center gap-1.5"><Rocket className="w-3.5 h-3.5" /> One-click Deploy</span>
            </div>
          </div>
        </div>
      )}

      {/* Step: Scanning */}
      {step === "scan" && status === "loading" && (
        <div className="p-8 rounded-2xl bg-foreground/[0.04] border border-foreground/10">
          <div className="max-w-md mx-auto space-y-3">
            {scanSteps.map((label, i) => {
              const isActive = i === scanIndex;
              const isDone = i < scanIndex;
              return (
                <div key={label} className={cn(
                  "flex items-center gap-3 p-3 rounded-xl transition-all",
                  isActive && "bg-purple-500/10 border border-purple-500/20",
                  isDone && "bg-emerald-500/5 border border-emerald-500/10",
                  !isActive && !isDone && "bg-foreground/5 border border-foreground/5"
                )}>
                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", isDone ? "bg-emerald-500/20" : isActive ? "bg-purple-500/20" : "bg-foreground/5")}>
                    {isDone ? <Check className="w-4 h-4 text-emerald-400" /> : isActive ? <Loader2 className="w-4 h-4 text-purple-400 animate-spin" /> : <div className="w-4 h-4 rounded-full border border-foreground/20" />}
                  </div>
                  <span className={cn("text-sm", isDone ? "text-emerald-300/80" : isActive ? "text-foreground font-medium" : "text-foreground/50")}>{label}</span>
                  {isActive && (
                    <div className="flex-1 h-1 rounded-full bg-foreground/5 overflow-hidden">
                      <div className="w-full h-full bg-gradient-to-r from-transparent via-purple-400 to-transparent animate-[shimmer_1s_ease-in-out_infinite]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step: Result (product + theme) - hidden during generation */}
      {status === "success" && result && step === "result" && !generating && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-foreground/[0.04] border border-foreground/10">
            <div className="flex items-start gap-5">
              <div className="w-28 flex flex-col items-center gap-2 shrink-0">
                <div className="relative w-28 h-28 rounded-xl overflow-hidden bg-foreground/5 border border-foreground/10">
                  <img src={productImages[currentImageIndex]} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => setCurrentImageIndex(i => Math.max(0, i - 1))} className="absolute left-1 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/40 text-foreground/80 hover:bg-black/60 transition" style={{ display: currentImageIndex === 0 ? "none" : "" }} aria-label="Prev">
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <button onClick={() => setCurrentImageIndex(i => Math.min(productImages.length - 1, i + 1))} className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/40 text-foreground/80 hover:bg-black/60 transition" style={{ display: currentImageIndex === productImages.length - 1 ? "none" : "" }} aria-label="Next">
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {productImages.map((_, i) => (
                    <button key={i} onClick={() => setCurrentImageIndex(i)} className="rounded-full transition-all duration-300" style={{ width: i === currentImageIndex ? "0.625rem" : "0.375rem", height: "0.375rem", background: i === currentImageIndex ? "#38bdf8" : "#c084fc30" }} aria-label={`Image ${i + 1}`} />
                  ))}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-bold text-foreground">{result.title}</h2>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border" style={{ background: "#fbbf2420", color: "#fbbf24", border: "1px solid #fbbf2440" }}>Bestseller</span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border" style={{ background: "#f43f5e20", color: "#f43f5e", border: "1px solid #f43f5e40" }}>Trending</span>
                      <span className="text-xs text-foreground/60 flex items-center gap-1"><Tag className="w-3 h-3" /> {result.category || "General"}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-2xl font-bold text-emerald-400">${result.price}</p>
                    {result.originalPrice && result.originalPrice > result.price && (
                      <p className="text-sm text-foreground/50 line-through">${result.originalPrice}</p>
                    )}
                    {result.originalPrice && (
                      <p className="text-[10px] font-medium mt-0.5 px-1.5 py-0.5 rounded" style={{ background: "#10b98120", color: "#10b981" }}>
                        -{Math.round((1 - result.price / result.originalPrice) * 100)}%
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-4 mt-3 pt-3 border-t" style={{ borderColor: "#c084fc10" }}>
                  <span className="flex items-center gap-1.5 text-xs text-foreground/50"><Heart className="w-3.5 h-3.5" style={{ color: "#f43f5e" }} />{productStats.likes >= 1000 ? (productStats.likes / 1000).toFixed(1) + "K" : productStats.likes}</span>
                  <span className="flex items-center gap-1.5 text-xs text-foreground/50"><BarChart3 className="w-3.5 h-3.5" style={{ color: "#38bdf8" }} />{productStats.sales >= 1000 ? (productStats.sales / 1000).toFixed(1) + "K" : productStats.sales} sold</span>
                  <span className="flex items-center gap-1.5 text-xs text-foreground/50"><Users className="w-3.5 h-3.5" />{productStats.views >= 1000 ? (productStats.views / 1000).toFixed(0) + "K" : productStats.views}</span>
                  <span className="flex items-center gap-1.5 text-xs text-foreground/50"><Award className="w-3.5 h-3.5" style={{ color: "#fbbf24" }} />{productStats.rating}</span>
                  <span className="flex items-center gap-1.5 text-xs text-emerald-400/70"><TrendingUp className="w-3.5 h-3.5" />{productStats.trend}</span>
                </div>
                {source && (
                  <div className="flex items-center gap-1.5 mt-2 text-[10px] text-emerald-400/60">
                    <Database className="w-3 h-3" /> Data from: {source}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-foreground/[0.03] border border-foreground/10">
            <div className="flex items-center gap-4 text-xs text-foreground/60">
              <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" style={{ color: "#38bdf8" }} />{productStats.views >= 1000 ? (productStats.views / 1000).toFixed(0) + "K" : productStats.views} watching</span>
              <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Selling fast</span>
              <span className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5" style={{ color: "#f43f5e" }} />{productStats.likes >= 1000 ? (productStats.likes / 1000).toFixed(1) + "K" : productStats.likes} wishlisted</span>
            </div>
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-foreground/60">
                <Heart className="w-3.5 h-3.5" style={{ color: "#f43f5e" }} />
                Like
              </span>
              <span aria-hidden="true" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-foreground/60">
                <Share2 className="w-3.5 h-3.5" />
                Share
              </span>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-foreground/[0.04] border border-foreground/10 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-semibold text-foreground">Choose a Theme</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {BUILDER_THEMES.map((t) => {
                const colors = [t.primaryColor, t.secondaryColor, t.accentColor, t.backgroundColor];
                return (
                  <button key={t.id} onClick={() => setSelectedThemeId(t.id)} className={cn(
                    "rounded-xl p-3 text-left transition-all border",
                    selectedThemeId === t.id ? "border-purple-500/50 bg-purple-500/10" : "border-foreground/10 hover:bg-foreground/5"
                  )}>
                    <div className="flex gap-1 mb-2">
                      {colors.map((c, i) => (
                        <div key={i} className="w-4 h-4 rounded-full border border-foreground/10" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                    <p className="text-xs font-medium text-foreground/80 truncate">{t.name}</p>
                    <p className="text-[10px] text-foreground/60 truncate mt-0.5">{t.fontFamily.split(",")[0]}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleAddToRessel}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl border border-purple-500/30 hover:bg-purple-500/10 text-sm font-medium text-purple-400 transition-all"
            >
              <Package className="w-5 h-5" />
              Ajouter au catalogue Ressel
            </button>
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-purple-500 via-purple-500 to-pink-500 hover:opacity-90 disabled:opacity-50 text-sm font-medium text-foreground transition-all"
            >
              {generating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
              {generating ? "Generating your premium store..." : "Generate Premium Store"}
            </button>
          </div>
        </div>
      )}

      {/* Step: Generating */}
      {step === "generate" && generating && (
        <div className="p-8 rounded-2xl bg-foreground/[0.04] border border-foreground/10">
          <GenerationAnimation
            title="Building your premium store..."
            stages={[
              { key: "branding", label: "Creating brand identity...", icon: "🎨" },
              { key: "code", label: "Generating components...", icon: "⚛️" },
              { key: "styling", label: "Applying theme styles...", icon: "✨" },
              { key: "build", label: "Building preview...", icon: "🔧" },
            ]}
          />
        </div>
      )}

      {/* Step: Preview */}
      {step === "preview" && generated && (
        <div className="space-y-6">
          <div className="rounded-2xl overflow-hidden border border-foreground/10 bg-foreground/[0.04]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-foreground/10">
              <div className="flex items-center gap-3">
                <Eye className="w-4 h-4 text-purple-400" />
                <span className="text-sm font-medium text-foreground/60">Preview</span>
                {isE2BConfigured() && previewUrl && (
                  <span className="flex items-center gap-1 text-xs text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isE2BConfigured() && (
                  <>
                    <div className="flex bg-foreground/5 rounded-lg p-0.5 border border-foreground/10">
                      <button onClick={() => setPreviewMode("desktop")} className={cn("p-1.5 rounded-md transition", previewMode === "desktop" ? "bg-purple-500/20 text-purple-300" : "text-foreground/50 hover:text-foreground/60")} aria-label="Desktop preview">
                        <Monitor className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setPreviewMode("mobile")} className={cn("p-1.5 rounded-md transition", previewMode === "mobile" ? "bg-purple-500/20 text-purple-300" : "text-foreground/50 hover:text-foreground/60")} aria-label="Mobile preview">
                        <Smartphone className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button onClick={handleRefreshPreview} className="p-1.5 rounded-lg hover:bg-foreground/5 text-foreground/50 hover:text-foreground" title="Refresh" aria-label="Refresh preview">
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className={cn("bg-black/40", previewMode === "mobile" ? "flex justify-center py-4" : "")}>
              {isE2BConfigured() ? (
                <div className={cn(previewMode === "mobile" ? "w-[375px] h-[667px] rounded-3xl border-4 border-foreground/10 overflow-hidden" : "w-full aspect-video")}>
                  {previewUrl ? (
                    <iframe ref={previewRef} src={previewUrl} className="w-full h-full border-0" title="Store Preview" sandbox="allow-scripts allow-same-origin" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-foreground/50 text-sm">Preview not available</div>
                  )}
                </div>
              ) : (
                <div className={cn(previewMode === "mobile" ? "w-[375px] mx-auto" : "w-full")}>
                  <InlinePreview product={result} theme={currentTheme} />
                </div>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-foreground/[0.04] border border-foreground/10 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <ShoppingCart className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-semibold text-foreground">Export to Shopify</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={handleExportCSV} className="flex items-center gap-2.5 p-3 rounded-xl bg-foreground/5 border border-foreground/10 hover:bg-purple-500/10 hover:border-purple-500/30 transition-all group">
                  <FileText className="w-5 h-5 text-purple-400" />
                  <div className="text-left">
                    <p className="text-xs font-medium text-foreground/80">Products CSV</p>
                    <p className="text-[10px] text-foreground/60">Import to Shopify</p>
                  </div>
                  <Download className="w-4 h-4 text-foreground/50 group-hover:text-purple-400 transition ml-auto" />
                </button>
                <button onClick={handleExportTheme} disabled={exporting} className="flex items-center gap-2.5 p-3 rounded-xl bg-foreground/5 border border-foreground/10 hover:bg-emerald-500/10 hover:border-emerald-500/30 transition-all group disabled:opacity-50">
                  {exporting ? <Loader2 className="w-5 h-5 animate-spin text-emerald-400" /> : <ShoppingCart className="w-5 h-5 text-emerald-400" />}
                  <div className="text-left">
                    <p className="text-xs font-medium text-foreground/80">Theme Files</p>
                    <p className="text-[10px] text-foreground/60">Liquid ZIP</p>
                  </div>
                  <Download className="w-4 h-4 text-foreground/50 group-hover:text-emerald-400 transition ml-auto" />
                </button>
              </div>
              <button onClick={handleCopyCSV} className="w-full flex items-center justify-between p-3 rounded-xl bg-foreground/5 border border-foreground/10 hover:bg-foreground/10 transition-all group" aria-label="Copy CSV to clipboard">
                <div className="flex items-center gap-2.5">
                  {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5 text-foreground/50 group-hover:text-foreground/70" />}
                  <span className="text-xs font-medium text-foreground/80">{copied ? "Copied!" : "Copy CSV to clipboard"}</span>
                </div>
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-foreground/[0.04] border border-foreground/10 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <Rocket className="w-4 h-4 text-purple-400" />
                <span className="text-sm font-semibold text-foreground">Deploy to Vercel</span>
              </div>
              <p className="text-xs text-foreground/50">Le lien public apparaît après confirmation du statut Vercel « ready ».</p>
              <button onClick={handleDeploy} disabled={deploying} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-purple-500 hover:from-purple-600 hover:to-purple-600 disabled:opacity-50 text-sm font-medium transition-all">
                {deploying ? <Loader2 className="w-5 h-5 animate-spin" /> : <Rocket className="w-5 h-5" />}
                {deploying ? "Deploying..." : "Deploy to Vercel"}
              </button>
              {deployedUrl && (
                <a href={deployedUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-400 hover:text-emerald-300 transition">
                  <ExternalLink className="w-4 h-4" />
                  Lien vérifié : {deployedUrl}
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step: Done */}
      {step === "done" && deployedUrl && (
        <div className="text-center py-12">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-xl font-bold text-foreground">Your store is live!</h2>
          <p className="text-sm text-foreground/60 mt-1">Vercel a confirmé que le déploiement est en ligne.</p>
          <a href={deployedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 mt-4 px-6 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-400 hover:text-emerald-300 transition">
            <ExternalLink className="w-4 h-4" />
            Visit your store
          </a>
        </div>
      )}
    </div>
  );
}

