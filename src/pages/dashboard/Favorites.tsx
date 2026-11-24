import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { Heart, ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "../../lib/i18n";
import type { Favorite } from "../../lib/types";

export default function Favorites() {
  const { t } = useTranslation();
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.from("favorites").select("*").then(({ data: favs, error }) => {
      if (!error) setFavorites(favs || []);
    });
  }, []);

  const remove = async (packId: string) => {
    await supabase.from("favorites").delete().eq("pack_id", packId);
    setFavorites((prev) => prev.filter((f) => f.pack_id !== packId));
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-grotesk text-2xl font-bold">{t("favorites.title")}</h1>
        <p className="text-foreground/50 text-sm mt-1">{t("favorites.subtitle")}</p>
      </div>

      {favorites.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <Heart className="w-12 h-12 mx-auto mb-4 text-foreground/20" />
          <h3 className="font-grotesk text-lg font-semibold mb-2">{t("favorites.empty_title")}</h3>
          <p className="text-foreground/50 text-sm mb-4">{t("favorites.empty_desc")}</p>
          <Button onClick={() => navigate("/packs")} className="gap-2">
            {t("favorites.browse")} <ArrowRight className="w-4 h-4" />
          </Button>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {favorites.map((fav, i) => (
            <m.div
              key={fav.pack_id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <GlassCard className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-grotesk font-semibold">{fav.pack_name}</h3>
                      <Badge>{fav.pack_badge}</Badge>
                    </div>
                    <p className="text-xs text-foreground/50">{fav.pack_niche} • {fav.pack_products} {t("favorites.products")}</p>
                  </div>
                  <button
                    onClick={() => remove(fav.pack_id)}
                    className="p-2 rounded-lg hover:bg-foreground/10 text-foreground/50 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm text-foreground/60 mb-4">{fav.pack_desc}</p>
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold text-gradient">{fav.pack_price} €</span>
                  <Button size="sm" className="gap-1" onClick={() => navigate(`/plan-checkout/${fav.pack_id}`)}>
                    <ShoppingBag className="w-3 h-3" /> {t("favorites.buy")}
                  </Button>
                </div>
              </GlassCard>
            </m.div>
          ))}
        </div>
      )}
    </div>
  );
}

