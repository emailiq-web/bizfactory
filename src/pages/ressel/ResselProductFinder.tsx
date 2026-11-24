import { useMemo, useState } from "react";
import { m } from "framer-motion";
import {
  Sparkles, Search, ShoppingBag, Star, Loader2, ArrowUp, Zap,
  PackagePlus, Info, CheckCircle2, AlertTriangle, ExternalLink,
} from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Input } from "../../components/ui/input";
import RegisterPurchaseDialog, { type PurchasePrefill } from "../../components/ressel/RegisterPurchaseDialog";
import { cn } from "../../lib/utils";
import { useResselProductFinder } from "../../lib/queries";
import {
  analyseAnnonce, formatCents, ORIGIN_LABELS,
  type VeilleOrigin, type WatchAdInput,
} from "../../lib/resselVeille";

const niches = [
  "Toutes", "Tech", "Mode", "Maison", "Sport", "Beauté", "Animaux", "Bijoux", "Kids & Baby",
];

const origins: { value: VeilleOrigin; hint: string }[] = [
  { value: "rappel", hint: "Rappel local programmé par l'extension" },
  { value: "notification", hint: "Notification officielle reçue de Vinted" },
  { value: "estimation", hint: "Prix estimé, à confirmer lors de l'achat" },
];

const emptyAd: WatchAdInput = {
  name: "",
  price: "",
  fees: "",
  budget: "",
  origin: "rappel",
  platform: "Vinted",
};

