import { useState, useRef, useEffect } from "react";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Send, Sparkles, Store, Check, Loader2, Palette, Tag, ShoppingBag, Eye, Smartphone, Monitor, RefreshCw, Rocket, ExternalLink } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { useToast } from "../../components/Toast";
import { cn, formatPrice } from "../../lib/utils";
import { saveStoreCatalog, CatalogError, type CatalogProductInput, type CatalogStoreInput, type SavedCatalogStore } from "../../lib/storeCatalog";
import { publishAndVerifyStore, PublicationError } from "../../lib/storePublication";
import { TypingDots, GenerationAnimation } from "../../components/ui/generation-animation";

type Message = {
  id: string;
  role: "ai" | "user";
  text: string;
};

type Step = "welcome" | "niche" | "brand" | "colors" | "products" | "preview" | "deploying" | "done";

const STORE_TEMPLATES = [
  { niche: "Fashion", emoji: "👕", desc: "Streetwear, luxe, vêtements" },
  { niche: "Tech", emoji: "⚡", desc: "Gadgets, accessoires électroniques" },
  { niche: "Wellness", emoji: "💚", desc: "Bien-être, beauté, santé" },
  { niche: "Home", emoji: "🏠", desc: "Décoration, maison, lifestyle" },
  { niche: "Food", emoji: "🍽️", desc: "Alimentation, épicerie fine" },
  { niche: "Sports", emoji: "🏋️", desc: "Sport, fitness, outdoor" },
];

const COLOR_SCHEMES = [
  { name: "Indigo & Violet", primary: "#6366f1", secondary: "#8b5cf6" },
  { name: "Teal & Cyan", primary: "#0d9488", secondary: "#06b6d4" },
  { name: "Rose & Pink", primary: "#e11d48", secondary: "#ec4899" },
  { name: "Amber & Orange", primary: "#d97706", secondary: "#f97316" },
  { name: "Emerald & Green", primary: "#059669", secondary: "#10b981" },
];

function generateMockProducts(niche: string, count: number): CatalogProductInput[] {
  const names: Record<string, string[]> = {
    Fashion: ["Urban Hoodie", "Slim Cargo", "Varsity Jacket", "Denim Jeans", "Graphic Tee", "Windbreaker", "Bucket Hat", "Chain Necklace"],
    Tech: ["Bluetooth Speaker", "USB-C Hub", "Wireless Mouse", "LED Strip", "Power Bank", "Smart Plug", "Cable Organizer", "Phone Stand"],
    Wellness: ["Huile Essentielle", "Baume Lèvres", "Sérum Vitamine C", "Bougies Spa", "Rouleau Massage", "Infuseur Thé", "Carafe Filtrante", "Huile Massage"],
    Home: ["Vase Céramique", "Cadre Photo", "Coussin Déco", "Bougie Parfumée", "Set de Table", "Plante Artificielle", "Lampe Design", "Miroir Mural"],
    Food: ["Huile d'Olive", "Épices Bio", "Miel de Montagne", "Thé Vert", "Chocolat Noir", "Confiture Artisanale", "Pâtes Bio", "Vinaigre Balsamique"],
    Sports: ["Bouteille Sport", "Tapis Yoga", "Bandes Élastiques", "Sac de Sport", " Gourde Isotherme", "Corde à Sauter", "Stop Sweat", "Brassard Téléphone"],
  };
  const items = names[niche] || names.Fashion;
  // Aucun identifiant de boutique / produit : la RPC les génère côté base.
  return Array.from({ length: Math.min(count, items.length) }, (_, i) => ({
    name: items[i],
    description: `Produit ${niche} de qualité premium — ${items[i].toLowerCase()}`,
    price: Math.floor(Math.random() * 80) + 15,
    compare_at_price: Math.random() > 0.6 ? Math.floor(Math.random() * 40) + 50 : undefined,
    category: niche,
    image_url: "",
    stock: Math.floor(Math.random() * 100) + 10,
    sku: `${niche.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(3, "0")}`,
    ai_generated: true,
    is_physical: true,
    weight: Math.random() * 0.5 + 0.1,
    tags: [niche.toLowerCase(), items[i].toLowerCase().replace(/\s+/g, "-")],
  }));
}

