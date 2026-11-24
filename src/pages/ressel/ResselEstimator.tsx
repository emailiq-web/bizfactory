import { useState, useRef } from "react";
import { m } from "framer-motion";
import { Camera, Upload, Sparkles, DollarSign, Tag, TrendingUp, Loader2, BarChart3, RefreshCw } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useResselEstimator } from "../../lib/queries";

export default function ResselEstimator() {
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const { refetch } = useResselEstimator();
  const fileRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => setImage(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleEstimate = async () => {
    if (!image) return;
    setLoading(true);
    setResult(null);
    const { data } = await refetch();
    setResult(data || null);
    setLoading(false);
  };

  const reset = () => {
    setImage(null);
    setResult(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Estimateur Photo IA</h1>
        <p className="text-foreground/60 text-sm mt-1">Prenez ou importez une photo pour estimer le prix de revente</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Upload area */}
        <div>
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-4">Photo du produit</h2>
            {!image ? (
              <div
                ref={dropRef}
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-foreground/10 rounded-2xl p-12 text-center cursor-pointer hover:border-emerald-500/30 hover:bg-emerald-500/[0.02] transition-all group"
              >
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
                <div className="w-16 h-16 rounded-2xl bg-foreground/[0.04] border border-foreground/10 flex items-center justify-center mx-auto mb-4 group-hover:bg-emerald-500/10 group-hover:border-emerald-500/20 transition-all">
                  <Upload className="w-7 h-7 text-foreground/50 group-hover:text-emerald-400 transition-colors" />
                </div>
                <p className="text-sm font-medium text-foreground/60">Cliquez pour uploader</p>
                <p className="text-xs text-foreground/50 mt-1">ou glissez-déposez une image ici</p>
              </div>
            ) : (
              <div className="relative">
                <img src={image} alt="Product" className="w-full h-64 object-cover rounded-xl" />
                <button onClick={reset} className="absolute top-2 right-2 p-2 rounded-lg bg-black/50 text-foreground/80 hover:bg-black/70 transition">
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            )}

            {image && !loading && !result && (
              <button
                onClick={handleEstimate}
                className="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-sm font-medium flex items-center justify-center gap-2 transition"
              >
                <Sparkles className="w-4 h-4" />
                Estimer le prix
              </button>
            )}

            {loading && (
              <div className="mt-4 p-4 rounded-xl bg-foreground/[0.03] border border-foreground/10 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mx-auto mb-3" />
                <p className="text-sm text-foreground/60">Analyse de l'image en cours...</p>
                <p className="text-xs text-foreground/50 mt-1">Identification du produit et calcul du prix</p>
              </div>
            )}
          </GlassCard>
        </div>

        {/* Results */}
        <div>
          {!result ? (
            <GlassCard className="p-5 h-full flex items-center justify-center">
              <div className="text-center">
                <Camera className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
                <p className="text-sm text-foreground/60">Importez une photo pour voir</p>
                <p className="text-xs text-foreground/20 mt-1">l'estimation de prix et la marge</p>
              </div>
            </GlassCard>
          ) : (
            <m.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
              <GlassCard className="p-5">
                <h2 className="font-grotesk font-semibold text-foreground mb-4">Estimation IA</h2>

                {/* Price */}
                <div className="text-center p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 mb-4">
                  <p className="text-xs text-foreground/60 mb-1">Prix de revente estimé</p>
                  <p className="text-4xl font-bold text-emerald-400">${result.estimatedPrice.toFixed(2)}</p>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                      Marge {result.profitMargin}%
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">
                      Confiance {result.confidence}%
                    </span>
                  </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {[
                    { icon: TrendingUp, label: "Demande marché", value: result.marketDemand, color: "text-emerald-400" },
                    { icon: BarChart3, label: "Concurrence", value: result.competition, color: "text-amber-400" },
                    { icon: DollarSign, label: "Marge estimée", value: `${result.profitMargin}%`, color: "text-emerald-400" },
                    { icon: Tag, label: "Confiance", value: `${result.confidence}%`, color: "text-blue-400" },
                  ].map((m) => (
                    <div key={m.label} className="p-3 rounded-xl bg-foreground/[0.03] border border-foreground/[0.06]">
                      <div className="flex items-center gap-1.5 text-[10px] text-foreground/60 mb-1">
                        <m.icon className="w-3 h-3" /> {m.label}
                      </div>
                      <p className={cn("text-sm font-bold", m.color)}>{m.value}</p>
                    </div>
                  ))}
                </div>

                {/* Tips */}
                <div>
                  <p className="text-xs text-foreground/60 font-medium mb-2">Conseils</p>
                  <div className="space-y-1.5">
                    {result.tips.map((t: string, i: number) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-foreground/50">
                        <span className="text-emerald-400 mt-0.5">•</span>
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              </GlassCard>
            </m.div>
          )}
        </div>
      </div>
    </div>
  );
}
