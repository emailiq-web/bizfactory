import { useState, type MouseEvent } from "react";
import { m } from "framer-motion";
import { Image, Sparkles, Download, Loader2, Check } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { useTranslation } from "../../lib/i18n";
import { cn } from "../../lib/utils";
import { generateImage } from "../../lib/openai";

interface GeneratedImage {
  id: string;
  url: string;
  prompt: string;
}

export default function AIImageGen() {
  const { t } = useTranslation();
  const [prompt, setPrompt] = useState("");
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [generating, setGenerating] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    const urls = await generateImage(prompt.trim());
    const newImages: GeneratedImage[] = urls.map((url, i) => ({
      id: `img_${Date.now()}_${i}`,
      url,
      prompt: prompt.trim(),
    }));
    setImages((prev) => [...newImages, ...prev]);
    setGenerating(false);
    setPrompt("");
  };

  const handleDownload = async (event: MouseEvent<HTMLButtonElement>, img: GeneratedImage) => {
    event.stopPropagation();
    try {
      const response = await fetch(img.url);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `bizfactory-${img.id}.png`;
      link.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(img.url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-grotesk text-3xl font-bold flex items-center gap-3">
          <Image className="w-7 h-7 text-purple-400" />
          {t("ai_image.title")}
        </h1>
      </div>

      <GlassCard className="p-6">
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Image className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t("ai_image.prompt")}
              className="pl-10"
              onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
            />
          </div>
          <Button onClick={handleGenerate} disabled={generating || !prompt.trim()} className="gap-2">
            {generating ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> {t("ai_image.generating")}</>
            ) : (
              <><Sparkles className="w-4 h-4" /> {t("ai_image.generate")}</>
            )}
          </Button>
        </div>
      </GlassCard>

      {images.length === 0 && !generating && (
        <div className="text-center py-20 text-foreground/50">
          <Image className="w-16 h-16 mx-auto mb-4 opacity-50" />
          <p>{t("ai_image.no_images")}</p>
        </div>
      )}

      {generating && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-xl bg-foreground/5 animate-pulse flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-foreground/20 animate-spin" />
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {images.map((img) => (
          <m.div
            key={img.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={cn(
              "relative group aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer",
              selected === img.id ? "border-purple-500" : "border-transparent"
            )}
            onClick={() => setSelected(selected === img.id ? null : img.id)}
          >
            <img src={img.url} alt={img.prompt} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
              <button
                type="button"
                aria-label="Télécharger l'image"
                onClick={(event) => handleDownload(event, img)}
                className="p-2 rounded-lg bg-foreground/10 hover:bg-foreground/20 transition-colors"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
            {selected === img.id && (
              <div className="absolute top-2 right-2 w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center">
                <Check className="w-3.5 h-3.5 text-foreground" />
              </div>
            )}
            <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/60 to-transparent">
              <p className="text-[10px] text-foreground/70 truncate">{img.prompt}</p>
            </div>
          </m.div>
        ))}
      </div>
    </div>
  );
}

