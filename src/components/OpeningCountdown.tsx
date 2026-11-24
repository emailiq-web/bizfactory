import { useEffect, useState } from "react";
import { m } from "framer-motion";
import { Sparkles, Clock, Zap } from "lucide-react";

function getTimeLeft(target: string): { days: number; hours: number; minutes: number; seconds: number } | null {
  const targetTime = new Date(target + ":00").getTime();
  const diff = targetTime - Date.now();
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

function AnimatedDigit({ value }: { value: number }) {
  return (
    <div className="relative h-[1em] w-[1.2em] overflow-hidden">
      <m.span
        key={value}
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="absolute inset-0 flex items-center justify-center"
      >
        {String(value).padStart(2, "0")}
      </m.span>
    </div>
  );
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex items-center justify-center bg-foreground/5 backdrop-blur-sm border border-foreground/10 rounded-xl px-4 py-3 md:px-6 md:py-5 min-w-[80px] md:min-w-[100px] shadow-sm overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <span className="font-mono text-4xl md:text-5xl lg:text-6xl font-medium tracking-tight text-foreground">
          <AnimatedDigit value={value} />
        </span>
      </div>
      <span className="text-[10px] md:text-xs font-medium uppercase tracking-[0.2em] text-foreground/60">{label}</span>
    </div>
  );
}

interface OpeningCountdownProps {
  targetDate: string;
  message?: string;
  onExpired?: () => void;
  onDismiss?: () => void;
}

export function OpeningCountdown({ targetDate, message, onExpired }: OpeningCountdownProps) {
  const [time, setTime] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(
    () => getTimeLeft(targetDate)
  );

  useEffect(() => {
    const interval = setInterval(() => {
      const t = getTimeLeft(targetDate);
      setTime(t);
      if (!t && onExpired) onExpired();
    }, 1000);
    return () => clearInterval(interval);
  }, [targetDate, onExpired]);

  if (!time) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Sparkles className="w-10 h-10 text-emerald-400" />
          </div>
          <h1 className="font-grotesk text-4xl font-bold text-foreground mb-3">C'est ouvert !</h1>
          <p className="text-foreground/50">{message || "Le site est maintenant accessible."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="absolute w-[800px] h-[600px] bg-sky-500/5 rounded-full blur-3xl -top-1/2 -left-1/4" />
        <div className="absolute w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-3xl bottom-0 right-0" />
      </div>

      <div className="relative w-full max-w-4xl mx-auto">
        <m.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="relative rounded-3xl border border-foreground/10 bg-foreground/[0.03] backdrop-blur-xl p-8 md:p-16 flex flex-col items-center gap-8 md:gap-12 text-center shadow-2xl overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent pointer-events-none" />

          <div className="flex flex-col items-center gap-4 relative z-10">
            <m.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.3 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/20 text-xs font-medium text-sky-300"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>Nouvelle ouverture imminente</span>
            </m.div>

            <div className="flex items-center justify-center gap-2 mb-1">
              <div className="w-10 h-10 gradient-primary rounded-xl flex items-center justify-center">
                <Zap className="w-5 h-5 text-foreground" />
              </div>
              <span className="font-grotesk font-bold text-2xl text-foreground">BizFactory</span>
            </div>

            <h2 className="text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight text-balance text-foreground font-grotesk">
              {message || "Nous ouvrons bientôt !"}
            </h2>

            <p className="text-foreground/50 text-base md:text-lg max-w-xl leading-relaxed">
              Le site rouvre dans
            </p>
          </div>

          <div className="flex items-center gap-2 md:gap-4 relative z-10 flex-wrap justify-center">
            {time.days > 0 && (
              <>
                <TimeUnit value={time.days} label="Jours" />
                <div className="flex flex-col items-center justify-center pb-6">
                  <span className="text-2xl md:text-4xl font-light text-foreground/50 animate-pulse">:</span>
                </div>
              </>
            )}
            <TimeUnit value={time.hours} label="Heures" />
            <div className="flex flex-col items-center justify-center pb-6">
              <span className="text-2xl md:text-4xl font-light text-foreground/50 animate-pulse">:</span>
            </div>
            <TimeUnit value={time.minutes} label="Minutes" />
            <div className="flex flex-col items-center justify-center pb-6">
              <span className="text-2xl md:text-4xl font-light text-foreground/50 animate-pulse">:</span>
            </div>
            <TimeUnit value={time.seconds} label="Secondes" />
          </div>

          <m.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.3 }}
            className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto relative z-10"
          >
            <button
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-sky-500 text-foreground font-medium hover:bg-sky-400 transition-all hover:scale-105 active:scale-95 shadow-lg shadow-sky-500/20"
            >
              <Clock className="w-4 h-4" />
              <span>Vérifier le statut</span>
            </button>
          </m.div>

          <p className="text-xs text-foreground/20 relative z-10">
            Fuseau horaire : Paris (UTC+1/UTC+2)
          </p>
        </m.div>
      </div>
    </div>
  );
}
