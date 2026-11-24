import { useRef, useEffect, type ReactNode } from "react";

interface StaggerContainerProps {
  children: ReactNode[];
  className?: string;
  staggerMs?: number;
}

export function StaggerContainer({ children, className, staggerMs = 50 }: StaggerContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const items = el.children;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          Array.from(items).forEach((item, i) => {
            (item as HTMLElement).style.animationDelay = `${i * staggerMs}ms`;
            (item as HTMLElement).classList.add("stagger-item");
          });
          obs.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [staggerMs]);

  return <div ref={containerRef} className={className}>{children}</div>;
}