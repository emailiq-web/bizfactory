import { useState, useRef, useEffect } from "react";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ShoppingBag, Check, TrendingUp } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Card, CardHeader, CardContent } from "../components/ui/card";
import { Sparkles } from "../components/ui/sparkles";
import { GlowCard } from "../components/ui/spotlight-card";
import { cn, formatPrice } from "../lib/utils";
import NumberFlow from "@number-flow/react";
import { useTranslation } from "../lib/i18n";
import { SUBSCRIPTION_PLANS, LIFETIME_PACKS } from "../lib/plans";
import { useAuth } from "../context/AuthContext";
import { data as base44 } from "../lib/data/index";
import {
  EARLY_ACCESS_STATUS_EVENT,
  hasEarlyAccess,
  planPriceFor,
  refreshEarlyAccessStatus,
} from "../lib/earlyAccess";

const plans = SUBSCRIPTION_PLANS;
const lifetimePacks = LIFETIME_PACKS;

export default function Pricing() {
  const pricingRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();

  const { t } = useTranslation();
  const { user: authUser } = useAuth();
  const localUser = base44.auth.getCurrentUser();
  const userId = authUser?.id || localUser?.id;
  const [, setStatusVersion] = useState(0);
  const earlyAccessActive = hasEarlyAccess(userId);
  const badgeLabel = (badge?: string) => {
    const key = badge === "Popular" ? "pricing.badge_popular"
      : badge === "Best Value" ? "pricing.badge_best_value"
      : badge === "Premium" ? "pricing.badge_premium"
      : "";
    return (key && t(key)) || badge;
  };

  // Tarif et remise reflètent la source de vérité serveur, y compris après un
  // paiement confirmé ou un retour Stripe survenu pendant cette session.
  useEffect(() => {
    const sync = () => setStatusVersion((value) => value + 1);
    window.addEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
    return () => window.removeEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
  }, []);
  useEffect(() => {
    if (userId) void refreshEarlyAccessStatus(userId);
  }, [userId]);

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <Navbar />
      <main ref={pricingRef} className="relative pt-24 pb-20">
        {/* Animated background */}
        <div className="absolute top-0 h-96 w-screen overflow-hidden [mask-image:radial-gradient(closest-side_at_50%_50%,white,transparent)] pointer-events-none">
          <div
            className="absolute bottom-0 left-0 right-0 top-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgb(var(--foreground-rgb) / 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgb(var(--foreground-rgb) / 0.04) 1px, transparent 1px)",
              backgroundSize: "70px 80px",
            }}
          />
          <Sparkles
            density={1800}
            speed={1}
            color="currentColor"
            className="absolute inset-x-0 bottom-0 h-full w-full text-foreground/10 [mask-image:radial-gradient(closest-side_at_50%_50%,white,transparent_85%)]"
            options={{ particles: { move: { direction: "bottom" } } }}
          />
        </div>

        {/* Blue glow orbs */}
        <div className="absolute left-0 top-[-114px] w-full h-[113.625vh] pointer-events-none overflow-hidden">
          <div className="absolute left-[-568px] right-[-568px] top-0 h-[2053px] rounded-full" style={{ border: "200px solid rgb(var(--foreground-rgb) / 0.03)", filter: "blur(92px)" }} />
          <div className="absolute left-[-568px] right-[-568px] top-0 h-[2053px] rounded-full" style={{ border: "200px solid rgb(var(--foreground-rgb) / 0.03)", filter: "blur(92px)" }} />
        </div>

        {/* Heading */}
        <article className="text-center mb-6 pt-32 max-w-3xl mx-auto space-y-4 relative z-10">
          <h2 className="text-4xl md:text-5xl font-bold text-foreground font-grotesk">
            {t("pricing.title")}
          </h2>
          <p className="text-foreground/70 max-w-xl mx-auto">
            {t("pricing.subtitle")}
          </p>
          <div className="pt-2">
            <span className="inline-flex items-center rounded-full border border-foreground/10 bg-foreground/[0.04] px-4 py-1.5 text-xs text-foreground/70">
              Facturation mensuelle — sans engagement
            </span>
          </div>
          <div className="pt-3 text-sm">
            {earlyAccessActive ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-emerald-700 dark:text-emerald-300">
                Accès anticipé actif : -60 % sur les abonnements mensuels.
              </span>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/acces-anticipe")}
                className="text-foreground/70 underline decoration-foreground/30 underline-offset-4 hover:text-foreground"
              >
                Accès anticipé : 35 € une fois, puis -60 % sur les abonnements mensuels.
              </button>
            )}
          </div>
        </article>

        {/* Plans grid */}
        <div className="relative z-10 grid md:grid-cols-2 lg:grid-cols-4 max-w-6xl gap-4 py-6 mx-auto px-4">
          {plans.map((plan, index) => {
            const Icon = plan.icon;
            const originalPrice = plan.monthly;
            const discounted = earlyAccessActive && plan.monthly > 0;
            const price = planPriceFor(
              plan.monthly,
              plan.yearly,
              false,
              earlyAccessActive,
            );
            const glowColor = index === 0 ? 'green' : index === 1 ? 'blue' : index === 2 ? 'purple' : 'orange';
            return (
              <m.div
                key={plan.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="h-full"
              >
                <GlowCard
                  glowColor={glowColor}
                  customSize
                  className={cn(
                    "flex flex-col w-full h-full",
                    plan.badge === "Popular" && "z-20"
                  )}
                >
                  {plan.id === "free" ? (
                    <div className="flex flex-col h-full p-5">
                      <div className="text-left mb-4">
                        {plan.badge && (
                          <div className="mb-2">
                            <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-foreground/5 text-foreground/70 border border-foreground/10">{badgeLabel(plan.badge)}</span>
                          </div>
                        )}
                        <h3 className="text-2xl font-grotesk font-semibold text-foreground mb-2">{plan.name}</h3>
                          <div className="flex items-baseline gap-1 mb-1">
                            <span className="text-4xl font-semibold text-foreground">€0</span>
                            <span className="text-sm text-foreground/70">{t("pricing.per_month")}</span>
                          </div>
                        <p className="text-sm text-foreground/70 mt-1 leading-relaxed">{t(`pricing.plan_${plan.id}_desc`) || plan.desc}</p>
                      </div>
                      <div className="pt-0 flex-1 flex flex-col">
                        <Button onClick={() => navigate("/plan-checkout/free")} className="w-full mb-4 py-2.5 px-4 text-sm rounded-xl bg-foreground/[0.04] hover:bg-foreground/10 text-foreground/80 hover:text-foreground border border-sky-500/30 hover:border-sky-500/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-all">
                          {t("pricing.start_free")}
                        </Button>
                        <div className="space-y-3 pt-4 border-t border-foreground/[0.06] flex-1">
                          <ul className="space-y-2.5">
                            {plan.features.map((feature, featureIndex) => (
                              <li key={featureIndex} className="flex items-start gap-2.5">
                                <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400/70 mt-0.5 shrink-0" />
                                <span className="text-sm text-foreground/70">{t(`pricing.plan_${plan.id}_feat_${featureIndex}`) || feature}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col h-full p-5">
                      <div className="text-left mb-4">
                        {plan.badge && (
                          <div className="mb-2">
                            <Badge className="bg-foreground/10 text-foreground/80 border-foreground/20 hover:bg-foreground/10">{badgeLabel(plan.badge)}</Badge>
                          </div>
                        )}
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-10 h-10 rounded-lg bg-foreground/5 border border-foreground/10 flex items-center justify-center">
                            <Icon className="w-5 h-5 text-foreground/70" />
                          </div>
                          <h3 className="text-2xl font-grotesk font-semibold text-foreground">{t(`pricing.plan_${plan.id}_name`)}</h3>
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-4xl font-semibold text-foreground">
                            €<NumberFlow value={price} className="text-4xl font-semibold" />
                          </span>
                          <span className="text-foreground/70">{t("pricing.per_month")}</span>
                        </div>
                        {discounted && (
                          <div className="flex items-center gap-2 pt-1">
                            <span className="text-sm text-foreground/70 line-through">€{originalPrice}</span>
                            <Badge className="border-emerald-400/25 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/10">-60 %</Badge>
                          </div>
                        )}
                        <p className="text-sm text-foreground/70 mt-1">{t(`pricing.plan_${plan.id}_desc`) || plan.desc}</p>
                      </div>
                      <div className="pt-0 flex-1 flex flex-col">
                        <Button onClick={() => navigate(`/plan-checkout/${plan.id}`)} className={cn("w-full mb-4 py-2.5 px-4 text-sm rounded-xl", plan.badge === "Popular" ? "bg-foreground/10 hover:bg-foreground/15 text-foreground border border-foreground/20 shadow-lg" : "bg-foreground/[0.04] hover:bg-foreground/10 text-foreground border border-foreground/10")}>
                          {plan.badge === "Popular" ? t("pricing.start_trial") : t("pricing.get_started")}
                        </Button>
                        <div className="space-y-3 pt-4 border-t border-foreground/10 flex-1">
                          <ul className="space-y-2.5">
                            {plan.features.map((feature, featureIndex) => (
                              <li key={featureIndex} className="flex items-start gap-2.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-foreground/30 mt-2 shrink-0" />
                                <span className="text-sm text-foreground/70">{t(`pricing.plan_${plan.id}_feat_${featureIndex}`) || feature}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </GlowCard>
              </m.div>
            );
          })}
        </div>

        {/* Ressel Plan */}
        <div className="max-w-6xl mx-auto px-4 mt-20 relative z-10">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-center mb-10"
          >
            <h2 className="font-grotesk text-3xl md:text-4xl font-bold mb-4 text-foreground">
              Ressel Elite — Revente IA
            </h2>
            <p className="text-foreground/70 max-w-xl mx-auto">
              L'abonnement tout-en-un pour les revendeurs : IA, dashboard complet, multi-plateformes
            </p>
          </m.div>
          <m.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="max-w-md mx-auto"
          >
            <GlowCard glowColor="green" customSize className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-foreground" />
                </div>
                <div>
                  <h3 className="text-xl font-grotesk font-semibold text-foreground">Ressel Elite</h3>
                  <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">TOUT INCLUS</span>
                </div>
              </div>
              <div className="mb-4">
                <span className="text-lg font-semibold text-foreground">Tarif en cours de finalisation</span>
              </div>
              <ul className="space-y-2.5 mb-6">
                {[
                  "Dashboard revente complet",
                  "Product Finder IA",
                  "Estimateur photo IA",
                  "Pricing Dynamique IA",
                  "Analyse concurrents",
                  "Prévisions de stock IA",
                  "Multi-plateformes illimité",
                  "Rapports fiscaux & export",
                  "Support prioritaire",
                ].map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Check className="w-3.5 h-3.5 text-emerald-400/70 mt-0.5 shrink-0" />
                    <span className="text-sm text-foreground/70">{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                disabled
                className="w-full py-2.5 text-sm rounded-xl bg-foreground/[0.04] text-foreground/50 border border-foreground/10"
              >
                Paiement indisponible
              </Button>
              <p className="text-xs text-foreground/60 mt-2 text-center">
                Aucun tarif Ressel Elite dédié n'est câblé dans Stripe : aucun montant ne sera facturé.
              </p>
            </GlowCard>
          </m.div>
        </div>

        {/* Lifetime Packs */}
        <div className="max-w-6xl mx-auto px-4 mt-20 relative z-10">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h2 className="font-grotesk text-3xl md:text-4xl font-bold mb-4 text-foreground">
              {t("pricing.packs_title")}
            </h2>
            <p className="text-foreground/70 max-w-xl mx-auto">
              {t("pricing.packs_subtitle")}
            </p>
          </m.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {lifetimePacks.map((pack, i) => (
              <m.div
                key={pack.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="text-center border-foreground/10 bg-gradient-to-r from-neutral-900/80 via-neutral-800/80 to-neutral-900/80 h-full">
                  <CardHeader>
                    <Badge className="bg-foreground/10 text-foreground/80 border-foreground/20 hover:bg-foreground/10 mb-2">{pack.badge}</Badge>
                    <h3 className="font-grotesk font-semibold text-lg text-foreground">{pack.name}</h3>
                    <p className="text-xs text-foreground/70">{pack.niche}</p>
                    <p className="text-xs text-foreground/70 mt-1">{pack.desc}</p>
                    <div className="text-3xl font-bold text-foreground mt-2">
                      {formatPrice(pack.price)}
                    </div>
                    <p className="text-xs text-foreground/70">{pack.products} {t("pricing.products")}</p>
                    <p className="text-xs text-foreground/70 mt-1">{t("pricing.lifetime_access")}</p>
                  </CardHeader>
                  <CardContent>
                    <Button
                      size="sm"
                      className="w-full bg-foreground/[0.04] hover:bg-foreground/10 text-foreground border border-foreground/10"
                      onClick={() => navigate(`/plan-checkout/${pack.id}`)}
                    >
                      {t("pricing.buy_now")} <ShoppingBag className="w-3 h-3 ml-1" />
                    </Button>
                  </CardContent>
                </Card>
              </m.div>
            ))}
          </div>
        </div>

        {/* Compare link */}
        <m.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          className="max-w-3xl mx-auto mt-16 px-4 text-center relative z-10"
        >
          <Card className="border-foreground/10 bg-gradient-to-r from-neutral-900/80 via-neutral-800/80 to-neutral-900/80">
            <CardHeader>
              <h3 className="font-grotesk font-semibold text-lg text-foreground mb-2">{t("pricing.need_help")}</h3>
              <p className="text-sm text-foreground/70 mb-4">{t("pricing.compare_desc")}</p>
              <Button
                variant="outline"
                className="bg-foreground/[0.04] hover:bg-foreground/10 text-foreground border border-foreground/10"
                onClick={() => navigate("/compare-packs")}
              >
                {t("pricing.compare_packs")}
              </Button>
            </CardHeader>
          </Card>
        </m.div>
      </main>
      <Footer />
    </div>
  );
}
