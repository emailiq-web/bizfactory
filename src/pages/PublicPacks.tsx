import { useTranslation } from "../lib/i18n";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Package, ShoppingBag, Check, Star, ArrowRight, Sparkles } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { GlassCard } from "../components/GlassCard";
import { GradientText } from "../components/GradientText";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { useCurrentUser } from "../lib/queries";
import { LIFETIME_PACKS } from "../lib/plans";

export default function PublicPacks() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();

  const packs = [
    { id: "pack_fashion", emoji: "🔥", name: t("packs.name_fashion"), badge: t("packs.badge_fashion"), niche: t("packs.niche_fashion"), rating: "4.9", desc: t("packs.desc_fashion"), features: [t("packs.feature_fashion_0"), t("packs.feature_fashion_1"), t("packs.feature_fashion_2"), t("packs.feature_fashion_3"), t("packs.feature_fashion_4"), t("packs.feature_fashion_5")] },
    { id: "pack_tech", emoji: "⚡", name: t("packs.name_tech"), badge: t("packs.badge_tech"), niche: t("packs.niche_tech"), rating: "4.8", desc: t("packs.desc_tech"), features: [t("packs.feature_tech_0"), t("packs.feature_tech_1"), t("packs.feature_tech_2"), t("packs.feature_tech_3"), t("packs.feature_tech_4"), t("packs.feature_tech_5")] },
    { id: "pack_wellness", emoji: "💚", name: t("packs.name_wellness"), badge: t("packs.badge_wellness"), niche: t("packs.niche_wellness"), rating: "4.7", desc: t("packs.desc_wellness"), features: [t("packs.feature_wellness_0"), t("packs.feature_wellness_1"), t("packs.feature_wellness_2"), t("packs.feature_wellness_3"), t("packs.feature_wellness_4"), t("packs.feature_wellness_5")] },
    { id: "pack_home", emoji: "🏠", name: t("packs.name_home"), badge: t("packs.badge_home"), niche: t("packs.niche_home"), rating: "4.9", desc: t("packs.desc_home"), features: [t("packs.feature_home_0"), t("packs.feature_home_1"), t("packs.feature_home_2"), t("packs.feature_home_3"), t("packs.feature_home_4"), t("packs.feature_home_5")] },
  ].map((p) => {
    // Prix et volume : unique source de vérité (`lib/plans.ts`), aucune copie locale.
    const catalog = LIFETIME_PACKS.find((c) => c.id === p.id);
    if (!catalog) throw new Error(`Pack inconnu: ${p.id}`);
    return { ...p, price: catalog.price, products: catalog.products };
  });

  // Un pack est un achat Stripe comme les abonnements : le serveur vérifie le
  // paiement puis émet une clé active via issue_payment_license. Aucun achat
  // simulé ni écriture navigateur ne doit se produire ici.
  const handleBuy = (pack: typeof packs[0]) => {
    navigate(`/plan-checkout/${pack.id}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-20 px-4 max-w-6xl mx-auto">
        <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
          <div className="inline-flex items-center gap-2 glass rounded-full px-4 py-2 mb-4">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <span className="text-sm text-foreground/70">{t("packs.prebuilt_catalogs")}</span>
          </div>
          <h1 className="font-grotesk text-4xl md:text-5xl font-bold mb-4">
            {t("packs.boost_title")} <GradientText>{t("packs.pro_packs")}</GradientText>
          </h1>
          <p className="text-foreground/50 max-w-2xl mx-auto">
            {t("packs.subtitle")}
          </p>
        </m.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {packs.map((pack, i) => (
            <m.div key={pack.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
              <GlassCard className="p-6 relative overflow-hidden">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{pack.emoji}</span>
                      <h3 className="font-grotesk text-lg font-semibold">{pack.name}</h3>
                      <Badge>{pack.badge}</Badge>
                    </div>
                    <p className="text-sm text-foreground/50">{pack.niche}</p>
                  </div>
                </div>
                <p className="text-sm text-foreground/60 mb-4">{pack.desc}</p>
                <div className="flex items-center gap-4 mb-4">
                  <div>
                    <span className="text-2xl font-bold text-gradient">{pack.price} €</span>
                    <span className="text-xs text-emerald-400 ml-2">{t("packs.lifetime")}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-foreground/50">
                    <Package className="w-3 h-3" /> {pack.products} {t("packs.products")}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-amber-400">
                    <Star className="w-3 h-3 fill-amber-400" /> {pack.rating}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-5">
                  {pack.features.map((f) => (
                    <div key={f} className="flex items-center gap-1.5 text-xs text-foreground/50">
                      <Check className="w-3 h-3 text-sky-400 shrink-0" /> {f}
                    </div>
                  ))}
                </div>
                <Button className="w-full gap-2" size="lg" onClick={() => handleBuy(pack)}>
                  <ShoppingBag className="w-4 h-4" /> {t("packs.buy_now")}
                </Button>
              </GlassCard>
            </m.div>
          ))}
        </div>

        {user && (
          <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 text-center">
            <Button variant="outline" onClick={() => navigate("/profile")} className="gap-2">
              {t("packs.view_purchases")} <ArrowRight className="w-4 h-4" />
            </Button>
          </m.div>
        )}
      </div>
      <Footer />
    </div>
  );
}
