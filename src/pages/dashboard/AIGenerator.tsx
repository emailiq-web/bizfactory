import { useState, useEffect, useRef } from "react";
import { m, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Sparkles, Check, Loader2, ArrowRight, Palette, Package, Tag, Target, DollarSign, Coins, Zap, Rocket, ExternalLink, AlertTriangle } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { cn } from "../../lib/utils";
import { useCurrentUser } from "../../lib/queries";
import { generateStore } from "../../lib/openai";
import { formatPrice } from "../../lib/utils";
import { saveStoreCatalog, CatalogError, type CatalogProductInput, type CatalogStoreInput, type SavedCatalog } from "../../lib/storeCatalog";
import { publishAndVerifyStore, PublicationError } from "../../lib/storePublication";
import { useTranslation } from "../../lib/i18n";
import { GenerationAnimation } from "../../components/ui/generation-animation";

const CREDIT_COST = 5;

type GeneratedCatalog = {
  store: CatalogStoreInput;
  products: CatalogProductInput[];
  creditsUsed: number;
  saved?: SavedCatalog;
};

const niches = [
  "Fashion", "Tech Gadgets", "Health & Beauty", "Home Decor",
  "Sports", "Food & Drink", "Pets", "Books", "Jewelry", "Kids & Baby",
];

const brandStyles = [
  { emoji: "âϬ", label: "Modern & Minimal" },
  { emoji: "⚡", label: "Bold & Energetic" },
  { emoji: "💎", label: "Luxury & Premium" },
  { emoji: "🎨", label: "Fun & Playful" },
  { emoji: "🌿", label: "Natural & Organic" },
  { emoji: "🚀", label: "Tech & Futuristic" },
];

