import { m } from "framer-motion";
import { GradientText } from "./GradientText";
import { Button } from "./ui/button";
import { ArrowRight, Sparkles } from "lucide-react";

interface HeroGeometricProps {
  onAccess?: () => void;
  onSecondary?: () => void;
}

export function HeroGeometric({ onAccess, onSecondary }: HeroGeometricProps) {
  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 grid-pattern opacity-40" />

      {/* Animated gradient orbs - CSS keyframes instead of framer-motion */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-sky-500/30 rounded-full blur-[120px] animate-orb-float will-change-transform" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-500/30 rounded-full blur-[120px] animate-orb-float will-change-transform" style={{ animationDelay: "-4s" }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-emerald-500/15 rounded-full blur-[120px] animate-orb-pulse will-change-transform" />
      <div className="absolute top-20 right-20 w-48 h-48 bg-pink-500/20 rounded-full blur-[80px] animate-orb-float will-change-transform" style={{ animationDuration: "10s", animationDelay: "-2s" }} />

      <div className="relative z-10 text-center max-w-4xl mx-auto px-4">
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 glass rounded-full px-4 py-2 mb-8"
        >
          <Sparkles className="w-4 h-4 text-sky-400" />
          <span className="text-sm text-foreground/70">Générateur de boutique par IA</span>
        </m.div>

        <m.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="font-grotesk text-5xl md:text-7xl font-bold mb-6 leading-tight"
        >
          Décrivez votre niche.
          <br />
          <GradientText>On construit la boutique.</GradientText>
        </m.h1>

        <m.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="text-lg text-foreground/60 max-w-2xl mx-auto mb-10"
        >
          BizFactory génère le catalogue, les fiches produits, le branding et la vitrine à partir de quelques mots.
          Vous relisez, vous ajustez, vous publiez.
        </m.p>

        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex flex-wrap items-center justify-center gap-4"
        >
          <Button size="lg" className="gap-2 text-base" onClick={onAccess}>
            Créer ma boutique <ArrowRight className="w-4 h-4" />
          </Button>
          <Button size="lg" variant="outline" className="text-base" onClick={onSecondary ?? onAccess}>
            Explorer la démo
          </Button>
        </m.div>

        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.35 }}
          className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-foreground/60"
        >
          <span>Sans carte bancaire</span>
          <span className="w-1 h-1 rounded-full bg-foreground/20" />
          <span>Boutique générée en 1 clic</span>
          <span className="w-1 h-1 rounded-full bg-foreground/20" />
          <span>Aucune installation</span>
        </m.div>
      </div>
    </div>
  );
}
