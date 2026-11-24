import { useEffect, useRef, useState } from "react";

function parseValue(raw: string): { prefix: string; num: number; suffix: string; decimals: number } {
  const match = raw.match(/^(\D*)([\d,.]+)(.*)$/);
  if (!match) return { prefix: "", num: 0, suffix: "", decimals: 0 };
  const numStr = match[2].replace(/,/g, "");
  const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
  return {
    prefix: match[1],
    num: parseFloat(numStr) || 0,
    suffix: match[3],
    decimals,
  };
}

export function AnimatedCounter({ value, duration = 1500 }: { value: string; duration?: number }) {
  const [display, setDisplay] = useState("0");
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          const { prefix, num, suffix, decimals } = parseValue(value);
          const start = performance.now();
          const frame = (now: number) => {
            const t = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - t, 3);
            const current = Math.round(eased * num * (decimals ? Math.pow(10, decimals) : 1)) / (decimals ? Math.pow(10, decimals) : 1);
            setDisplay(`${prefix}${current.toLocaleString("fr-FR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`);
            if (t < 1) requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }
      },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [value, duration]);

  return <span ref={ref}>{display}</span>;
}