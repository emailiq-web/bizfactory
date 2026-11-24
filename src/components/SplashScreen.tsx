import { useEffect, useState } from "react";
import { Zap } from "lucide-react";

const stages = [
  { label: "Initialisation...", progress: 20 },
  { label: "Chargement des ressources...", progress: 50 },
  { label: "Configuration...", progress: 75 },
  { label: "Prêt !", progress: 100 },
];

export function SplashScreen({ children }: { children: React.ReactNode }) {
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem("splash_seen"));
  const [fadeOut, setFadeOut] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (!showSplash) return;

    let cancelled = false;
    let progressVal = 0;

    const animate = () => {
      if (cancelled) return;
      progressVal += 0.8 + (progressVal / 100) * 1.2;
      if (progressVal > 100) progressVal = 100;
      setProgress(Math.min(progressVal, 100));

      const idx = stages.findIndex((s) => s.progress >= progressVal);
      setStage(idx === -1 ? stages.length - 1 : idx);

      if (progressVal < 100) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);

    const hide = () => {
      if (cancelled) return;
      setFadeOut(true);
      setTimeout(() => {
        if (!cancelled) {
          setShowSplash(false);
          sessionStorage.setItem("splash_seen", "1");
        }
      }, 400);
    };

    const timer = setTimeout(hide, 2200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [showSplash]);

  if (!showSplash) return <>{children}</>;

  return (
    <>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-black"
        style={{ opacity: fadeOut ? 0 : 1, transition: "opacity 0.4s ease-out" }}
      >
        <div className="flex flex-col items-center gap-6">
          <div className="splash-logo">
            <div className="w-16 h-16 rounded-2xl border border-foreground/10 bg-foreground/[0.02] flex items-center justify-center splash-pulse">
              <Zap className="w-8 h-8 text-foreground/80" />
            </div>
          </div>

          <span className="font-grotesk text-2xl font-bold text-foreground/80 tracking-tight">
            BizFactory
          </span>

          <div className="w-48">
            <div className="h-1 rounded-full bg-foreground/5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-500 splash-bar-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <p className="text-xs text-foreground/50 font-mono tracking-wider splash-text">
            {stages[stage]?.label}
          </p>
        </div>
      </div>
      {children}
    </>
  );
}
