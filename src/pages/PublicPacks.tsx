import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Package, ShoppingBag, Check, Star, ArrowRight, Sparkles } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { useCurrentUser } from "../lib/queries";
import { LIFETIME_PACKS } from "../lib/plans";
import { useTranslation } from "../lib/i18n";
import "./PublicPacks.css";

const PACK_IDS = ["pack_fashion", "pack_tech", "pack_wellness", "pack_home"] as const;

const PACK_META: Record<string, { emoji: string; rating: string }> = {
  pack_fashion: { emoji: "🔥", rating: "4.9" },
  pack_tech: { emoji: "⚡", rating: "4.8" },
  pack_wellness: { emoji: "💚", rating: "4.7" },
  pack_home: { emoji: "🏠", rating: "4.9" },
};

export default function PublicPacks() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();

  // Prix et volume : une seule source de vérité (lib/plans.ts), pas de copie locale.
  const packs = PACK_IDS.map((id) => {
    const key = id.replace("pack_", "");
    const meta = PACK_META[id] ?? { emoji: "📦", rating: "4.8" };
    const catalog = LIFETIME_PACKS.find((c) => c.id === id);
    const base = {
      id,
      ...meta,
      name: t(`packs.name_${key}`),
      badge: t(`packs.badge_${key}`),
      niche: t(`packs.niche_${key}`),
      desc: t(`packs.desc_${key}`),
      features: [0, 1, 2, 3, 4, 5].map((i) => t(`packs.feature_${key}_${i}`)),
    };
    return catalog
      ? { ...base, price: catalog.price, products: catalog.products }
      : { ...base, price: 0, products: 0 };
  });

  const handleBuy = (pack: (typeof packs)[number]) => {
    navigate(`/plan-checkout/${pack.id}`);
  };

  return (
    <div className="bf-packs">
      <Navbar />
      <main className="wrap" id="main-content">
        <m.header
          className="hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="eyebrow">
            <Sparkles aria-hidden="true" />
            {t("packs.prebuilt_catalogs")}
          </span>
          <h1>
            {t("packs.boost_title")} <span className="purple">{t("packs.pro_packs")}</span>
          </h1>
          <p>{t("packs.subtitle")}</p>
          <div className="hero-meta" aria-label="Informations packs">
            <span className="meta-pill">
              <Package aria-hidden="true" /> {t("packs.lifetime")}
            </span>
            <span className="meta-pill">
              <Check aria-hidden="true" /> {t("packs.products")}
            </span>
          </div>
        </m.header>

        <section className="grid" aria-label="Packs disponibles">
          {packs.map((pack, i) => (
            <m.article
              key={pack.id}
              className={`pack-card ${i === 0 ? "featured" : ""}`.trim()}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.06 }}
            >
              <div className="card-top">
                <div>
                  <div className="pack-name">
                    <span className="pack-icon" aria-hidden="true">{pack.emoji}</span>
                    <h2>{pack.name}</h2>
                    <span className="pack-badge">{pack.badge}</span>
                  </div>
                  <div className="niche">{pack.niche}</div>
                </div>
                <div className="rating" aria-label={`Note ${pack.rating} sur 5`}>
                  <Star aria-hidden="true" />
                  {pack.rating}
                </div>
              </div>

              <p className="desc">{pack.desc}</p>

              <div className="price-row">
                <div className="price">
                  <strong>{pack.price} €</strong>
                  <span className="once">{t("packs.lifetime")}</span>
                </div>
                <div className="products">
                  <Package aria-hidden="true" />
                  <span>{pack.products} {t("packs.products")}</span>
                </div>
              </div>

              <ul className="features">
                {pack.features.map((f) => (
                  <li key={f}>
                    <Check aria-hidden="true" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button type="button" className="buy" onClick={() => handleBuy(pack)}>
                <ShoppingBag aria-hidden="true" />
                {t("packs.buy_now")}
              </button>
            </m.article>
          ))}
        </section>

        {user && (
          <m.div
            className="purchases"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25 }}
          >
            <button type="button" onClick={() => navigate("/profile")}>
              {t("packs.view_purchases")} <ArrowRight aria-hidden="true" />
            </button>
          </m.div>
        )}

        <p className="foot">
          {t("packs.prebuilt_catalogs")} - {t("packs.lifetime")}.
        </p>
      </main>
      <Footer />
    </div>
  );
}