function buildDraftStore(
  niche: string,
  brandName: string,
  tagline: string,
  description: string,
  colors: { primary: string; secondary: string },
): CatalogStoreInput {
  return {
    name: brandName,
    tagline,
    niche,
    description,
    logo_concept: `${brandName} logo with ${colors.primary} and ${colors.secondary} colors`,
    primary_color: colors.primary,
    secondary_color: colors.secondary,
    font_style: "Space Grotesk",
    pricing_strategy: "Competitive",
    target_audience: `${niche} enthusiasts`,
  };
}

let idCounter = 0;
function genId() { return `msg_${++idCounter}`; }

export default function AIBuilder() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState<Step>("welcome");
  const [messages, setMessages] = useState<Message[]>([
    { id: genId(), role: "ai", text: "👋 Bienvenue sur l'AI Site Builder ! Je vais vous guider pas à pas pour créer votre boutique en ligne.\n\nQuel type de boutique souhaitez-vous créer ?" },
  ]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);

  const [niche, setNiche] = useState("");
  const [brandName, setBrandName] = useState("");
  const [colorScheme, setColorScheme] = useState(COLOR_SCHEMES[0]);
  const [generatedProducts, setGeneratedProducts] = useState<CatalogProductInput[]>([]);

  const [generatedStore, setGeneratedStore] = useState<CatalogStoreInput | null>(null);
  const [savedStore, setSavedStore] = useState<SavedCatalogStore | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [, setProductsCount] = useState(4);
  const [, setTagline] = useState("");
  const [, setDesc] = useState("");

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const addMessage = (role: "ai" | "user", text: string) => {
    setMessages((prev) => [...prev, { id: genId(), role, text }]);
  };

  const simulateAIResponse = (text: string, delay = 800) => {
    setThinking(true);
    setTimeout(() => {
      addMessage("ai", text);
      setThinking(false);
    }, delay);
  };

  const handleSend = async () => {
    if (!input.trim() || thinking) return;
    const userMsg = input.trim();
    setInput("");
    addMessage("user", userMsg);

    if (step === "welcome") {
      const match = STORE_TEMPLATES.find((t) => t.niche.toLowerCase() === userMsg.toLowerCase() || userMsg.toLowerCase().includes(t.niche.toLowerCase()));
      if (match) {
        setNiche(match.niche);
        setStep("brand");
        simulateAIResponse(`Super ! ${match.emoji} **${match.niche}** est un excellent choix.\n\nQuel nom souhaitez-vous donner à votre boutique ?`);
      } else {
        simulateAIResponse(`Je n'ai pas reconnu ce type. Choisissez parmi : ${STORE_TEMPLATES.map((t) => t.niche).join(", ")}`);
      }
    } else if (step === "brand") {
      setBrandName(userMsg);
      setStep("colors");
      simulateAIResponse(`**${userMsg}** — j'adore ! 🎯\n\nChoisissez maintenant une palette de couleurs pour votre boutique :`);
    } else if (step === "colors") {
      const idx = parseInt(userMsg) - 1;
      if (idx >= 0 && idx < COLOR_SCHEMES.length) {
        setColorScheme(COLOR_SCHEMES[idx]);
        setStep("products");
        simulateAIResponse(`Super palette ! 🎨\n\nCombien de produits voulez-vous générer ? (4, 8, 12 ou 16)`);
      } else {
        simulateAIResponse(`Tapez le numéro correspondant (1-${COLOR_SCHEMES.length})`);
      }
    } else if (step === "products") {
      const count = parseInt(userMsg);
      if ([4, 8, 12, 16].includes(count)) {
        setProductsCount(count);
        setStep("preview");
        const prods = generateMockProducts(niche, count);
        setGeneratedProducts(prods);
        const taglines: Record<string, string> = { Fashion: "Style réinventé", Tech: "L'innovation au quotidien", Wellness: "Prenez soin de vous", Home: "Votre intérieur, votre style", Food: "Saveurs d'exception", Sports: "Repoussez vos limites" };
        const t = taglines[niche] || "Boutique premium";
        setTagline(t);
        setDesc(`Boutique ${niche} premium — ${t}`);
        setGeneratedStore(buildDraftStore(niche, brandName, t, `Boutique ${niche} premium — ${t}`, colorScheme));
        setTimeout(() => {
          addMessage("ai", `**${brandName}** : aperçu généré localement avec **${count} produits** et la palette ${colorScheme.name}.\n\nRien n'est encore enregistré. Cliquez sur **Enregistrer le catalogue** pour créer la boutique et ses produits.`);
        }, 600);
      } else {
        simulateAIResponse(`Choisissez 4, 8, 12 ou 16 produits.`);
      }
    }
  };

  const updateDraftProduct = (index: number, field: "price" | "stock", raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) return;
    setGeneratedProducts((current) =>
      current.map((p, i) =>
        i === index ? { ...p, [field]: field === "stock" ? Math.floor(value) : value } : p,
      ),
    );
  };

  const handleDeploy = async () => {
    if (!generatedStore || generatedProducts.length === 0 || saving) return;
    setStep("deploying");
    setSaving(true);
    setSaveError(null);
    try {
      // Une seule écriture serveur : soit tout est enregistré, soit rien.
      const saved = await saveStoreCatalog(generatedStore, generatedProducts);
      setSavedStore(saved.store);
      setGeneratedProducts(saved.products);
      setStep("done");
      addMessage("ai", `✅ **${saved.store.name}** est enregistrée comme brouillon (${saved.store.subdomain}).\n\n${saved.products.length} produits sont enregistrés. Publiez la boutique pour obtenir un lien public vérifié.`);
      toast("success", "Catalogue enregistré", `${saved.products.length} produits enregistrés pour ${saved.store.name}.`);
    } catch (e) {
      const message = e instanceof CatalogError ? e.message : "Enregistrement impossible, réessayez";
      setSaveError(message);
      setStep("preview");
      addMessage("ai", `❌ Enregistrement impossible : ${message}\n\nVotre brief et vos produits sont conservés. Réessayez.`);
      toast("error", "Erreur", message);
    } finally {
      setSaving(false);
    }
  };

  // Publication réelle : la RPC active puis la vitrine est relue avant
  // qu'un lien public soit présenté comme disponible.
  const handlePublish = async () => {
    if (!savedStore || publishing) return;
    setPublishing(true);
    setPublishError(null);
    try {
      const url = await publishAndVerifyStore(savedStore.id);
      setPublishedUrl(url);
      addMessage("ai", `🚀 **${savedStore.name}** est en ligne : sa vitrine publique a été lue avec succès.`);
      toast("success", "Boutique en ligne", "Le lien public a été vérifié.");
    } catch (e) {
      const message = e instanceof PublicationError ? e.message : "Publication impossible, réessayez";
      setPublishError(message);
      addMessage("ai", `⚠️ Publication non confirmée : ${message}\n\nVotre catalogue reste enregistré, réessayez.`);
    } finally {
      setPublishing(false);
    }
  };

  const resetBuilder = () => {
    setStep("welcome");
    setMessages([{ id: genId(), role: "ai", text: "👋 Bienvenue sur l'AI Site Builder ! Je vais vous guider pas à pas pour créer votre boutique en ligne.\n\nQuel type de boutique souhaitez-vous créer ?" }]);
    setNiche(""); setBrandName(""); setTagline(""); setDesc(""); setColorScheme(COLOR_SCHEMES[0]); setProductsCount(8); setGeneratedProducts([]); setGeneratedStore(null); setSavedStore(null); setSaveError(null);
    setPublishing(false); setPublishedUrl(null); setPublishError(null);
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col lg:flex-row gap-4">
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-purple-400" />
          </div>
          <div className="flex-1">
            <h1 className="font-grotesk text-2xl font-bold">AI Site Builder</h1>
            <p className="text-foreground/50 text-sm">Créez votre boutique en discutant avec l'IA</p>
          </div>
          {step === "done" && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={resetBuilder}>
                <RefreshCw className="w-3.5 h-3.5" /> Nouvelle boutique
              </Button>
              <Button size="sm" className="gap-1.5 text-xs" onClick={() => navigate("/my-store")}>
                <Store className="w-3.5 h-3.5" /> Voir ma boutique
              </Button>
            </div>
          )}
        </div>

        <GlassCard className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => (
              <m.div key={msg.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[85%] rounded-2xl p-3 text-sm", msg.role === "user" ? "bg-purple-500/20 text-foreground border border-purple-500/30" : "bg-foreground/5 text-foreground/80")}>
                  <div className="whitespace-pre-wrap">{msg.text}</div>
                </div>
              </m.div>
            ))}

            {thinking && step !== "deploying" && (
              <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start w-full">
                <GenerationAnimation
                  title="Génération en cours..."
                  stages={[
                    { key: "idea", label: "Analyse de votre demande...", icon: "🔍" },
                    { key: "build", label: "Création de la boutique...", icon: "⚡" },
                    { key: "products", label: "Génération des produits...", icon: "📦" },
                    { key: "final", label: "Finalisation...", icon: "âϬ" },
                  ]}
                />
              </m.div>
            )}

            {step === "welcome" && !thinking && (
              <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                {STORE_TEMPLATES.map((t) => (
                  <button key={t.niche} onClick={() => { setNiche(t.niche); setStep("brand"); addMessage("user", t.niche); simulateAIResponse(`Super ! ${t.emoji} **${t.niche}** est un excellent choix.\n\nQuel nom souhaitez-vous donner à votre boutique ?`); }} className="p-3 rounded-xl bg-foreground/5 hover:bg-purple-500/10 border border-foreground/10 hover:border-purple-500/30 transition-all text-left">
                    <span className="text-lg">{t.emoji}</span>
                    <p className="text-sm font-medium mt-1">{t.niche}</p>
                    <p className="text-[10px] text-foreground/60">{t.desc}</p>
                  </button>
                ))}
              </m.div>
            )}

            {step === "colors" && !thinking && (
              <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                {COLOR_SCHEMES.map((c, i) => (
                  <button key={c.name} onClick={() => { setColorScheme(c); setStep("products"); addMessage("user", String(i + 1)); simulateAIResponse(`Super palette ! 🎨\n\nCombien de produits voulez-vous générer ? (4, 8, 12 ou 16)`); }} className="p-3 rounded-xl bg-foreground/5 hover:bg-purple-500/10 border border-foreground/10 hover:border-purple-500/30 transition-all text-left">
                    <div className="flex gap-1.5 mb-1.5">
                      <div className="w-5 h-5 rounded-full" style={{ backgroundColor: c.primary }} />
                      <div className="w-5 h-5 rounded-full" style={{ backgroundColor: c.secondary }} />
                    </div>
                    <p className="text-xs font-medium">{i + 1}. {c.name}</p>
                  </button>
                ))}
              </m.div>
            )}

            {step === "products" && !thinking && (
              <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2 mt-2">
                {[4, 8, 12, 16].map((n) => (
                  <button key={n} onClick={() => { setProductsCount(n); setStep("preview"); const prods = generateMockProducts(niche, n); setGeneratedProducts(prods); const taglines: Record<string, string> = { Fashion: "Style réinventé", Tech: "L'innovation au quotidien", Wellness: "Prenez soin de vous", Home: "Votre intérieur, votre style", Food: "Saveurs d'exception", Sports: "Repoussez vos limites" }; const t = taglines[niche] || "Boutique premium"; setTagline(t); setDesc(`Boutique ${niche} premium — ${t}`); setGeneratedStore(buildDraftStore(niche, brandName, t, `Boutique ${niche} premium — ${t}`, colorScheme)); addMessage("user", String(n)); setTimeout(() => { addMessage("ai", `**${brandName}** : aperçu généré localement avec **${n} produits** et la palette ${colorScheme.name}.\n\nRien n'est encore enregistré. Cliquez sur **Enregistrer le catalogue** pour créer la boutique et ses produits.`); }, 600); }} className="flex-1 p-3 rounded-xl bg-foreground/5 hover:bg-purple-500/10 border border-foreground/10 hover:border-purple-500/30 transition-all text-center">
                    <p className="text-lg font-bold">{n}</p>
                    <p className="text-xs text-foreground/50">produits</p>
                  </button>
                ))}
              </m.div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="p-3 border-t border-foreground/10 shrink-0">
            <div className="flex gap-2">
              <Input
                placeholder={step === "welcome" ? "Ex: Fashion, Tech..." : step === "brand" ? "Nom de votre boutique..." : step === "colors" ? "Tapez un numéro (1-5)..." : step === "products" ? "4, 8, 12 ou 16..." : "..."}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                disabled={thinking || step === "preview" || step === "deploying" || step === "done"}
                className="text-sm"
              />
              <Button size="icon" onClick={handleSend} disabled={thinking || !input.trim() || step === "preview" || step === "deploying" || step === "done"}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </GlassCard>
      </div>

      <div className="w-full lg:w-[420px] flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h2 className="font-grotesk font-semibold flex items-center gap-2"><Eye className="w-4 h-4 text-purple-400" /> Preview</h2>
          {generatedStore && (
            <div className="flex gap-1 bg-foreground/5 rounded-lg p-0.5">
              <button onClick={() => setPreviewMode("desktop")} className={cn("p-1.5 rounded-md transition-colors", previewMode === "desktop" ? "bg-purple-500/20 text-purple-400" : "text-foreground/50")}><Monitor className="w-3.5 h-3.5" /></button>
              <button onClick={() => setPreviewMode("mobile")} className={cn("p-1.5 rounded-md transition-colors", previewMode === "mobile" ? "bg-purple-500/20 text-purple-400" : "text-foreground/50")}><Smartphone className="w-3.5 h-3.5" /></button>
            </div>
          )}
        </div>

        <GlassCard className={cn("flex-1 min-h-0 overflow-hidden transition-all", previewMode === "mobile" ? "max-w-[280px] mx-auto" : "")}>
          {!generatedStore ? (
            <div className="flex items-center justify-center h-full text-foreground/20">
              <div className="text-center">
                <Store className="w-12 h-12 mx-auto mb-2" />
                <p className="text-sm">Discutez avec l'IA</p>
                <p className="text-xs">pour voir la preview</p>
              </div>
            </div>
          ) : (
            <div className="h-full overflow-y-auto" style={{ backgroundColor: "#0a0a0a" }}>
              <div className="p-3" style={{ background: `linear-gradient(135deg, ${generatedStore.primary_color}22, ${generatedStore.secondary_color}22)` }}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-foreground text-xs font-bold" style={{ background: `linear-gradient(135deg, ${generatedStore.primary_color}, ${generatedStore.secondary_color})` }}>{generatedStore.name[0]}</div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{generatedStore.name}</p>
                      <p className="text-[10px] text-foreground/50">{generatedStore.niche}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: generatedStore.primary_color }} />
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: generatedStore.secondary_color }} />
                  </div>
                </div>
              </div>

              <div className="p-3">
                <p className="text-lg font-bold text-foreground mb-1">{generatedStore.tagline}</p>
                <p className="text-xs text-foreground/50 mb-4">{generatedStore.description}</p>

                <div className="grid grid-cols-2 gap-2 mb-4">
                  {generatedProducts.slice(0, 4).map((p, i) => (
                    <div key={i} className="rounded-xl bg-foreground/5 p-2.5">
                      <div className="aspect-square rounded-lg mb-1.5 flex items-center justify-center text-2xl" style={{ background: `linear-gradient(135deg, ${generatedStore.primary_color}33, ${generatedStore.secondary_color}33)` }}>
                        <ShoppingBag className="w-5 h-5" style={{ color: generatedStore.primary_color }} />
                      </div>
                      <p className="text-xs font-medium text-foreground truncate">{p.name}</p>
                      <p className="text-xs font-bold mb-1" style={{ color: generatedStore.primary_color }}>{formatPrice(p.price)}</p>
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-foreground/60">
                          Prix (€)
                          <input
                            aria-label={`Prix de ${p.name}`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={p.price}
                            onChange={(e) => updateDraftProduct(i, "price", e.target.value)}
                            className="w-full mt-0.5 rounded-md border border-foreground/10 bg-foreground/[0.03] px-1.5 py-1 text-xs text-foreground"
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
                            className="w-full mt-0.5 rounded-md border border-foreground/10 bg-foreground/[0.03] px-1.5 py-1 text-xs text-foreground"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-4 text-[10px] text-foreground/50 pb-3">
                  <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> {generatedProducts.length} produits</span>
                  <span className="flex items-center gap-1"><Palette className="w-3 h-3" /> {colorScheme.name}</span>
                </div>
              </div>
            </div>
          )}
        </GlassCard>

          {generatedStore && step === "deploying" && (
            <div className="mt-4 p-4 rounded-xl bg-foreground/[0.04] border border-foreground/10">
              <div className="flex items-center gap-3">
                <m.div
                  className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-purple-500 flex items-center justify-center"
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                >
                  <Loader2 className="w-4 h-4 text-foreground animate-spin" />
                </m.div>
                <div>
                  <p className="text-sm font-medium text-foreground">Enregistrement du catalogue...</p>
                  <p className="text-xs text-foreground/60 flex items-center gap-1">
                    Création de la boutique
                    <TypingDots />
                  </p>
                </div>
              </div>
            </div>
          )}
          {saveError && (
            <div role="alert" className="mt-3 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300">
              {saveError}
            </div>
          )}
          {generatedStore && step !== "done" && step !== "deploying" && (
          <Button
            className="mt-4 w-full gap-2 shrink-0"
            size="lg"
            onClick={handleDeploy}
            disabled={saving}
          >
            <><Check className="w-4 h-4" /> {saving ? "Enregistrement..." : "Enregistrer le catalogue"}</>
          </Button>
        )}
          {savedStore && step === "done" && (
            <div className="mt-3 shrink-0">
              {!publishedUrl ? (
                <Button
                  className="w-full gap-2"
                  size="lg"
                  onClick={handlePublish}
                  disabled={publishing}
                >
                  {publishing
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Publication et vérification...</>
                    : <><Rocket className="w-4 h-4" /> Publier la boutique</>}
                </Button>
              ) : (
                <Button
                  className="w-full gap-2"
                  size="lg"
                  variant="outline"
                  onClick={() => window.open(publishedUrl, "_blank", "noopener,noreferrer")}
                >
                  <ExternalLink className="w-4 h-4" /> Ouvrir la boutique publique vérifiée
                </Button>
              )}
              {publishError && (
                <p role="alert" className="mt-2 text-center text-xs text-red-400">{publishError}</p>
              )}
              <p className="mt-2 text-center text-xs text-foreground/60">
                {publishedUrl ? "Boutique en ligne et vitrine vérifiée" : "Brouillon enregistré"} : <span className="font-medium text-foreground">{savedStore.subdomain}</span>
              </p>
            </div>
          )}
      </div>
    </div>
  );
}

