import { lazy, useCallback } from "react";
import { m } from "framer-motion";
import { ArrowRight, Sparkles, Store, Zap, BarChart3, Shield, Box, PenLine, Wand2, Rocket } from "lucide-react";

import { Navbar } from "../components/Navbar";
import { CinematicFooter } from "../components/CinematicFooter";
import { HeroGeometric } from "../components/HeroGeometric";
import { GradientText } from "../components/GradientText";
import { GlassCard } from "../components/GlassCard";
import { AnimatedCounter } from "../components/AnimatedCounter";
import { ParallaxSection } from "../components/ParallaxSection";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { useAuth } from "../context/AuthContext";
import { LIFETIME_PACKS } from "../lib/plans";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "../lib/i18n";

const GlobeLive = lazy(() => import("../components/GlobeLive").then((m) => ({ default: m.GlobeLive })));

const features = [
  { icon: Sparkles, title: "landing.feature_1_title", desc: "landing.feature_1_desc" },
  { icon: Store, title: "landing.feature_2_title", desc: "landing.feature_2_desc" },
  { icon: Box, title: "landing.feature_3_title", desc: "landing.feature_3_desc" },
  { icon: BarChart3, title: "landing.feature_4_title", desc: "landing.feature_4_desc" },
  { icon: Zap, title: "landing.feature_5_title", desc: "landing.feature_5_desc" },
  { icon: Shield, title: "landing.feature_6_title", desc: "landing.feature_6_desc" },
];

const steps = [
  { icon: PenLine, title: "landing.step_1_title", desc: "landing.step_1_desc" },
  { icon: Wand2, title: "landing.step_2_title", desc: "landing.step_2_desc" },
  { icon: Rocket, title: "landing.step_3_title", desc: "landing.step_3_desc" },
];

const audiences = [
  { icon: Sparkles, name: "landing.audience_1_name", desc: "landing.audience_1_desc" },
  { icon: Store, name: "landing.audience_2_name", desc: "landing.audience_2_desc" },
  { icon: Zap, name: "landing.audience_3_name", desc: "landing.audience_3_desc" },
];

// Chiffres verifiables dans le produit, pas des metriques inventees.
const stats = [
  { value: String(LIFETIME_PACKS.length), label: "landing.fact_packs" },
  { value: String(Math.min(...LIFETIME_PACKS.map((p) => p.products))), label: "landing.fact_products_min" },
  { value: "1", label: "landing.fact_one_click" },
  { value: "0", label: "landing.fact_zero_code" },
];

const badgeKeys = [
  "landing.badge_best_seller",
  "landing.badge_premium",
  "landing.badge_popular",
  "landing.badge_budget_friendly",
];

const badgeVariantMap: Record<string, "default" | "secondary" | "success" | "warning" | "info" | "destructive" | "outline"> = {
  "landing.badge_best_seller": "success",
  "landing.badge_premium": "info",
  "landing.badge_popular": "secondary",
  "landing.badge_budget_friendly": "warning",
};

// Apercu du dashboard : donnees de demonstration, signale comme telles.
const previewMetrics = [
  { label: "landing.metric_active_stores", value: "12" },
  { label: "landing.metric_today_revenue", value: "$4,289" },
  { label: "landing.metric_pending_orders", value: "23" },
  { label: "landing.metric_conversion_rate", value: "3.2%" },
];

const reveal = { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, transition: { duration: 0.35, ease: "easeOut" as const } };