export default function AIGenerator() {
  const [step, setStep] = useState(1);
  const [, setLoading] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<GeneratedCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [form, setForm] = useState({ niche: "", description: "", style: "" });
  const [tokensUsed] = useState(Math.floor(Math.random() * 500) + 1200);
  // Décompte local : on ne mute jamais l'utilisateur renvoyé par useCurrentUser().
  const [creditsSpent, setCreditsSpent] = useState(0);
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: user } = useCurrentUser();
  const creditsUsed = (user?.subscription?.ai_credits_used ?? 0) + creditsSpent;
  const creditsLimit = user?.subscription?.ai_credits_limit ?? 0;
  const creditsRemaining = creditsLimit - creditsUsed;
  const hasCredits = creditsRemaining >= CREDIT_COST;

  const loadingSteps = [
    t("ai_gen.load_0"),
    t("ai_gen.load_1"),
    t("ai_gen.load_2"),
    t("ai_gen.load_3"),
  ];

  const update = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const resetGenerator = () => {
    setStep(1);
    setDone(false);
    setResult(null);
    setError(null);
    setForm({ niche: "", description: "", style: "" });
    setPublishing(false);
    setPublishedUrl(null);
    setPublishError(null);
  };

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleGenerate = async () => {
    if (!hasCredits) return;

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    setLoading(true);
    setStep(3);
    setError(null);

    const interval = setInterval(() => {
      setLoadingMsgIdx((i) => Math.min(i + 1, loadingSteps.length - 1));
    }, 800);

    try {
      const prompt = `Generate a ${form.niche} store with ${form.style} style. Description: ${form.description}`;
      const data = await generateStore(prompt, signal);

      // Le brouillon reste local : rien n'est écrit en base tant que le
      // vendeur n'a pas validé ses prix et ses stocks.
      const store: CatalogStoreInput = {
        name: data.storeName,
        tagline: data.tagline,
        description: data.description,
        niche: form.niche,
        logo_concept: data.logoConcept,
        primary_color: data.primaryColor,
        secondary_color: data.secondaryColor,
        font_style: data.fontStyle,
        pricing_strategy: data.pricingStrategy,
        target_audience: data.targetAudience,
      };
      const products: CatalogProductInput[] = (data.products || []).map((p) => ({
        name: p.name,
        description: p.description,
        price: p.price,
        category: p.category || "General",
        tags: p.tags || [],
        stock: 0,
      }));

      // Mise à jour immuable du crédit restant via l'état local du composant.
      setCreditsSpent((spent) => spent + CREDIT_COST);

      setResult({ store, products, creditsUsed: CREDIT_COST });
      setStep(4);
    } catch {
      setError("La génération a échoué. Votre description est conservée : réessayez.");
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  };

  const updateDraftProduct = (index: number, field: "price" | "stock", raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) return;
    setResult((current) => {
      if (!current) return current;
      const products = current.products.map((p, i) =>
        i === index ? { ...p, [field]: field === "stock" ? Math.floor(value) : value } : p,
      );
      return { ...current, products };
    });
  };

  const handleLaunch = async () => {
    if (!result || saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveStoreCatalog(result.store, result.products);
      setResult({ ...result, saved });
      setStep(5);
      setDone(true);
    } catch (e) {
      setError(e instanceof CatalogError ? e.message : "Enregistrement impossible, réessayez");
    } finally {
      setSaving(false);
    }
  };

  // La publication n'est annoncée qu'après une lecture publique confirmée.
  const handlePublish = async () => {
    if (!result?.saved || publishing) return;
    setPublishing(true);
    setPublishError(null);
    try {
      setPublishedUrl(await publishAndVerifyStore(result.saved.store.id));
    } catch (e) {
      setPublishError(e instanceof PublicationError ? e.message : "Publication impossible, réessayez");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="font-grotesk text-2xl font-bold">{t("ai_gen.title")}</h1>
            <p className="text-foreground/50 text-sm">{t("ai_gen.subtitle")}</p>
          </div>
        </div>

        {/* Credit display */}
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl glass border-purple-500/20">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="text-sm font-medium">
            <span className={cn(creditsRemaining < CREDIT_COST * 2 && "text-red-400")}>{creditsRemaining}</span>
            <span className="text-foreground/60"> / {creditsLimit}</span>
          </span>
          <span className="text-[10px] text-foreground/50 ml-1">credits</span>
        </div>
      </div>

      {/* Progress steps */}
      <div className="flex items-center justify-between mb-10 px-2">
        {[t("ai_gen.step_idea"), t("ai_gen.step_generating"), t("ai_gen.step_review"), t("ai_gen.step_launched")].map((label, i) => {
          const idx = i + 1;
          const isActive = step === idx;
          const isDone = step > idx || (idx === 4 && done);
          const isLast = idx === 4;
          return (
            <div key={label} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold transition-all duration-300",
                    isDone && "bg-green-500/20 border border-green-500/30 text-green-400",
                    isActive && !isDone && "gradient-primary text-foreground shadow-glow",
                    !isActive && !isDone && "bg-foreground/5 border border-foreground/10 text-foreground/50"
                  )}
                >
                  {isDone ? <Check className="w-5 h-5" /> : idx}
                </div>
                <span className={cn("text-xs mt-2", isActive ? "text-foreground" : "text-foreground/50")}>{label}</span>
              </div>
              {!isLast && (
                <div className={cn("flex-1 h-px mx-4 mt-[-24px]", isDone ? "bg-green-500/30" : "bg-foreground/10")} />
              )}
            </div>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-300">
          {error}
        </div>
      )}

      <AnimatePresence mode="wait">
        {/* Step 1 - Idea */}
        {step === 1 && (
          <m.div key="s1" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-grotesk text-lg font-semibold">{t("ai_gen.describe_idea")}</h2>
                <Badge variant="outline" className="text-[10px] gap-1">
                  <Zap className="w-3 h-3 text-amber-400" />
                  {CREDIT_COST} credits
                </Badge>
              </div>

              {/* Credit warning */}
              {!hasCredits && (
                <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-red-400 mb-1">Insufficient credits</p>
                      <p className="text-xs text-red-300/70 mb-3">You need {CREDIT_COST} credits to generate a store. You have {creditsRemaining} credits remaining.</p>
                      <Button size="sm" variant="outline" onClick={() => navigate("/pricing")} className="gap-1.5 text-xs">
                        <Zap className="w-3 h-3" /> Buy more credits
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <label className="text-sm text-foreground/60 mb-3 block">{t("ai_gen.choose_niche")}</label>
              <div className="flex flex-wrap gap-2 mb-6">
                {niches.map((n) => (
                  <button
                    key={n}
                    onClick={() => update("niche", n)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-sm transition-all",
                      form.niche === n
                        ? "bg-purple-500/20 border border-purple-500/30 text-purple-300"
                        : "glass text-foreground/50 hover:text-foreground hover:bg-foreground/5"
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <div className="mb-6">
                <label className="text-sm text-foreground/60 block mb-2">{t("ai_gen.describe_your_idea")}</label>
                <textarea
                  value={form.description}
                  onChange={(e) => update("description", e.target.value)}
                  placeholder={t("ai_gen.idea_placeholder")}
                  rows={4}
                  className="w-full rounded-xl border border-foreground/10 bg-foreground/[0.03] px-4 py-3 text-sm text-foreground placeholder:text-foreground/20 focus:outline-none focus:border-purple-500/50 transition-colors resize-none"
                />
              </div>

              <label className="text-sm text-foreground/60 block mb-3">{t("ai_gen.choose_style")}</label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
                {brandStyles.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => update("style", s.label)}
                    className={cn(
                      "flex items-center gap-2 p-3 rounded-xl text-sm transition-all",
                      form.style === s.label
                        ? "bg-purple-500/20 border border-purple-500/30 text-purple-300"
                        : "glass text-foreground/50 hover:text-foreground hover:bg-foreground/5"
                    )}
                  >
                    <span>{s.emoji}</span>
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>

              <button
                onClick={handleGenerate}
                disabled={!form.niche || !form.style || !hasCredits}
                className="w-full py-3 rounded-xl gradient-primary text-foreground font-medium hover:opacity-90 transition-opacity glow-primary disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                {t("ai_gen.generate")}
                <span className="text-foreground/50 text-xs ml-1">({CREDIT_COST} credits)</span>
              </button>
            </GlassCard>
          </m.div>
        )}

        {/* Step 3 - Loading */}
        {step === 3 && (
          <m.div key="s3" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <GlassCard className="p-8 text-center">
              <GenerationAnimation
                title={t("ai_gen.generating_title")}
                stages={loadingSteps.map((s) => ({ key: s, label: s, icon: "⚡" }))}
                currentStage={loadingMsgIdx}
              />
              <div className="flex items-center justify-center gap-4 text-xs text-foreground/60 mt-4">
                <span className="flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" /> -{CREDIT_COST} credits
                </span>
                <span className="flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> ~{tokensUsed} tokens
                </span>
              </div>
            </GlassCard>
          </m.div>
        )}

        {/* Step 4 - Result */}
        {step === 4 && result && (
          <m.div key="s4" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <GlassCard className="p-6 mb-6">
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl" style={{ background: `linear-gradient(135deg, ${result.store.primary_color}, ${result.store.secondary_color})` }}>
                    🏪
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-grotesk text-xl font-bold">{result.store.name}</h2>
                      <Badge variant="default">{t("ai_gen.ai_badge")}</Badge>
                    </div>
                    <p className="text-foreground/60 text-sm">{result.store.tagline}</p>
                  </div>
                </div>

                {/* Credits consumed badge */}
                <Badge variant="outline" className="gap-1.5 text-[10px]">
                  <Zap className="w-3 h-3 text-amber-400" /> -{result.creditsUsed} credits
                </Badge>
              </div>

              <p className="text-sm text-foreground/70 mb-5">{result.store.description}</p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                {[
                  { icon: Palette, label: t("ai_gen.primary_color"), value: result.store.primary_color },
                  { icon: Target, label: t("ai_gen.target"), value: result.store.target_audience },
                  { icon: DollarSign, label: t("ai_gen.pricing"), value: result.store.pricing_strategy },
                  { icon: Tag, label: t("ai_gen.marketing_angle"), value: result.store.niche },
                ].map((item) => (
                  <div key={item.label} className="glass rounded-xl p-3 text-center">
                    <item.icon className="w-4 h-4 mx-auto mb-1 text-purple-400" />
                    <p className="text-[10px] text-foreground/60">{item.label}</p>
                    <p className="text-xs font-medium mt-0.5">{item.value}</p>
                  </div>
                ))}
              </div>

              <h3 className="font-grotesk font-semibold mb-3">{t("ai_gen.generated_products")} ({result.products.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                {result.products.slice(0, 6).map((p, i) => (
                  <div key={i} className="glass rounded-xl p-4 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                      <Package className="w-5 h-5 text-purple-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{p.name}</p>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-foreground/5 text-foreground/60">{p.category}</span>
                      </div>
                      <p className="text-xs text-foreground/50 mt-0.5">{p.description}</p>
                      <div className="flex flex-wrap items-center gap-3 mt-2">
                        <span className="text-sm font-semibold text-gradient">{formatPrice(p.price)}</span>
                        <label className="text-[10px] text-foreground/60">
                          Prix (€)
                          <input
                            aria-label={`Prix de ${p.name}`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={p.price}
                            onChange={(e) => updateDraftProduct(i, "price", e.target.value)}
                            className="ml-1 w-20 rounded-md border border-foreground/10 bg-foreground/[0.03] px-2 py-1 text-xs text-foreground"
                          />
                        </label>
                        <label className="text-[10px] text-foreground/60">
                          Stock
                          <input
                            aria-label={`Stock de ${p.name}`}
                            type="number"
                            min="0"
                            step="1"
                            value={p.stock ?? 0}
                            onChange={(e) => updateDraftProduct(i, "stock", e.target.value)}
                            className="ml-1 w-20 rounded-md border border-foreground/10 bg-foreground/[0.03] px-2 py-1 text-xs text-foreground"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Metrics */}
              <div className="flex flex-wrap gap-3 mb-6 p-4 rounded-xl bg-foreground/[0.03] border border-foreground/10">
                <div className="flex items-center gap-2 text-xs text-foreground/50">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span><strong className="text-foreground">{result.creditsUsed}</strong> credits used</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-foreground/50">
                  <Loader2 className="w-3.5 h-3.5 text-purple-400" />
                  <span><strong className="text-foreground">~{tokensUsed}</strong> tokens consumed</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-foreground/50">
                  <Package className="w-3.5 h-3.5 text-emerald-400" />
                  <span><strong className="text-foreground">{result.products.length}</strong> products generated</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={resetGenerator}
                  className="flex-1 py-2.5 rounded-xl glass text-foreground/70 hover:text-foreground transition-colors text-sm"
                >
                  {t("ai_gen.gen_another")}
                </button>
                <button
                  onClick={handleLaunch}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl gradient-primary text-foreground font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? "Enregistrement..." : "Enregistrer le catalogue"} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </GlassCard>
          </m.div>
        )}

        {/* Step 5 - Success */}
        {step === 5 && (
          <m.div key="s5" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <GlassCard className="p-12 text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center">
                <Check className="w-10 h-10 text-green-400" />
              </div>
              <h2 className="font-grotesk text-2xl font-bold mb-2">{publishedUrl ? "🎉 Boutique en ligne" : "Catalogue enregistré"}</h2>
              <p className="text-foreground/50 mb-6">
                {publishedUrl
                  ? `Votre boutique et ses ${result?.products.length ?? 0} produits sont visibles publiquement.`
                  : `Votre boutique et ses ${result?.products.length ?? 0} produits sont enregistrés comme brouillon. Publiez-la pour obtenir un lien public vérifié.`}
              </p>

              {/* Credits remaining */}
              <div className="flex items-center justify-center gap-4 mb-8 text-sm text-foreground/50">
                <span className="flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-amber-400" />
                  Credits remaining: <strong className={cn(creditsRemaining - CREDIT_COST < CREDIT_COST ? "text-red-400" : "text-green-400")}>{creditsRemaining - CREDIT_COST}</strong>
                </span>
              </div>

              {result?.saved && !publishedUrl && (
                <Button onClick={handlePublish} disabled={publishing} className="gap-2 mb-4">
                  {publishing ? <><Loader2 className="w-4 h-4 animate-spin" /> Publication...</> : <><Rocket className="w-4 h-4" /> Publier la boutique</>}
                </Button>
              )}
              {publishError && <p className="text-[11px] text-red-400 mb-4">{publishError}</p>}
              {publishedUrl && (
                <Button
                  variant="outline"
                  onClick={() => window.open(publishedUrl, "_blank", "noopener,noreferrer")}
                  className="gap-2 mb-6"
                >
                  <ExternalLink className="w-4 h-4" /> Ouvrir la boutique publique vérifiée
                </Button>
              )}

              <div className="flex justify-center gap-4">
                <button
                  onClick={resetGenerator}
                  className="px-6 py-2.5 rounded-xl glass text-foreground/70 hover:text-foreground transition-colors text-sm"
                >
                  {t("ai_gen.create_another")}
                </button>
                <button
                  onClick={() => navigate("/my-store")}
                  className="px-6 py-2.5 rounded-xl gradient-primary text-foreground font-medium text-sm hover:opacity-90 transition-opacity"
                >
                  {t("ai_gen.manage_store")}
                </button>
              </div>
            </GlassCard>
          </m.div>
        )}
      </AnimatePresence>

      {/* Low credit warning bar */}
      {hasCredits && creditsRemaining < CREDIT_COST * 3 && step === 1 && (
        <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            Only <strong>{creditsRemaining}</strong> credits remaining ({Math.floor(creditsRemaining / CREDIT_COST)} more generations)
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate("/pricing")} className="text-xs gap-1">
            <Zap className="w-3 h-3" /> Get more
          </Button>
        </div>
      )}

      {/* Empty credits CTA */}
      {!hasCredits && step === 1 && (
        <div className="mt-4 p-4 rounded-xl bg-gradient-to-r from-purple-500/10 to-purple-500/10 border border-purple-500/20 text-center">
          <h3 className="font-grotesk font-semibold mb-1">Need more credits?</h3>
          <p className="text-sm text-foreground/50 mb-3">Upgrade your plan or buy a credit pack to continue generating stores.</p>
          <Button onClick={() => navigate("/pricing")} className="gap-2">
            <Zap className="w-4 h-4" /> View plans
          </Button>
        </div>
      )}
    </div>
  );
}

