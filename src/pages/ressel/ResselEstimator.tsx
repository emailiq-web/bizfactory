import { useRef, useState } from "react";
import { m } from "framer-motion";
import { Camera, Upload, Sparkles, Tag, TrendingUp, Loader2, BarChart3, RefreshCw, AlertCircle } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { invokeEdge } from "../../lib/edge";

type Condition = "new" | "very_good" | "good" | "fair";
type Estimate = {
  productName: string;
  lowPriceCents: number;
  highPriceCents: number;
  confidence: number;
  explanation: string;
  tips: string[];
};

const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "new", label: "Neuf" },
  { value: "very_good", label: "Très bon état" },
  { value: "good", label: "Bon état" },
  { value: "fair", label: "État correct" },
];

function euros(cents: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

async function prepareImage(file: File): Promise<{ preview: string; dataUrl: string }> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choisissez une image JPG, PNG ou WebP.");
  }
  if (file.size > 10 * 1024 * 1024) throw new Error("L’image doit faire moins de 10 Mo.");

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossible de lire cette image.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Impossible de préparer cette image.")), "image/jpeg", 0.82);
    });
    if (blob.size > 1_500_000) throw new Error("Cette image est trop volumineuse après compression.");
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Lecture de l’image impossible."));
      reader.onerror = () => reject(new Error("Lecture de l’image impossible."));
      reader.readAsDataURL(blob);
    });
    return { preview: URL.createObjectURL(blob), dataUrl };
  } finally {
    bitmap.close();
  }
}

function parseCosts(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0 && amount <= 100_000 ? Math.round(amount * 100) : Number.NaN;
}