export default function Landing() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { user } = useAuth();

  const handleCTA = useCallback(() => {
    navigate(user ? "/plan-checkout/starter" : "/register");
  }, [navigate, user]);

  const goToLogin = useCallback(() => navigate("/login"), [navigate]);

  const handleBuy = useCallback(() => {
    navigate(user ? "/packs" : "/register");
  }, [navigate, user]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <HeroGeometric onAccess={handleCTA} onSecondary={goToLogin} />

      {/* Faits verifiables */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map((stat, i) => (
            <m.div key={stat.label} {...reveal} transition={{ delay: i * 0.06, ...reveal.transition }} className="text-center glass rounded-xl p-6">
              <div className="text-display font-grotesk font-bold text-gradient mb-1"><AnimatedCounter value={stat.value} /></div>
              <div className="text-sm text-foreground/60">{t(stat.label)}</div>
            </m.div>
          ))}
        </div>
      </section>

      {/* Comment ca marche */}
      <section className="py-20 px-4 section-lazy" id="how">
        <div className="max-w-6xl mx-auto">
          <m.div {...reveal} className="text-center mb-14">
            <h2 className="font-grotesk text-h2 md:text-h3 font-bold mb-4">
              {t("landing.how_lead")} <GradientText>{t("landing.how_accent")}</GradientText>
            </h2>
            <p className="text-foreground/60 max-w-xl mx-auto">{t("landing.how_subtitle")}</p>
          </m.div>
          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="hidden md:block absolute top-9 left-[16%] right-[16%] h-px bg-gradient-to-r from-sky-500/0 via-sky-400/40 to-sky-500/0" />
            {steps.map((step, i) => (
              <m.div key={step.title} {...reveal} transition={{ delay: i * 0.08, ...reveal.transition }} className="relative">
                <div className="flex flex-col items-center text-center px-4">
                  <div className="relative w-16 h-16 mb-5 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-2xl glass" />
                    <step.icon className="relative w-6 h-6 text-sky-300" />
                    <span className="absolute -top-2 -right-1 text-[11px] font-grotesk font-bold text-sky-400 bg-background rounded-full w-5 h-5 flex items-center justify-center border border-sky-500/30">
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="font-grotesk font-semibold text-h3 mb-2">{t(step.title)}</h3>
                  <p className="text-sm text-foreground/60 max-w-xs">{t(step.desc)}</p>
                </div>
              </m.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <ParallaxSection speed={0.08}>
      <section className="py-20 px-4 section-lazy" id="features">
        <div className="max-w-6xl mx-auto">
          <m.div {...reveal} className="text-center mb-16">
            <h2 className="font-grotesk text-h2 font-bold mb-4">
              {t("landing.everything_need")} <GradientText>{t("landing.succeed_online")}</GradientText>
            </h2>
            <p className="text-foreground/60 max-w-2xl mx-auto">{t("landing.hero_subtitle")}</p>
          </m.div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <m.div key={f.title} {...reveal} transition={{ delay: i * 0.04, ...reveal.transition }}>
                <GlassCard className="h-full">
                  <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center mb-4">
                    <f.icon className="w-5 h-5 text-foreground" />
                  </div>
                  <h3 className="font-grotesk font-semibold text-h3 mb-2">{t(f.title)}</h3>
                  <p className="text-sm text-foreground/60">{t(f.desc)}</p>
                </GlassCard>
              </m.div>
            ))}
          </div>
        </div>
      </section>
      </ParallaxSection>

      {/* Apercu du dashboard */}
      <section className="py-20 px-4 section-lazy">
        <div className="max-w-6xl mx-auto flex flex-col lg:flex-row items-center gap-12">
          <m.div initial={{ opacity: 0, x: -16 }} whileInView={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }} className="flex-1">
            <GlobeLive />
          </m.div>
          <m.div initial={{ opacity: 0, x: 16 }} whileInView={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="flex-1 text-center lg:text-left">
            <Badge className="mb-4">{t("landing.live_analytics")}</Badge>
            <h2 className="font-grotesk text-h2 md:text-h3 font-bold mb-4">
              {t("landing.real_time")} <GradientText>{t("landing.sales_intelligence")}</GradientText>
            </h2>
            <p className="text-foreground/60 mb-6">{t("landing.globe_desc")}</p>
            <div className="grid grid-cols-2 gap-4">
              {previewMetrics.map((s) => (
                <div key={s.label} className="glass rounded-lg p-4">
                  <div className="text-lg font-bold text-gradient">{s.value}</div>
                  <div className="text-xs text-foreground/60">{t(s.label)}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-foreground/50 mt-4">{t("landing.demo_note")}</p>
          </m.div>
        </div>
      </section>

      {/* Packs */}
      <section className="py-20 px-4 section-lazy" id="packs">
        <div className="max-w-6xl mx-auto">
          <m.div {...reveal} className="text-center mb-12">
            <h2 className="font-grotesk text-h2 font-bold mb-4">
              {t("landing.packs_lead")} <GradientText>{t("landing.packs_accent")}</GradientText>
            </h2>
            <p className="text-foreground/60 max-w-xl mx-auto">{t("landing.packs_subtitle")}</p>
          </m.div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {LIFETIME_PACKS.map((pack, i) => (
              <m.div key={pack.id} {...reveal}>
                <GlassCard tilt className="text-center h-full">
                  <Badge className="mb-3" variant={badgeVariantMap[badgeKeys[i] ?? "landing.badge_popular"] ?? "secondary"}>
                    {t(badgeKeys[i] ?? "landing.badge_popular")}
                  </Badge>
                  <h3 className="font-grotesk font-semibold text-h3 mb-1">{pack.name}</h3>
                  <p className="text-sm text-foreground/60 mb-2">{pack.niche}</p>
                  <div className="text-3xl font-bold text-gradient mb-2">${pack.price}</div>
                  <p className="text-xs text-foreground/60 mb-4">{pack.products} {t("landing.products_included")}</p>
                  <Button size="sm" className="w-full" onClick={handleBuy}>{t("landing.buy_now")}</Button>
                </GlassCard>
              </m.div>
            ))}
          </div>
        </div>
      </section>

      {/* A qui ca s'adresse */}
      <section className="py-20 px-4 section-lazy">
        <div className="max-w-6xl mx-auto">
          <m.div {...reveal} className="text-center mb-12">
            <h2 className="font-grotesk text-h2 md:text-h3 font-bold mb-4">
              {t("landing.audiences_lead")} <GradientText>{t("landing.audiences_accent")}</GradientText>
            </h2>
            <p className="text-foreground/60 max-w-xl mx-auto">{t("landing.audiences_subtitle")}</p>
          </m.div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {audiences.map((a, i) => (
              <m.div key={a.name} {...reveal} transition={{ delay: i * 0.06, ...reveal.transition }}>
                <GlassCard className="h-full">
                  <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center mb-4">
                    <a.icon className="w-5 h-5 text-sky-300" />
                  </div>
                  <h3 className="font-grotesk font-semibold text-h3 mb-2">{t(a.name)}</h3>
                  <p className="text-sm text-foreground/60">{t(a.desc)}</p>
                </GlassCard>
              </m.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4 section-lazy">
        <m.div initial={{ opacity: 0, scale: 0.97 }} whileInView={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className="max-w-3xl mx-auto text-center glass rounded-2xl p-12">
          <h2 className="font-grotesk text-h2 md:text-h3 font-bold mb-4">
            {t("landing.ready")} <GradientText>{t("landing.ecommerce_empire")}</GradientText> ?
          </h2>
          <p className="text-foreground/60 mb-8 max-w-xl mx-auto">{t("landing.cta_subtitle")}</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button size="lg" className="gap-2" onClick={handleCTA}>
              {t("landing.start_trial")} <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" onClick={goToLogin}>{t("landing.access_dashboard")}</Button>
          </div>
        </m.div>
      </section>

      <CinematicFooter />
    </div>
  );
}
