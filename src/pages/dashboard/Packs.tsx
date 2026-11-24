import { useState } from "react";
import { m } from "framer-motion";
import { Package, Check, Loader2, Download } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Select } from "../../components/ui/select";
import { usePacks, useFavorites, useStores } from "../../lib/queries";

import { formatPrice, cn } from "../../lib/utils";
import { useTranslation } from "../../lib/i18n";

export default function Packs() {
  const { t } = useTranslation();
  const [importing, setImporting] = useState<string | null>(null);
  const [importPack, setImportPack] = useState<string | null>(null);
  const { data: packs = [] } = usePacks();
  const { data: stores = [] } = useStores();
  const { data: favorites = [] } = useFavorites();
  const isFavorite = (id: string) => favorites.some((f) => f.pack_id === id);
  const toggleFavorite = (id: string) => {
    // Action encore inertielle : l'identifiant est conservé pour le futur branchement.
    void id;
  };

  const handleImport = async () => {
    if (!importPack) return;
    setImporting(importPack);
    await new Promise((r) => setTimeout(r, 2000));
    setImporting(null);
    setImportPack(null);
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
          <Package className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="font-grotesk text-2xl font-bold">{t("packs_dash.title")}</h1>
          <p className="text-foreground/50 text-sm">{t("packs_dash.subtitle")}</p>
        </div>
      </div>

      {/* Banner */}
      <GlassCard className="p-6 mb-8 glow-primary border-purple-500/20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl gradient-primary flex items-center justify-center">
              <Download className="w-7 h-7 text-foreground" />
            </div>
            <div>
              <Badge className="mb-1">{t("packs_dash.one_click")}</Badge>
              <h3 className="font-grotesk text-lg font-semibold">{t("packs_dash.banner_title")}</h3>
              <p className="text-sm text-foreground/50">{t("packs_dash.banner_desc")}</p>
            </div>
          </div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {packs.map((pack, i) => (
          <m.div
            key={pack.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
            <GlassCard className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-grotesk text-lg font-semibold">{pack.name}</h3>
                    {pack.badge && <Badge>{pack.badge}</Badge>}
                  </div>
                  <p className="text-sm text-foreground/50">{pack.niche}</p>
                </div>
                <button
                  onClick={() => toggleFavorite(pack.id)}
                  className="p-1.5 rounded-lg hover:bg-foreground/10 transition-colors"
                >
                  <svg className={cn("w-5 h-5", isFavorite(pack.id) ? "text-red-400 fill-red-400" : "text-foreground/50")} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
              </div>

              <p className="text-sm text-foreground/60 mb-4">{pack.description}</p>

              <div className="flex items-center gap-4 mb-4">
                <div>
                  <span className="text-2xl font-bold text-gradient">{pack.price} €</span>
                  <span className="text-xs text-emerald-400 ml-2">{t("packs_dash.onetime")}</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-foreground/50">
                  <Package className="w-3 h-3" /> {pack.products_included} {t("packs_dash.products")}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-5">
                {pack.features.map((f: string) => (
                  <div key={f} className="flex items-center gap-1.5 text-xs text-foreground/50">
                    <Check className="w-3 h-3 text-purple-400 shrink-0" /> {f}
                  </div>
                ))}
              </div>

              <Button
                className="w-full gap-2"
                onClick={() => setImportPack(pack.id)}
              >
                <Download className="w-4 h-4" /> {t("packs_dash.import")}
              </Button>
            </GlassCard>
          </m.div>
        ))}
      </div>

      {/* Import Dialog */}
      <Dialog open={!!importPack} onOpenChange={(o) => !o && setImportPack(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("packs_dash.import_title")}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-foreground/50">{t("packs_dash.products_included")} ({packs.find((p) => p.id === importPack)?.products_included || 0})</p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(packs.find((p) => p.id === importPack)?.pack_data?.products || []).slice(0, 6).map((p: { name: string; price: number }, i: number) => (
                <div key={i} className="flex items-center justify-between glass rounded-xl p-3">
                  <span className="text-sm">{p.name}</span>
                  <span className="text-sm font-medium">{formatPrice(p.price)}</span>
                </div>
              ))}
            </div>
            <div>
              <label className="text-xs text-foreground/50 block mb-1">{t("packs_dash.import_to")}</label>
              <Select defaultValue="">
                <option value="" disabled>{t("packs_dash.select_store")}</option>
                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
            <Button className="w-full gap-2" onClick={handleImport} disabled={importing === importPack}>
              {importing === importPack ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {importing === importPack ? t("packs_dash.importing") : t("packs_dash.import_now")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

