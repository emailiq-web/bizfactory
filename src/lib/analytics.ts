const PLAUSIBLE_DOMAIN = import.meta.env.VITE_PLAUSIBLE_DOMAIN || "";
const PLAUSIBLE_SCRIPT = import.meta.env.VITE_PLAUSIBLE_SCRIPT || "https://plausible.io/js/script.js";

export function initAnalytics() {
  if (!PLAUSIBLE_DOMAIN) return;

  const existing = document.querySelector('script[data-domain]');
  if (existing) return;

  const script = document.createElement("script");
  script.defer = true;
  script.dataset.domain = PLAUSIBLE_DOMAIN;
  script.src = PLAUSIBLE_SCRIPT;
  document.head.appendChild(script);
}

export function trackEvent(name: string, props?: Record<string, string | number>) {
  if (typeof window === "undefined") return;
  const plausible = (window as any).plausible;
  if (plausible) {
    plausible(name, props ? { props } : undefined);
  }
}
