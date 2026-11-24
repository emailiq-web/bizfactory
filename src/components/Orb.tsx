import { useRef, useEffect } from "react";

export function Orb({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    let r = 0;
    const raf = () => {
      r += 0.008;
      el.style.transform = `scale(${1 + 0.05 * Math.sin(r)}) rotate(${r * 20}deg)`;
      rafRef.current = requestAnimationFrame(raf);
    };
    rafRef.current = requestAnimationFrame(raf);
    return () => cancelAnimationFrame(rafRef.current);
  }, [reduced]);

  return (
    <div
      ref={ref}
      className="lp-orb-css"
      aria-hidden="true"
      style={{
        width: "390px",
        height: "390px",
        borderRadius: "50%",
        background: "radial-gradient(circle at 30% 30%, #7933f2, transparent 40%), radial-gradient(circle at 70% 70%, #a674ff, transparent 40%)",
        opacity: 0.75,
        filter: "drop-shadow(0 0 35px rgba(129, 54, 251, 0.4))",
      }}
    />
  );
}