export default function ResselProductFinder() {
  const [niche, setNiche] = useState("Toutes");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);
  const [ad, setAd] = useState<WatchAdInput>(emptyAd);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [prefill, setPrefill] = useState<PurchasePrefill | null>(null);
  const { refetch } = useResselProductFinder();

  const analysis = useMemo(() => analyseAnnonce(ad), [ad]);
  const set = (patch: Partial<WatchAdInput>) => setAd((current) => ({ ...current, ...patch }));

  const handleSearch = async () => {
    setLoading(true);
    const { data } = await refetch();
    setResults(data || []);
    setLoading(false);
  };

  const openPurchase = () => {
    if (!analysis.prefill) return;
    setPrefill(analysis.prefill);
    setPurchaseOpen(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Product Finder IA</h1>
        <p className="text-foreground/60 text-sm mt-1">Trouvez les meilleurs produits à revendre avec l'intelligence artificielle</p>
        <a href={import.meta.env.BASE_URL + "extensions/ressel-veille.zip"} download="ressel-veille.zip"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400 underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded"
        >
          Télécharger l’extension de veille Vinted (ZIP) <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* ── De la veille à la revente (étape 4) ── */}
      <GlassCard className="p-5 border-emerald-500/15">
        <div className="flex items-start gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
            <PackagePlus className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h2 className="font-grotesk font-semibold text-foreground">De la veille à la revente</h2>
            <p className="text-[11px] text-foreground/50 mt-0.5">
              Une annonce repérée ? Saisissez son prix, le port et vos frais, comparez à votre budget,
              puis transformez-la en article de stock sans ressaisie.
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <div className="space-y-3">
            <div>
              <label htmlFor="veille-name" className="block text-[11px] text-foreground/60 mb-1">Article repéré *</label>
              <Input
                id="veille-name"
                value={ad.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="Ex. Veste en jean Levi's taille M"
                autoComplete="off"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="veille-price" className="block text-[11px] text-foreground/60 mb-1">Prix affiché (€) *</label>
                <Input id="veille-price" type="number" min="0" step="0.01" inputMode="decimal"
                  value={ad.price} onChange={(e) => set({ price: e.target.value })} placeholder="18" />
              </div>
              <div>
                <label htmlFor="veille-fees" className="block text-[11px] text-foreground/60 mb-1">Port + frais (€) *</label>
                <Input id="veille-fees" type="number" min="0" step="0.01" inputMode="decimal"
                  value={ad.fees} onChange={(e) => set({ fees: e.target.value })} placeholder="4" />
              </div>
              <div>
                <label htmlFor="veille-budget" className="block text-[11px] text-foreground/60 mb-1">Budget (€)</label>
                <Input id="veille-budget" type="number" min="0" step="0.01" inputMode="decimal"
                  value={ad.budget} onChange={(e) => set({ budget: e.target.value })} placeholder="25" />
              </div>
            </div>
            <div>
              <label htmlFor="veille-origin" className="block text-[11px] text-foreground/60 mb-1">Origine de l'information *</label>
              <select
                id="veille-origin"
                value={ad.origin}
                onChange={(e) => set({ origin: e.target.value as VeilleOrigin })}
                className="w-full h-10 rounded-lg border border-border bg-muted px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {origins.map((o) => (
                  <option key={o.value} value={o.value}>{ORIGIN_LABELS[o.value]}</option>
                ))}
              </select>
              <p className="text-[10px] text-foreground/45 mt-1">
                {origins.find((o) => o.value === ad.origin)?.hint}. L'origine est conservée dans la fiche d'achat.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div className={cn(
              "p-3.5 rounded-xl border text-xs leading-relaxed",
              analysis.canRegister && analysis.withinBudget
                ? "bg-emerald-500/[0.06] border-emerald-500/20 text-emerald-300"
                : analysis.canRegister
                  ? "bg-amber-500/[0.06] border-amber-500/20 text-amber-300"
                  : "bg-foreground/[0.03] border-foreground/[0.08] text-foreground/60",
            )}
              aria-live="polite"
            >
              <div className="flex items-start gap-2">
                {analysis.canRegister && analysis.withinBudget
                  ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  : analysis.canRegister
                    ? <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    : <Info className="w-4 h-4 shrink-0 mt-0.5" />}
                <div>
                  <p className="font-semibold">{analysis.message}</p>
                  {analysis.totalCents != null && (
                    <p className="mt-1 opacity-90">
                      Coût d'achat qui sera enregistré : {formatCents(analysis.totalCents)} (prix + port + frais).
                    </p>
                  )}
                  <p className="mt-1 text-[10px] opacity-70">
                    {ORIGIN_LABELS[ad.origin]} — ce montant n'est pas une vente et aucun gain n'est calculé avant la vente réelle.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={openPurchase}
              disabled={!analysis.canRegister}
              className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 transition-colors"
            >
              <PackagePlus className="w-4 h-4" /> Transformer en article de stock
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Search */}
      <GlassCard className="p-5">
        <div className="flex flex-wrap gap-2 mb-4">
          {niches.map((n) => (
            <button key={n} onClick={() => setNiche(n)} className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
              niche === n ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/20" : "bg-foreground/[0.04] text-foreground/60 hover:text-foreground/60 border border-foreground/10"
            )}>
              {n}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="Ex: écouteurs sans fil, montre connectée..."
              className="w-full bg-foreground/[0.04] border border-foreground/10 rounded-xl pl-9 pr-4 py-3 text-sm text-foreground placeholder:text-foreground/25 focus:outline-none focus:border-emerald-500/50 transition"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 text-sm font-medium flex items-center gap-2 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? "Analyse..." : "Rechercher"}
          </button>
        </div>
      </GlassCard>

      {/* Results */}
      {results && (
        <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-foreground/50">
              <span className="text-foreground font-medium">{results.length}</span> produits trouvés
            </p>
            <div className="flex items-center gap-1.5 text-[10px] text-foreground/50">
              <Zap className="w-3 h-3 text-amber-400" /> Estimé par IA — pas une vente confirmée
            </div>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {results.map((p, i) => (
              <m.div
                key={p.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <GlassCard className="p-4 hover:border-emerald-500/20 transition-colors">
                  <div className="flex items-start justify-between mb-3">
                    <span className="text-3xl">{p.image}</span>
                    <span className={cn(
                      "flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full",
                      "bg-emerald-500/10 text-emerald-400"
                    )}>
                      <ArrowUp className="w-2.5 h-2.5" /> +{p.trend}%
                    </span>
                  </div>
                  <h3 className="text-sm font-medium text-foreground">{p.name}</h3>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-[11px] text-foreground/50">Coût: <strong className="text-foreground/60">${p.costPrice.toFixed(2)}</strong></span>
                    <span className="text-foreground/20">→</span>
                    <span className="text-[11px] text-emerald-400">Revente: <strong>${p.sellPrice.toFixed(2)}</strong></span>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-foreground/[0.06]">
                    <div className="flex items-center gap-2 text-[10px] text-foreground/60">
                      <ShoppingBag className="w-3 h-3" /> {p.platform}
                      <span className="flex items-center gap-0.5"><Star className="w-3 h-3 text-amber-400" /> {p.rating}</span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-400">Marge {p.margin}%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPrefill({
                        name: p.name,
                        costPrice: Number(p.costPrice) || null,
                        extraFees: null,
                        sellPrice: Number(p.sellPrice) || null,
                        platform: String(p.platform || "Estimation IA"),
                        note: `Estimation IA : coût ${p.costPrice} $, revente ${p.sellPrice} $. Vérifiez le prix réel en euros avant d'enregistrer.`,
                        noteKind: "estimation",
                      });
                      setPurchaseOpen(true);
                    }}
                    className="mt-3 w-full px-3 py-2 rounded-lg border border-foreground/10 text-[11px] font-medium text-foreground/70 hover:bg-foreground/[0.05] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                  >
                    Enregistrer comme achat estimé
                  </button>
                </GlassCard>
              </m.div>
            ))}
          </div>
        </m.div>
      )}

      {/* Empty state */}
      {!results && !loading && (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-foreground/10 flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-8 h-8 text-emerald-400/60" />
          </div>
          <h3 className="text-lg font-semibold text-foreground/70">Recherchez des produits</h3>
          <p className="text-sm text-foreground/50 mt-1 max-w-md mx-auto">
            L'IA analyse les tendances du marché pour vous suggérer les produits les plus rentables à revendre.
          </p>
        </div>
      )}

      <RegisterPurchaseDialog
        open={purchaseOpen}
        onOpenChange={setPurchaseOpen}
        prefill={prefill}
        onRegistered={() => setAd(emptyAd)}
      />
    </div>
  );
}
