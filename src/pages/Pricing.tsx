import { useEffect, useRef, useState } from "react";
import { m } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, ShoppingBag, Sparkles, TrendingUp } from "lucide-react";
import NumberFlow from "@number-flow/react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { useTranslation } from "../lib/i18n";
import { SUBSCRIPTION_PLANS, LIFETIME_PACKS } from "../lib/plans";
import { useAuth } from "../context/AuthContext";
import { data as base44 } from "../lib/data/index";
import { formatPrice } from "../lib/utils";
import {
  EARLY_ACCESS_STATUS_EVENT,
  hasEarlyAccess,
  planPriceFor,
  refreshEarlyAccessStatus,
} from "../lib/earlyAccess";
import "./Pricing.css";

const plans = SUBSCRIPTION_PLANS;
const lifetimePacks = LIFETIME_PACKS;

export default function Pricing() {
  const pricingRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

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
    <div className="bf-pricing">
      <Navbar />
      <main className="wrap" id="main-content" ref={pricingRef}>
        {searchParams.get("checkout") === "subscription_pending" && (
          <div className="notice" role="status">
            Si vous venez de terminer votre paiement Stripe, l’activation de l’abonnement est en cours de confirmation. Consultez votre tableau de bord dans quelques instants et évitez de repayer.
          </div>
        )}

        <m.header
          className="hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="eyebrow">
            <Sparkles aria-hidden="true" />
            Tarifs &amp; offres
          </span>
          <h1>{t("pricing.title")}</h1>
          <p>{t("pricing.subtitle")}</p>
          <div className="pill-row" aria-label="Informations tarifaires">
            <span className="meta-pill">Facturation mensuelle — sans engagement</span>
            {earlyAccessActive ? (
              <span className="meta-pill active">
                Accès anticipé actif : -60 % sur les abonnements mensuels.
              </span>
            ) : (
              <button
                type="button"
                className="meta-pill link"
                onClick={() => navigate("/acces-anticipe")}
              >
                Accès anticipé : 35 € une fois, puis -60 % sur les abonnements mensuels.
              </button>
            )}
          </div>
        </m.header>

        <section className="plans" aria-label="Abonnements">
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
            const popular = plan.badge === "Popular";
            return (
              <m.article
                key={plan.id}
                className={`card ${popular ? "popular" : ""}`.trim()}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.06 }}
              >
                {plan.badge && <span className="card-badge">{badgeLabel(plan.badge)}</span>}
                <div className="card-head">
                  <div className="icon"><Icon aria-hidden="true" /></div>
                  <h3>{plan.id === "free" ? plan.name : t(`pricing.plan_${plan.id}_name`)}</h3>
                  <div className="price">
                    <strong>
                      {plan.id === "free"
                        ? "€0"
                        : <>€<NumberFlow value={price} className="inline-flow" /></>}
                    </strong>
                    <span className="per">{t("pricing.per_month")}</span>
                  </div>
                  {discounted && (
                    <div className="old-price">
                      <s>€{originalPrice}</s>
                      <span className="discount">-60 %</span>
                    </div>
                  )}
                  <p className="desc">{t(`pricing.plan_${plan.id}_desc`) || plan.desc}</p>
                </div>
                <ul className="features">
                  {plan.features.map((feature, featureIndex) => (
                    <li key={featureIndex}>
                      <Check aria-hidden="true" />
                      <span>{t(`pricing.plan_${plan.id}_feat_${featureIndex}`) || feature}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className={`cta ${popular ? "primary" : ""}`.trim()}
                  onClick={() =>
                    plan.id === "free"
                      ? navigate(authUser ? "/dashboard" : "/register?next=%2Fdashboard")
                      : navigate(`/plan-checkout/${plan.id}`)
                  }
                >
                  {plan.id === "free"
                    ? t("pricing.start_free")
                    : popular
                      ? t("pricing.start_trial")
                      : t("pricing.get_started")}
                </button>
              </m.article>
            );
          })}
        </section>

        <section className="section" aria-labelledby="ressel-elite-title">
          <m.div
            className="section-head"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
          >
            <h2 id="ressel-elite-title">Ressel Elite — offre en préparation</h2>
            <p>Le tarif, le périmètre de l’offre et les intégrations ne sont pas encore finalisés.</p>
          </m.div>
          <m.div
            className="single card"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
          >
            <div className="card-head">
              <span className="coming">En préparation</span>
              <div className="icon"><TrendingUp aria-hidden="true" /></div>
              <h3>Ressel Elite</h3>
              <p className="soft-text">Tarif en cours de finalisation</p>
            </div>
            <p className="soft-text">
              Certaines fonctions IA, synchronisations de plateformes et outils de gestion sont encore en préparation. Leur disponibilité sera précisée avant l’ouverture de l’offre.
            </p>
            <p className="soft-text">
              Les nouvelles souscriptions à Ressel Elite sont actuellement fermées.
            </p>
          </m.div>
        </section>

        <section className="section" aria-labelledby="packs-title">
          <m.div
            className="section-head"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
          >
            <h2 id="packs-title">{t("pricing.packs_title")}</h2>
            <p>{t("pricing.packs_subtitle")}</p>
          </m.div>
          <div className="packs">
            {lifetimePacks.map((pack, i) => (
              <m.article
                key={pack.id}
                className="card pack-card"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <div className="card-head">
                  <span className="card-badge">{pack.badge}</span>
                  <h3>{pack.name}</h3>
                </div>
                <p className="desc">{pack.desc}</p>
                <div className="price"><strong>{formatPrice(pack.price)}</strong></div>
                <div className="pack-meta">
                  <span>{pack.products} {t("pricing.products")}</span>
                  <span>{t("pricing.lifetime_access")}</span>
                  <span>{pack.niche}</span>
                </div>
                <button
                  type="button"
                  className="cta"
                  onClick={() => navigate(`/plan-checkout/${pack.id}`)}
                >
                  {t("pricing.buy_now")} <ShoppingBag aria-hidden="true" />
                </button>
              </m.article>
            ))}
          </div>
        </section>

        <m.section
          className="section single"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
        >
          <div className="card" style={{ textAlign: "center" }}>
            <h3>{t("pricing.need_help")}</h3>
            <p className="soft-text">{t("pricing.compare_desc")}</p>
            <button type="button" className="cta" onClick={() => navigate("/compare-packs")}>
              {t("pricing.compare_packs")}
            </button>
          </div>
        </m.section>
      </main>
      <Footer />
    </div>
  );
}
