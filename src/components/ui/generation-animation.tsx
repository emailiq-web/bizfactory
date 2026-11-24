import { useEffect, useState } from "react";
import { m } from "framer-motion";
import { cn } from "../../lib/utils";

type Stage = {
  key: string;
  label: string;
  icon: string;
};

const defaultStages: Stage[] = [
  { key: "analyzing", label: "Analyzing requirements...", icon: "🔍" },
  { key: "generating", label: "Generating code...", icon: "⚡" },
  { key: "optimizing", label: "Optimizing output...", icon: "✨" },
  { key: "finalizing", label: "Finalizing...", icon: "🚀" },
];

interface GenerationAnimationProps {
  stages?: Stage[];
  currentStage?: number;
  progress?: number;
  title?: string;
  className?: string;
}

export function GenerationAnimation({
  stages = defaultStages,
  currentStage: externalStage,
  progress: externalProgress,
  title = "Building your app...",
  className,
}: GenerationAnimationProps) {
  const [internalStage, setInternalStage] = useState(0);
  const stage = externalStage ?? internalStage;
  const [internalProgress, setInternalProgress] = useState(0);
  const progress = externalProgress ?? internalProgress;

  useEffect(() => {
    if (externalStage !== undefined) return;
    const t = setInterval(() => {
      setInternalStage((s) => (s < stages.length - 1 ? s + 1 : s));
    }, 2500);
    return () => clearInterval(t);
  }, [externalStage, stages.length]);

  useEffect(() => {
    if (externalProgress !== undefined) return;
    const t = setInterval(() => {
      setInternalProgress((p) => Math.min(p + Math.random() * 3 + 0.5, 95));
    }, 400);
    return () => clearInterval(t);
  }, [externalProgress]);

  return (
    <div className={cn("flex flex-col items-center justify-center py-12 px-6", className)}>
      <div className="relative mb-8">
        <m.div
          className="w-20 h-20 rounded-2xl bg-gradient-to-br from-sky-500 via-blue-500 to-pink-500 flex items-center justify-center relative z-10"
          animate={{
            scale: [1, 1.05, 1],
            boxShadow: [
              "0 0 30px rgba(99,102,241,0.3), 0 0 60px rgba(139,92,246,0.15)",
              "0 0 50px rgba(99,102,241,0.5), 0 0 80px rgba(139,92,246,0.25)",
              "0 0 30px rgba(99,102,241,0.3), 0 0 60px rgba(139,92,246,0.15)",
            ],
          }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <m.span
            className="text-3xl"
            animate={{ rotate: [0, 5, -5, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            ⚡
          </m.span>
        </m.div>
        <m.div
          className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-sky-500/20 via-blue-500/10 to-pink-500/20 blur-xl"
          animate={{ opacity: [0.5, 1, 0.5], scale: [0.95, 1.05, 0.95] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
        />
        <m.div
          className="absolute -inset-8 rounded-[2rem] bg-sky-500/10 blur-2xl"
          animate={{ opacity: [0.3, 0.6, 0.3], scale: [0.9, 1.1, 0.9] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
        />
      </div>

      <m.h3
        className="text-lg font-semibold text-foreground mb-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        key={title}
      >
        {title}
      </m.h3>

      <div className="w-full max-w-xs space-y-2.5 mb-6">
        {stages.map((s, i) => {
          const isActive = i === stage;
          const isDone = i < stage;
          return (
            <m.div
              key={s.key}
              className={cn(
                "flex items-center gap-3 p-2.5 rounded-xl transition-all",
                isActive && "bg-sky-500/10 border border-sky-500/20",
                isDone && "bg-emerald-500/5 border border-emerald-500/10",
                !isActive && !isDone && "opacity-40"
              )}
              animate={
                isActive
                  ? { x: [0, 4, 0] }
                  : {}
              }
              transition={isActive ? { duration: 1.5, repeat: Infinity, ease: "easeInOut" } : {}}
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0",
                  isDone && "bg-emerald-500/20",
                  isActive && "bg-sky-500/20",
                  !isActive && !isDone && "bg-foreground/5"
                )}
              >
                {isDone ? (
                  <m.svg
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="w-4 h-4 text-emerald-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </m.svg>
                ) : isActive ? (
                  <span className="text-base">{s.icon}</span>
                ) : (
                  <div className="w-2 h-2 rounded-full bg-foreground/20" />
                )}
              </div>
              <span
                className={cn(
                  "text-sm flex-1",
                  isDone && "text-emerald-300/80",
                  isActive && "text-foreground font-medium",
                  !isActive && !isDone && "text-foreground/50"
                )}
              >
                {s.label}
              </span>
              {isActive && (
                <span className="flex gap-0.5">
                  <m.span
                    className="w-1 h-1 rounded-full bg-sky-400"
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 1, repeat: Infinity, delay: 0 }}
                  />
                  <m.span
                    className="w-1 h-1 rounded-full bg-sky-400"
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
                  />
                  <m.span
                    className="w-1 h-1 rounded-full bg-sky-400"
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
                  />
                </span>
              )}
            </m.div>
          );
        })}
      </div>

      <div className="w-full max-w-xs">
        <div className="flex items-center justify-between text-xs text-foreground/60 mb-1.5">
          <span>Progress</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-foreground/5 overflow-hidden">
          <m.div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-500 to-pink-500"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>
    </div>
  );
}

/* ────────────── TypingDots ────────────── */
export function TypingDots({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex gap-1", className)}>
      {[0, 1, 2].map((i) => (
        <m.span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-sky-400"
          animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.2, 0.8] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

/* ────────────── GlowingOrb ────────────── */
export function GlowingOrb({ className }: { className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <m.div
        className="w-12 h-12 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center relative z-10"
        animate={{
          scale: [1, 1.08, 1],
          boxShadow: [
            "0 0 20px rgba(99,102,241,0.3)",
            "0 0 40px rgba(99,102,241,0.5)",
            "0 0 20px rgba(99,102,241,0.3)",
          ],
        }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      >
        <m.span
          className="text-xl"
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        >
          ✦
        </m.span>
      </m.div>
      <m.div
        className="absolute -inset-3 rounded-2xl bg-sky-500/20 blur-lg"
        animate={{ opacity: [0.3, 0.7, 0.3], scale: [0.9, 1.1, 0.9] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

/* ────────────── StreamingIndicator ────────────── */
export function StreamingIndicator({
  text = "Generating response",
  className,
}: {
  text?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500/5 border border-sky-500/10", className)}>
      <m.div
        className="w-2 h-2 rounded-full bg-sky-400"
        animate={{ opacity: [1, 0.3, 1] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <span className="text-sm text-sky-300/80">{text}</span>
      <TypingDots />
    </div>
  );
}
