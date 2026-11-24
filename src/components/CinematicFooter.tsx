import * as React from "react";
import { useRef } from "react";
import { m, useScroll, useTransform, useMotionValue, useSpring } from "framer-motion";
import { Zap, Mail } from "lucide-react";
import { cn } from "../lib/utils";

type MagneticButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    as?: React.ElementType;
  };

const MagneticButton = React.forwardRef<HTMLElement, MagneticButtonProps>(
  ({ className, children, as: Component = "button", ...props }, forwardedRef) => {
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const scale = useMotionValue(1);

    const springX = useSpring(x, { stiffness: 200, damping: 20 });
    const springY = useSpring(y, { stiffness: 200, damping: 20 });
    const springScale = useSpring(scale, { stiffness: 200, damping: 20 });

    const handleMouseMove = (e: React.MouseEvent) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const h = rect.width / 2;
      const w = rect.height / 2;
      const mx = e.clientX - rect.left - h;
      const my = e.clientY - rect.top - w;
      x.set(mx * 0.3);
      y.set(my * 0.3);
      scale.set(1.03);
    };

    const handleMouseLeave = () => {
      x.set(0);
      y.set(0);
      scale.set(1);
    };

    return (
      <m.div
        ref={forwardedRef as any}
        style={{ x: springX, y: springY, scale: springScale }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={cn("cursor-pointer", className)}
      >
        <Component {...(props as any)}>{children}</Component>
      </m.div>
    );
  }
);
MagneticButton.displayName = "MagneticButton";

const MarqueeItem = () => (
  <div className="flex items-center space-x-12 px-6">
    <span>AI Store Generator</span> <span className="text-primary/60">✦</span>
    <span>Smart Analytics</span> <span className="text-secondary/60">✦</span>
    <span>AI Marketing</span> <span className="text-primary/60">✦</span>
    <span>Product Packs</span> <span className="text-secondary/60">✦</span>
    <span>Multi-Store</span> <span className="text-primary/60">✦</span>
  </div>
);

export function CinematicFooter() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ["start end", "end end"],
  });

  const giantTextY = useTransform(scrollYProgress, [0, 1], ["10vh", "0vh"]);
  const giantTextScale = useTransform(scrollYProgress, [0, 1], [0.8, 1]);
  const giantTextOpacity = useTransform(scrollYProgress, [0, 1], [0, 1]);

  const contentY = useTransform(scrollYProgress, [0, 0.5], [50, 0]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.5], [0, 1]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div
      ref={wrapperRef}
      className="relative h-screen w-full cinematic-footer-wrapper"
      style={{ clipPath: "polygon(0% 0, 100% 0%, 100% 100%, 0 100%)" }}
    >
      <footer className="fixed bottom-0 left-0 flex h-screen w-full flex-col justify-between overflow-hidden bg-background text-foreground">
        <div className="footer-aurora absolute left-1/2 top-1/2 h-[60vh] w-[80vw] -translate-x-1/2 -translate-y-1/2 animate-footer-breathe rounded-[50%] blur-[80px] pointer-events-none z-0" />
        <div className="footer-bg-grid absolute inset-0 z-0 pointer-events-none" />

        <m.div
          className="footer-giant-bg-text absolute -bottom-[5vh] left-1/2 -translate-x-1/2 whitespace-nowrap z-0 pointer-events-none select-none"
          style={{ y: giantTextY, scale: giantTextScale, opacity: giantTextOpacity }}
        >
          BIZFACTORY
        </m.div>

        <div className="absolute top-12 left-0 w-full overflow-hidden border-y border-border/50 bg-background/60 backdrop-blur-md py-4 z-10 -rotate-2 scale-110 shadow-2xl">
          <div className="flex w-max animate-footer-scroll-marquee text-xs md:text-sm font-bold tracking-[0.3em] text-muted-foreground uppercase">
            <MarqueeItem />
            <MarqueeItem />
          </div>
        </div>

        <m.div
          className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 mt-20 w-full max-w-5xl mx-auto"
          style={{ y: contentY, opacity: contentOpacity }}
        >
          <h2 className="text-5xl md:text-8xl font-black footer-text-glow tracking-tighter mb-12 text-center">
            Ready to begin?
          </h2>

          <div className="flex flex-col items-center gap-6 w-full">
            <div className="flex flex-wrap justify-center gap-4 w-full">
              <MagneticButton as="a" href="/pricing" className="footer-glass-pill px-10 py-5 rounded-full text-foreground font-bold text-sm md:text-base flex items-center gap-3 group">
                <Zap className="w-5 h-5" />
                Start Free
              </MagneticButton>
              <MagneticButton as="a" href="/contact" className="footer-glass-pill px-10 py-5 rounded-full text-foreground font-bold text-sm md:text-base flex items-center gap-3 group">
                <Mail className="w-5 h-5" />
                Contact Us
              </MagneticButton>
            </div>
            <div className="flex flex-wrap justify-center gap-3 md:gap-6 w-full mt-2">
              <MagneticButton as="a" href="/legal/confidentialite" className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-medium text-xs md:text-sm hover:text-foreground">
                Confidentialité
              </MagneticButton>
              <MagneticButton as="a" href="/legal/cgv" className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-medium text-xs md:text-sm hover:text-foreground">
                CGV
              </MagneticButton>
              <MagneticButton as="a" href="/contact" className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-medium text-xs md:text-sm hover:text-foreground">
                Contact
              </MagneticButton>
            </div>
          </div>
        </m.div>

        <div className="relative z-20 w-full pb-8 px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-muted-foreground text-[10px] md:text-xs font-semibold tracking-widest uppercase order-2 md:order-1">
            &copy; 2026 BizFactory. All rights reserved.
          </div>
          <div className="footer-glass-pill px-6 py-3 rounded-full flex items-center gap-2 order-1 md:order-2 cursor-default border-border/50">
            <span className="text-muted-foreground text-[10px] md:text-xs font-bold uppercase tracking-widest">Crafted with</span>
            <span className="animate-footer-heartbeat text-sm md:text-base text-destructive">&hearts;</span>
            <span className="text-muted-foreground text-[10px] md:text-xs font-bold uppercase tracking-widest">by</span>
            <span className="text-foreground font-black text-xs md:text-sm tracking-normal ml-1">BizFactory</span>
          </div>
          <MagneticButton
            as="button"
            onClick={scrollToTop}
            className="w-12 h-12 rounded-full footer-glass-pill flex items-center justify-center text-muted-foreground hover:text-foreground group order-3"
          >
            <svg className="w-5 h-5 transform group-hover:-translate-y-1.5 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 10l7-7m0 0l7 7m-7-7v18"></path>
            </svg>
          </MagneticButton>
        </div>
      </footer>
    </div>
  );
}