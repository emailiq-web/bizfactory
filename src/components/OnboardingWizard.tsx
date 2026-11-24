import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { ArrowRight, ArrowLeft, Store, Package, ShoppingCart, Key } from "lucide-react";
import { Button } from "../components/ui/button";
import { GlassCard } from "../components/GlassCard";
import { Input } from "../components/ui/input";

const STEPS = [
  { id: "store", title: "Votre boutique", icon: Store, desc: "Nom, niche et devise de votre boutique." },
  { id: "products", title: "Produits", icon: Package, desc: "Importez ou créez vos premiers produits." },
  { id: "orders", title: "Commandes", icon: ShoppingCart, desc: "Configurez vos moyens de paiement et livraison." },
  { id: "license", title: "Licence", icon: Key, desc: "Activez votre clé BizFactory pour débloquer tout le potentiel." },
];

export function OnboardingWizard({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const [storeName, setStoreName] = useState("");
  const [storeNiche, setStoreNiche] = useState("");

  const isLast = step === STEPS.length - 1;

  const next = () => {
    if (isLast) {
      localStorage.setItem("bf_onboarding_done", "true");
      onComplete();
    } else {
      setStep((s) => s + 1);
    }
  };

  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const current = STEPS[step];

  return (
    <m.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#090711] flex items-center justify-center p-6"
    >
      <GlassCard className="max-w-2xl w-full p-8 rounded-2xl border border-[#ffffff15]">
        <div className="flex items-center justify-between mb-6">
          <span className="text-xs text-[#c084fc] font-semibold uppercase tracking-wider">
            Étape {step + 1} / {STEPS.length}
          </span>
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {[...Array(STEPS.length)].map((_, i) => (
                <div key={i} className={`w-2 h-2 rounded-full transition-colors ${i <= step ? "bg-[#c084fc]" : "bg-[#1a1a2e]"}`} />
              ))}
            </div>
            <button
              onClick={onComplete}
              className="text-xs text-foreground/50 hover:text-foreground underline-offset-2 hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc] rounded"
            >
              Passer
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center text-center mb-8">
          <div className="w-16 h-16 rounded-full bg-[#c084fc]/10 border border-[#c084fc]/20 flex items-center justify-center mb-4">
            <current.icon className="w-8 h-8 text-[#c084fc]" />
          </div>
          <h2 className="font-grotesk font-bold text-foreground text-xl mb-2">{current.title}</h2>
          <p className="text-foreground/60 text-sm max-w-md">{current.desc}</p>
        </div>

        {current.id === "store" && (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Nom de la boutique</label>
              <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Ma boutique" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Niche</label>
              <Input value={storeNiche} onChange={(e) => setStoreNiche(e.target.value)} placeholder="Mode, Tech, Bien-être..." />
            </div>
          </div>
        )}

        <div className="flex justify-between mt-8 pt-6 border-t border-[#ffffff10]">
          {!isLast && (
            <Button
              onClick={prev}
              variant="outline"
              className="text-[#c084fc] border-[#c084fc]/30 hover:bg-[#c084fc]/10"
              disabled={step === 0}
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Précédent
            </Button>
          )}
          <Button onClick={next} className="bg-gradient-to-br from-[#c084fc] to-[#5a22d4] text-[#000000] font-bold shadow-[0_0_25px_rgba(192,132,252,0.4)] hover:opacity-90">
            {isLast ? "Terminer" : <><ArrowRight className="w-4 h-4 ml-1" /> Suivant</>}
          </Button>
        </div>
      </GlassCard>
    </m.div>
  );
}

export function useOnboarding() {
  const [done, setDone] = useState(() => localStorage.getItem("bf_onboarding_done") === "true");

  useEffect(() => {
    setDone(localStorage.getItem("bf_onboarding_done") === "true");
  }, []);

  return { done, setDone: (v: boolean) => { localStorage.setItem("bf_onboarding_done", v ? "true" : "false"); setDone(v); } };
}
