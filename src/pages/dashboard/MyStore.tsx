import { useEffect, useState } from "react";
import { m } from "framer-motion";
import { Plus, Power, Copy, Edit, Globe, Check, DollarSign, MapPin, Rocket, ExternalLink, Loader, AlertCircle, ShieldCheck } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import { useStores, useUpdateStore, usePublishStore, usePauseStore } from "../../lib/queries";
import { verifyPublicStore, PublicationError } from "../../lib/storePublication";
import { formatPrice, cn, CURRENCIES, COUNTRIES } from "../../lib/utils";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "../../lib/i18n";
import { api } from "../../lib/api/client";
import { ROOT_DOMAIN } from "../../lib/hostname";

const statusColors: Record<string, string> = {
  active: "text-green-400 bg-green-500/10 border-green-500/20",
  generating: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  draft: "text-foreground/50 bg-foreground/5 border-foreground/10",
  paused: "text-red-400 bg-red-500/10 border-red-500/20",
};

// Composant dédié : les états du dialogue de domaine vivent ici et non dans un IIFE.
function DomainDialogContent({
  store,
  verifiedLink,
  onClose,
}: {
  store: any;
  verifiedLink?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const updateStore = useUpdateStore();
  const [customDomain, setCustomDomain] = useState(store.custom_domain || "");
  const [saving, setSaving] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<{ verified: boolean; message: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleSaveDomain = async () => {
    setSaving(true);
    try {
      await api.post(`/stores/${store.id}/domain`, { domain: customDomain });
      updateStore.mutate({ id: store.id, data: { custom_domain: customDomain } });
      setVerifyStatus(null);
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async () => {
    setVerifying(true);
    setVerifyStatus(null);
    try {
      const res = await api.post<{ verified: boolean; message: string }>(`/stores/${store.id}/verify-domain`, {});
      setVerifyStatus(res);
    } catch {
      setVerifyStatus({ verified: false, message: "Erreur de vérification" });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="text-xs text-foreground/50 mb-1 block">{t("mystore.subdomain_active")}</label>
        <Input value={verifiedLink ?? "Lien public disponible après publication vérifiée"} disabled className="font-mono" />
      </div>
      <div>
        <label className="text-xs text-foreground/50 mb-1 block">{t("mystore.custom_domain")}</label>
        <div className="flex gap-2">
          <Input
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder="ex: maboutique.com"
            className="font-mono flex-1"
          />
          <Button onClick={handleSaveDomain} disabled={saving || !customDomain} size="sm">
            {saving ? "..." : t("mystore.save_domain")}
          </Button>
        </div>
      </div>
      {customDomain && (
        <div className="glass rounded-xl p-3 space-y-2">
          <p className="text-xs font-medium text-foreground/60">Configuration DNS requise</p>
          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <span className="text-foreground/60">Type</span>
            <span className="text-foreground">CNAME</span>
            <span className="text-foreground/60">Nom</span>
            <span className="text-foreground">@</span>
            <span className="text-foreground/60">Cible</span>
            <span className="text-purple-400">cname.{ROOT_DOMAIN}</span>
          </div>
        </div>
      )}
      {verifyStatus && (
        <div className={`flex items-start gap-2 p-3 rounded-xl text-xs ${verifyStatus.verified ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"}`}>
          {verifyStatus.verified ? <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{verifyStatus.message}</span>
        </div>
      )}
      <div className="flex gap-2">
        <Button onClick={handleVerify} disabled={verifying || !customDomain} variant="outline" className="flex-1" size="sm">
          {verifying ? "Vérification..." : "Vérifier le domaine"}
        </Button>
        <Button onClick={onClose} variant="ghost" size="sm" className="flex-1">
          Fermer
        </Button>
      </div>
    </div>
  );
}

export default function MyStore() {
  const { data: stores = [] } = useStores();
  const updateStore = useUpdateStore();
  const [editStore, setEditStore] = useState<any>(null);
  const [domainStore, setDomainStore] = useState<any>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<string | null>(null);
  const [pausing, setPausing] = useState<string | null>(null);
  const [verifiedLinks, setVerifiedLinks] = useState<Record<string, string>>({});
  const [publishErrors, setPublishErrors] = useState<Record<string, string>>({});
  const publishStore = usePublishStore();
  const pauseStore = usePauseStore();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Reprise après rechargement : une boutique déjà active n'est présentée
  // comme « en ligne » que si sa vitrine est de nouveau lue avec succès.
  useEffect(() => {
    let cancelled = false;
    const pending = stores.filter(
      (s: any) => s.status === "active" && s.subdomain && !verifiedLinks[s.id],
    );
    pending.forEach((s: any) => {
      verifyPublicStore(s.id, s.subdomain)
        .then((url) => {
          if (!cancelled) setVerifiedLinks((links) => ({ ...links, [s.id]: url }));
        })
        .catch(() => {
          /* Vitrine non prouvée : aucun lien public n'est affiché. */
        });
    });
    return () => { cancelled = true; };
  }, [stores, verifiedLinks]);

  const handlePublish = (store: any) => {
    setPublishing(store.id);
    setPublishErrors((errors) => {
      const next = { ...errors };
      delete next[store.id];
      return next;
    });
    publishStore.mutate(store.id, {
      onSuccess: (url) => setVerifiedLinks((links) => ({ ...links, [store.id]: url })),
      onError: (err) =>
        setPublishErrors((errors) => ({
          ...errors,
          [store.id]: err instanceof PublicationError ? err.message : "Publication impossible, réessayez",
        })),
      onSettled: () => setPublishing(null),
    });
  };

  const handlePause = (store: any) => {
    setPausing(store.id);
    pauseStore.mutate(store.id, {
      onSuccess: () =>
        setVerifiedLinks((links) => {
          const next = { ...links };
          delete next[store.id];
          return next;
        }),
      onError: (err) =>
        setPublishErrors((errors) => ({
          ...errors,
          [store.id]: err instanceof PublicationError ? err.message : "Impossible de mettre la boutique en pause, réessayez",
        })),
      onSettled: () => setPausing(null),
    });
  };

  const publicationState = (store: any) => {
    if (publishErrors[store.id]) return "error";
    if (publishing === store.id) return "publishing";
    if (store.status === "active") return verifiedLinks[store.id] ? "online" : "verifying";
    return "draft";
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text).catch(() => {
      /* Navigation indisponible : le lien reste affiché. */
    });
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleEditSave = async () => {
    if (!editStore) return;
    updateStore.mutate({ id: editStore.id, data: editStore });
    setEditStore(null);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-grotesk text-2xl font-bold">{t("mystore.title")}</h1>
          <p className="text-foreground/50 text-sm mt-1">{t("mystore.count", { count: stores.length })}</p>
        </div>
        <Button onClick={() => navigate("/ai-generator")} className="gap-2 h-auto py-2 whitespace-normal text-left">
          <Plus className="w-4 h-4 shrink-0" /> {t("mystore.create_new")}
        </Button>
      </div>

      <GlassCard className="mb-6 p-5">
        <h2 className="font-grotesk font-semibold text-foreground">Parcours du vendeur, en 3 étapes</h2>
        <p className="text-xs text-foreground/50 mt-1 mb-4">Chaque étape ouvre l’écran qui correspond, sans quitter votre espace.</p>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <li className="rounded-xl bg-foreground/[0.03] border border-foreground/5 p-3">
            <span className="text-[10px] font-bold text-purple-400">ÉTAPE 1</span>
            <p className="text-sm font-medium mt-1">Préparer la boutique</p>
            <p className="text-xs text-foreground/50 mt-1">Nom, marché et apparence, puis statut actif.</p>
            <Link to="/ai-generator" className="text-xs text-purple-400 font-semibold inline-block mt-2">Ouvrir l’assistant →</Link>
          </li>
          <li className="rounded-xl bg-foreground/[0.03] border border-foreground/5 p-3">
            <span className="text-[10px] font-bold text-purple-400">ÉTAPE 2</span>
            <p className="text-sm font-medium mt-1">Ajouter le premier article</p>
            <p className="text-xs text-foreground/50 mt-1">Photo, titre, état, quantité, prix et coût d’achat.</p>
            <Link to="/products" className="text-xs text-purple-400 font-semibold inline-block mt-2">Ajouter un article →</Link>
          </li>
          <li className="rounded-xl bg-foreground/[0.03] border border-foreground/5 p-3">
            <span className="text-[10px] font-bold text-purple-400">ÉTAPE 3</span>
            <p className="text-sm font-medium mt-1">Recevoir une commande et voir la marge</p>
            <p className="text-xs text-foreground/50 mt-1">Statut, stock mis à jour et détail du gain par vente.</p>
            <Link to="/orders" className="text-xs text-purple-400 font-semibold inline-block mt-2">Voir les commandes →</Link>
          </li>
        </ol>
      </GlassCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {stores.map((store, i) => (
          <m.div
            key={store.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
            <GlassCard className="overflow-hidden p-0">
              {/* Colored header */}
              <div className="h-24 relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${store.primary_color}, ${store.secondary_color})` }}>
                <div className="absolute inset-0 opacity-20" style={{ backgroundImage: `radial-gradient(circle at 20% 50%, rgba(255,255,255,0.8) 1px, transparent 1px)`, backgroundSize: "20px 20px" }} />
                <div className="absolute bottom-0 left-0 right-0 p-4 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-foreground/20 backdrop-blur flex items-center justify-center text-xl">
                    🏪
                  </div>
                  <div className="text-foreground">
                    <h3 className="font-grotesk font-semibold">{store.name}</h3>
                    <p className="text-sm text-foreground/80">{store.tagline}</p>
                  </div>
                </div>
              </div>

              <div className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[store.status]}`}>{store.status}</span>
                    <span className={cn(
                      "text-xs px-2 py-0.5 rounded-full border",
                      publicationState(store) === "online"
                        ? "text-green-400 bg-green-500/10 border-green-500/20"
                        : publicationState(store) === "error"
                        ? "text-red-400 bg-red-500/10 border-red-500/20"
                        : publicationState(store) === "draft"
                        ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
                        : "text-yellow-400 bg-yellow-500/10 border-yellow-500/20"
                    )}>
                      {publicationState(store) === "online" ? "Boutique en ligne"
                        : publicationState(store) === "publishing" ? "Publication en cours"
                        : publicationState(store) === "verifying" ? "Vérification en cours"
                        : publicationState(store) === "error" ? "Échec de publication"
                        : "Brouillon enregistré"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-foreground/60">
                    <span>{store.niche}</span>
                    <span>•</span>
                    <span>{formatPrice(store.total_revenue || 0, store.currency || "USD")}</span>
                    {store.currency && <Badge className="text-[10px] bg-foreground/5 text-foreground/50">{store.currency}</Badge>}
                    {store.country && <Badge className="text-[10px] bg-foreground/5 text-foreground/50">{store.country}</Badge>}
                  </div>
                </div>

                {verifiedLinks[store.id] ? (
                  <div className="glass rounded-xl p-3 flex items-center justify-between gap-2 mb-4">
                    <code className="text-xs text-foreground/50 font-mono truncate">/store/{store.id}</code>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={verifiedLinks[store.id]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg hover:bg-foreground/10 transition-colors"
                        title="Ouvrir la boutique publique vérifiée"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-foreground/60" />
                      </a>
                      <button
                        onClick={() => handleCopy(verifiedLinks[store.id], store.id)}
                        className="p-1.5 rounded-lg hover:bg-foreground/10 transition-colors"
                        title="Copier le lien public vérifié"
                      >
                        {copied === store.id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-foreground/60" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl p-3 mb-4 text-[11px] bg-foreground/[0.03] border border-foreground/10 text-foreground/50">
                    {publicationState(store) === "publishing"
                      ? "Publication en cours : le lien public apparaîtra une fois la vitrine vérifiée."
                      : publicationState(store) === "verifying"
                      ? "Vérification de la vitrine en cours : le lien public apparaîtra une fois la lecture confirmée."
                      : publicationState(store) === "error"
                      ? "Publication non confirmée : la boutique n'est pas visible publiquement."
                      : "Brouillon enregistré : publiez la boutique pour obtenir un lien public vérifié."}
                  </div>
                )}
                {publishErrors[store.id] && (
                  <p className="text-[11px] text-red-400 mb-3">{publishErrors[store.id]}</p>
                )}

                {store.ai_generated && (
                  <Badge variant="secondary" className="mb-4">{t("mystore.ai_generated")}</Badge>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => setEditStore({ ...store })} className="flex items-center justify-center gap-1.5 py-2 rounded-lg glass text-sm text-foreground/60 hover:text-foreground hover:bg-foreground/5 transition-colors">
                    <Edit className="w-3.5 h-3.5" /> {t("mystore.edit")}
                  </button>
                  <button onClick={() => setDomainStore(store)} className="flex items-center justify-center gap-1.5 py-2 rounded-lg glass text-sm text-foreground/60 hover:text-foreground hover:bg-foreground/5 transition-colors">
                    <Globe className="w-3.5 h-3.5" /> {t("mystore.domain")}
                  </button>
                  {store.status === "active" ? (
                    <button
                      onClick={() => handlePause(store)}
                      disabled={pausing === store.id}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20 transition-colors disabled:opacity-50"
                    >
                      {pausing === store.id ? <><Loader className="w-3.5 h-3.5 animate-spin" /> Pause...</> : <><Power className="w-3.5 h-3.5" /> {t("mystore.pause")}</>}
                    </button>
                  ) : (
                    <button
                      onClick={() => handlePublish(store)}
                      disabled={publishing === store.id}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 transition-colors disabled:opacity-50"
                    >
                      {publishing === store.id ? <><Loader className="w-3.5 h-3.5 animate-spin" /> Publication...</> : <><Rocket className="w-3.5 h-3.5" /> {publishErrors[store.id] ? "Réessayer" : "Publier"}</>}
                    </button>
                  )}
                </div>
              </div>
            </GlassCard>
          </m.div>
        ))}

        {/* Create new card */}
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: stores.length * 0.06 }}
        >
          <button
            onClick={() => navigate("/ai-generator")}
            className="w-full h-full min-h-[280px] rounded-2xl border-2 border-dashed border-foreground/10 hover:border-purple-500/50 transition-colors flex flex-col items-center justify-center gap-3 text-foreground/50 hover:text-purple-400"
          >
            <Plus className="w-10 h-10" />
            <span className="text-sm font-medium">{t("mystore.create_with_ai")}</span>
          </button>
        </m.div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editStore} onOpenChange={(o) => !o && setEditStore(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("mystore.edit")}</DialogTitle></DialogHeader>
          {editStore && (
            <div className="space-y-4">
              <div>
                <label className="text-xs text-foreground/50 mb-1 block">{t("mystore.store_name")}</label>
                <Input value={editStore.name} onChange={(e) => setEditStore({ ...editStore, name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-foreground/50 mb-1 block">{t("mystore.tagline")}</label>
                <Input value={editStore.tagline} onChange={(e) => setEditStore({ ...editStore, tagline: e.target.value })} />
              </div>
              <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("mystore.primary_color")}</label>
                  <div className="flex gap-3 items-center">
                    <Input type="color" value={editStore.primary_color} onChange={(e) => setEditStore({ ...editStore, primary_color: e.target.value })} className="w-12 h-10 p-1" />
                    <Input value={editStore.primary_color} onChange={(e) => setEditStore({ ...editStore, primary_color: e.target.value })} className="flex-1 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-foreground/50 mb-1 block flex items-center gap-1"><DollarSign className="w-3 h-3" /> Currency</label>
                    <select value={editStore.currency || "USD"} onChange={(e) => setEditStore({ ...editStore, currency: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50">
                      {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.symbol} {c.code} — {c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground/50 mb-1 block flex items-center gap-1"><MapPin className="w-3 h-3" /> Country</label>
                    <select value={editStore.country || "US"} onChange={(e) => setEditStore({ ...editStore, country: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50">
                      {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <Button className="w-full" onClick={handleEditSave}>{t("common.save")}</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Domain Dialog */}
      <Dialog open={!!domainStore} onOpenChange={(o) => !o && setDomainStore(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("mystore.connect_domain")}</DialogTitle></DialogHeader>
          {domainStore && (
            <DomainDialogContent
              store={domainStore}
              verifiedLink={verifiedLinks[domainStore.id]}
              onClose={() => setDomainStore(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