export default function ResselEstimator() {
  const [image, setImage] = useState<string | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [condition, setCondition] = useState<Condition>("good");
  const [purchaseCost, setPurchaseCost] = useState("");
  const [otherCosts, setOtherCosts] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Estimate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setResult(null);
    try {
      const prepared = await prepareImage(file);
      setImage((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return prepared.preview;
      });
      setImageDataUrl(prepared.dataUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de préparer l’image.");
    }
  };

  const handleEstimate = async () => {
    if (!imageDataUrl) return;
    const purchase = parseCosts(purchaseCost);
    const fees = parseCosts(otherCosts);
    if (Number.isNaN(purchase) || Number.isNaN(fees)) {
      setError("Saisissez des coûts valides et positifs, ou laissez le champ vide.");
      return;
    }
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const estimate = await invokeEdge<Estimate>("ressel-estimate-product", { imageDataUrl, condition });
      setResult(estimate);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "L’analyse n’a pas abouti. Réessayez.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    if (image) URL.revokeObjectURL(image);
    setImage(null);
    setImageDataUrl(null);
    setResult(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const midpoint = result ? Math.round((result.lowPriceCents + result.highPriceCents) / 2) : 0;
  const purchase = parseCosts(purchaseCost);
  const fees = parseCosts(otherCosts);
  const hasAllCosts = result && purchase !== null && fees !== null && !Number.isNaN(purchase) && !Number.isNaN(fees);
  const netProfit = hasAllCosts ? midpoint - purchase - fees : null;
  const margin = hasAllCosts && midpoint > 0 ? Math.round((netProfit! / midpoint) * 100) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Estimateur Photo IA</h1>
        <p className="text-foreground/60 text-sm mt-1">Importez une photo pour obtenir une fourchette indicative de revente</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div>
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-4">Photo du produit</h2>
            {!image ? (
              <div
                onDrop={(event) => { event.preventDefault(); void handleFile(event.dataTransfer.files[0]); }}
                onDragOver={(event) => event.preventDefault()}
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-foreground/10 rounded-2xl p-12 text-center cursor-pointer hover:border-emerald-500/30 hover:bg-emerald-500/[0.02] transition-all group"
              >
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { void handleFile(event.target.files?.[0]); }} />
                <div className="w-16 h-16 rounded-2xl bg-foreground/[0.04] border border-foreground/10 flex items-center justify-center mx-auto mb-4 group-hover:bg-emerald-500/10 group-hover:border-emerald-500/20 transition-all">
                  <Upload className="w-7 h-7 text-foreground/50 group-hover:text-emerald-400 transition-colors" />
                </div>
                <p className="text-sm font-medium text-foreground/60">Cliquez pour choisir une image</p>
                <p className="text-xs text-foreground/50 mt-1">ou déposez un fichier JPG, PNG ou WebP (10 Mo max.)</p>
              </div>
            ) : (
              <div className="relative">
                <img src={image} alt="Produit à estimer" className="w-full h-64 object-contain rounded-xl bg-black/5" />
                <button type="button" aria-label="Choisir une autre photo" onClick={reset} className="absolute top-2 right-2 p-2 rounded-lg bg-black/50 text-white hover:bg-black/70 transition">
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-3 mt-4">
              <label className="text-xs text-foreground/60">État du produit
                <select value={condition} onChange={(event) => setCondition(event.target.value as Condition)} className="mt-1 w-full rounded-lg border border-foreground/10 bg-background px-3 py-2 text-sm text-foreground">
                  {CONDITIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="text-xs text-foreground/60">Prix d’achat (€)
                <input inputMode="decimal" value={purchaseCost} onChange={(event) => setPurchaseCost(event.target.value)} placeholder="Facultatif" className="mt-1 w-full rounded-lg border border-foreground/10 bg-background px-3 py-2 text-sm text-foreground" />
              </label>
              <label className="text-xs text-foreground/60">Autres frais (€)
                <input inputMode="decimal" value={otherCosts} onChange={(event) => setOtherCosts(event.target.value)} placeholder="Facultatif" className="mt-1 w-full rounded-lg border border-foreground/10 bg-background px-3 py-2 text-sm text-foreground" />
              </label>
            </div>

            {image && !loading && (
              <button type="button" onClick={() => void handleEstimate()} className="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-sm font-medium flex items-center justify-center gap-2 transition">
                <Sparkles className="w-4 h-4" /> {result ? "Recalculer l’estimation" : "Estimer le prix"}
              </button>
            )}

            {loading && (
              <div className="mt-4 p-4 rounded-xl bg-foreground/[0.03] border border-foreground/10 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mx-auto mb-3" />
                <p className="text-sm text-foreground/60">Analyse de la photo en cours…</p>
              </div>
            )}
            {error && <div role="alert" className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-300 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />{error}</div>}
          </GlassCard>
        </div>

        <div>
          {!result ? (
            <GlassCard className="p-5 h-full flex items-center justify-center">
              <div className="text-center">
                <Camera className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
                <p className="text-sm text-foreground/60">Ajoutez une photo pour voir</p>
                <p className="text-xs text-foreground/40 mt-1">la fourchette de prix et votre marge estimée</p>
              </div>
            </GlassCard>
          ) : (
            <m.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
              <GlassCard className="p-5">
                <h2 className="font-grotesk font-semibold text-foreground mb-1">Estimation indicative</h2>
                <p className="text-sm text-foreground/60 mb-4">{result.productName}</p>

                <div className="text-center p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 mb-4">
                  <p className="text-xs text-foreground/60 mb-1">Fourchette de revente suggérée</p>
                  <p className="text-3xl font-bold text-emerald-400">{euros(result.lowPriceCents)} – {euros(result.highPriceCents)}</p>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">Confiance visuelle : {result.confidence}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-foreground/[0.03] border border-foreground/[0.06]">
                    <div className="flex items-center gap-1.5 text-[10px] text-foreground/60 mb-1"><TrendingUp className="w-3 h-3" /> Bénéfice indicatif</div>
                    <p className={cn("text-sm font-bold", netProfit === null ? "text-foreground/40" : netProfit >= 0 ? "text-emerald-400" : "text-red-400")}>{netProfit === null ? "Saisissez vos coûts" : euros(netProfit)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-foreground/[0.03] border border-foreground/[0.06]">
                    <div className="flex items-center gap-1.5 text-[10px] text-foreground/60 mb-1"><BarChart3 className="w-3 h-3" /> Marge indicative</div>
                    <p className="text-sm font-bold text-emerald-400">{margin === null ? "—" : `${margin}%`}</p>
                  </div>
                  <div className="col-span-2 p-3 rounded-xl bg-foreground/[0.03] border border-foreground/[0.06]">
                    <div className="flex items-center gap-1.5 text-[10px] text-foreground/60 mb-1"><Tag className="w-3 h-3" /> État indiqué</div>
                    <p className="text-sm font-bold text-foreground">{CONDITIONS.find((option) => option.value === condition)?.label}</p>
                  </div>
                </div>

                <p className="text-xs text-foreground/70 mb-3">{result.explanation}</p>
                {result.tips.length > 0 && <div>
                  <p className="text-xs text-foreground/60 font-medium mb-2">Conseils</p>
                  <div className="space-y-1.5">
                    {result.tips.map((tip, index) => <div key={`${index}-${tip}`} className="flex items-start gap-2 text-xs text-foreground/50"><span className="text-emerald-400 mt-0.5">•</span>{tip}</div>)}
                  </div>
                </div>}
                <p className="text-[11px] text-foreground/40 mt-4">Estimation générée à partir de la photo, sans consultation d’annonces vendues récentes. Vérifiez les prix comparables avant achat ou mise en vente.</p>
              </GlassCard>
            </m.div>
          )}
        </div>
      </div>
    </div>
  );
}
