import { useState } from "react";
import { m } from "framer-motion";
import { Package, Check, ExternalLink, Download, FileText, Image, Table, File, Link, ShoppingBag, Crown, Key, Loader2, ArrowRight } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { useToast } from "../../components/Toast";
import { useMyPacks, useActivatePack } from "../../lib/queries";
import { formatPrice } from "../../lib/utils";
import type { ProductPack, UserPurchase } from "../../lib/types";

const resourceIconMap: Record<string, typeof File> = {
  pdf: FileText, doc: File, spreadsheet: Table, image: Image, template: File, link: Link,
};

function ResourceIcon({ type }: { type: string }) {
  const Icon = resourceIconMap[type] || File;
  return <Icon className="w-4 h-4" />;
}

export default function MyPacks() {
  const { toast } = useToast();
  const { data: packs = [], isLoading } = useMyPacks();
  const activatePack = useActivatePack();
  const [selectedPack, setSelectedPack] = useState<(ProductPack & { purchase: UserPurchase }) | null>(null);
  const [showActivate, setShowActivate] = useState(false);
  const [activateKey, setActivateKey] = useState("");
  const [activateError, setActivateError] = useState("");

  const handleActivate = async () => {
    setActivateError("");
    try {
      const result = await activatePack.mutateAsync(activateKey);
      toast("success", "Pack activé !", `${result.plan_label} est maintenant disponible.`);
      setShowActivate(false);
      setActivateKey("");
    } catch (e) {
      setActivateError(typeof e === "string" ? e : "Clé invalide");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Package className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="font-grotesk text-2xl font-bold">Mes packs</h1>
            <p className="text-foreground/50 text-sm">Packs que vous avez achetés</p>
          </div>
        </div>
        <Button size="sm" variant="outline" className="gap-2" onClick={() => setShowActivate(true)}>
          <Key className="w-4 h-4" /> Activer une clé
        </Button>
      </div>

      {packs.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <Package className="w-12 h-12 mx-auto mb-4 text-foreground/20" />
          <h3 className="font-grotesk text-lg font-semibold mb-2">Aucun pack activé</h3>
          <p className="text-sm text-foreground/50 mb-4">Entrez votre clé de licence ou achetez un pack depuis la boutique.</p>
          <div className="flex gap-3 justify-center">
            <Button onClick={() => setShowActivate(true)} variant="outline" className="gap-2">
              <Key className="w-4 h-4" /> Activer une clé
            </Button>
            <Button onClick={() => window.location.href = "/packs"} className="gap-2">
              <ShoppingBag className="w-4 h-4" /> Voir les packs
            </Button>
          </div>
        </GlassCard>
      ) : (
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
                    <h3 className="font-grotesk text-lg font-semibold">{pack.name}</h3>
                    <p className="text-sm text-foreground/50">{pack.niche}</p>
                  </div>
                  <Badge variant="success">Activé</Badge>
                </div>
                <p className="text-sm text-foreground/60 mb-3">{pack.description}</p>
                <div className="flex items-center gap-4 mb-4 text-xs text-foreground/50">
                  <span className="flex items-center gap-1"><Package className="w-3 h-3" /> {pack.products_included} produits</span>
                  <span className="flex items-center gap-1"><Crown className="w-3 h-3" /> {formatPrice(pack.price)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {pack.features.slice(0, 6).map((f: string) => (
                    <div key={f} className="flex items-center gap-1.5 text-xs text-foreground/50">
                      <Check className="w-3 h-3 text-purple-400 shrink-0" /> {f}
                    </div>
                  ))}
                </div>
                <Button className="w-full gap-2" variant="outline" onClick={() => setSelectedPack(pack)}>
                  Voir le détail complet
                </Button>
              </GlassCard>
            </m.div>
          ))}
        </div>
      )}

      {/* Activation Dialog */}
      <Dialog open={showActivate} onOpenChange={(o) => { if (!o) { setShowActivate(false); setActivateError(""); setActivateKey(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="w-5 h-5 text-purple-400" /> Activer un pack
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-foreground/50">Entrez la clé de licence que vous avez reçue après l'achat du pack.</p>
            <Input
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
              value={activateKey}
              onChange={(e) => setActivateKey(e.target.value.toUpperCase())}
              className="text-center font-mono"
            />
            {activateError && <p className="text-sm text-red-400">{activateError}</p>}
            <Button
              className="w-full gap-2"
              onClick={handleActivate}
              disabled={activatePack.isPending || activateKey.length < 10}
            >
              {activatePack.isPending ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Activation...</>
              ) : (
                <><ArrowRight className="w-4 h-4" /> Activer le pack</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Pack Detail Dialog */}
      <Dialog open={!!selectedPack} onOpenChange={(o) => !o && setSelectedPack(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedPack && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Package className="w-5 h-5 text-purple-400" /> {selectedPack.name}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-6">
                <div>
                  <h4 className="text-sm font-semibold text-foreground/70 mb-2">Description</h4>
                  <p className="text-sm text-foreground/60">{selectedPack.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-foreground/5">
                  <div>
                    <p className="text-xs text-foreground/50">Niche</p>
                    <p className="text-sm font-medium">{selectedPack.niche}</p>
                  </div>
                  <div>
                    <p className="text-xs text-foreground/50">Stratégie</p>
                    <p className="text-sm font-medium">{selectedPack.pack_data.niche_strategy}</p>
                  </div>
                  <div>
                    <p className="text-xs text-foreground/50">Cible</p>
                    <p className="text-sm font-medium">{selectedPack.pack_data.target_audience}</p>
                  </div>
                  <div>
                    <p className="text-xs text-foreground/50">Prix</p>
                    <p className="text-sm font-medium">{formatPrice(selectedPack.price)} · à vie</p>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-foreground/70 mb-2">Fonctionnalités incluses ({selectedPack.features.length})</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedPack.features.map((f) => (
                      <div key={f} className="flex items-center gap-2 text-sm text-foreground/60">
                        <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" /> {f}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-foreground/70 mb-3">Fournisseurs partenaires</h4>
                  <div className="space-y-2">
                    {selectedPack.suppliers.map((s) => (
                      <div key={s.name} className="flex items-center justify-between p-3 rounded-xl bg-foreground/5">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{s.name}</p>
                          <p className="text-xs text-foreground/60">{s.description}</p>
                        </div>
                        <a
                          href={s.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 p-2 rounded-lg hover:bg-foreground/10 text-purple-400 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-foreground/70 mb-3">Ressources téléchargeables</h4>
                  <div className="space-y-2">
                    {selectedPack.resources.map((r) => (
                      <a
                        key={r.name}
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 rounded-xl bg-foreground/5 hover:bg-foreground/10 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                          <ResourceIcon type={r.type} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{r.name}</p>
                          <p className="text-xs text-foreground/60">{r.description}</p>
                        </div>
                        <Download className="w-4 h-4 text-foreground/50 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>

                {selectedPack.purchase && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <p className="text-xs text-amber-300">
                      Activé le {new Date(selectedPack.purchase.date).toLocaleDateString("fr-FR")}
                      {selectedPack.purchase.license_key && (
                        <> · Licence : <code className="font-mono">{selectedPack.purchase.license_key.slice(0, 8)}...{selectedPack.purchase.license_key.slice(-4)}</code></>
                      )}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
