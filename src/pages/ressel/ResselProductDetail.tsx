import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Star,
  Tag,
  Globe,
  Package,
  Truck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Copy,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { StatusBadge } from "../../components/ressel/StatusBadge";
import { useResselProduct, useStores } from "../../lib/queries";
import { publicProductLink, setResselProductPublication } from "../../lib/resselPublish";
import {
  computeMargin,
  minimumPrice,
  paymentFee,
  TEST_FEE_RATE,
  TEST_FEE_FIXED,
  type MarginInput,
  type MarginResult,
} from "../../lib/margin";
import { formatPrice } from "../../lib/utils";

/** Ligne réelle renvoyée par `ressel_products` (champs snake_case). */
type ProductRow = {
  id: string;
  name: string;
  image?: string | null;
  images?: string[] | null;
  cost_price?: number | string | null;
  sell_price?: number | string | null;
  stock?: number | string | null;
  platform?: string | null;
  category?: string | null;
  status?: string | null;
  margin?: number | string | null;
  added_date?: string | null;
  created_at?: string | null;
  public_product_id?: string | null;
  description?: string | null;
  supplier?: string | null;
  weight?: string | null;
  aliexpress_url?: string | null;
  aliexpressUrl?: string | null;
  reviews?: Array<{ author?: string; date?: string; rating?: number; comment?: string }> | null;
  tags?: string[] | null;
};

/** Marge nette visée pour le prix minimum conseillé (frais de test inclus). */
const TARGET_MARGIN = 0.3;

function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : parseFloat(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

const eur = (value: number) => formatPrice(value, "EUR", "fr-FR");

export default function ResselProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const productQuery = useResselProduct(id || "");
  const product = (productQuery.data || null) as ProductRow | null;
  const { data: stores = [] } = useStores();
  const queryClient = useQueryClient();

  const [imgIdx, setImgIdx] = useState(0);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [localPublicId, setLocalPublicId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionOk, setActionOk] = useState("");
  const [actionError, setActionError] = useState("");
  const [linkMessage, setLinkMessage] = useState("");

  if (productQuery.isError) {
    return <p role="alert">Impossible de charger ce produit. <button type="button" className="underline" onClick={() => void productQuery.refetch()}>Réessayer</button></p>;
  }
  if (productQuery.isLoading) {
    return <p className="py-20 text-center text-sm text-foreground/50">Chargement du produit…</p>;
  }

  if (!product) {
    return (
      <div className="text-center py-20">
        <Package className="w-12 h-12 text-foreground/20 mx-auto mb-4" />
        <p className="text-foreground/60">Produit introuvable</p>
        <Button onClick={() => navigate("/ressel/products")} className="mt-4">Retour au catalogue</Button>
      </div>
    );
  }

  // Chiffres réels uniquement : un coût absent ou à 0 est signalé comme manquant.
  const sell = toNumber(product.sell_price) ?? 0;
  const rawCost = toNumber(product.cost_price);
  const cost = rawCost != null && rawCost > 0 ? rawCost : null;

  const marginInput: MarginInput = {
    revenue: sell,
    productCost: cost,
    shippingCost: null,
    fees: null,
    feeLabel: `frais de paiement (test ${TEST_FEE_RATE * 100} % + ${eur(TEST_FEE_FIXED)})`,
  };
  const margin: MarginResult = computeMargin(marginInput);
  const marginPercent =
    margin.net != null && sell > 0 ? Math.round((margin.net / sell) * 100) : null;
  const minPrice =
    cost != null ? minimumPrice(cost, TEST_FEE_RATE, TEST_FEE_FIXED, TARGET_MARGIN) : null;
  const estimatedFee = paymentFee(sell);

  const stock = Math.max(0, Math.trunc(toNumber(product.stock) ?? 0));
  const stockLabel =
    stock === 0 ? "Rupture de stock" : stock < 10 ? `Stock faible (${stock})` : `En stock (${stock})`;
  const stockColor = stock === 0 ? "text-red-400" : stock < 10 ? "text-amber-400" : "text-emerald-400";

  const imageValue = (product.image || "").trim();
  const images: string[] =
    Array.isArray(product.images) && product.images.length
      ? product.images
      : imageValue
        ? imageValue.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
        : ["📦"];

  const storeId: string | undefined = selectedStoreId || ((stores as any[])[0]?.id as string | undefined);
  const effectivePublicId = localPublicId ?? product.public_product_id ?? null;
  // Le lien pointe vers la fiche PUBLIQUE réelle (table `products`), pas vers
  // l'id privé Ressel : il s'ouvre donc pour un visiteur non connecté.
  const publicLink =
    storeId && effectivePublicId ? publicProductLink(storeId, effectivePublicId) : "";
  const isPublished = (product.status || "") === "actif";
  const aliexpressUrl = product.aliexpress_url || product.aliexpressUrl;

  const handleSetStatus = async (status: "actif" | "archivé") => {
    if (!storeId) {
      setActionError("Créez une boutique avant de publier un article.");
      return;
    }
    setActionBusy(true);
    setActionOk("");
    setActionError("");
    try {
      const publicId = await setResselProductPublication(
        { ...product, image: imageValue || images[0] || null, images },
        storeId,
        status,
      );
      if (publicId) setLocalPublicId(publicId);
      queryClient.invalidateQueries({ queryKey: ["ressel"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setActionOk(
        status === "actif"
          ? "Article publié dans la boutique publique : le lien ci-dessous est actif."
          : "Article retiré de la boutique publique.",
      );
    } catch (err: any) {
      setActionError(`Action impossible : ${err?.message || "erreur inconnue"}`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopyLink = async () => {
    if (!publicLink) return;
    try {
      await navigator.clipboard.writeText(publicLink);
      setLinkMessage("Lien public copié dans le presse-papiers.");
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = publicLink;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);
      setLinkMessage(
        copied
          ? "Lien public copié dans le presse-papiers."
          : "Copie impossible : sélectionnez le lien ci-dessus manuellement.",
      );
    }
  };

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate("/ressel/products")}
        className="flex items-center gap-1 text-sm text-foreground/60 hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Retour au catalogue
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <GlassCard className="p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-2xl font-bold text-foreground">{product.name}</h1>
                  <StatusBadge status={product.status || "inactif"} />
                </div>
                <p className="text-sm text-foreground/60">
                  {product.category || "Catégorie non renseignée"} •{" "}
                  {product.platform || "Plateforme non renseignée"}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-2xl font-bold text-emerald-400">{eur(sell)}</p>
                <p className="text-xs text-foreground/50">
                  {cost != null ? `Coût : ${eur(cost)}` : "Coût non renseigné"}
                </p>
              </div>
            </div>

            <div className="relative rounded-xl overflow-hidden bg-foreground/5 mb-4 aspect-video flex items-center justify-center">
              {images[imgIdx]?.startsWith("http") ? (
                <img src={images[imgIdx]} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-6xl">{images[imgIdx] || "📦"}</span>
              )}
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setImgIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 text-foreground hover:bg-black/60 transition"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setImgIdx((i) => (i + 1) % images.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 text-foreground hover:bg-black/60 transition"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 justify-center">
                {images.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setImgIdx(i)}
                    className={`w-2 h-2 rounded-full transition-all ${i === imgIdx ? "bg-sky-400 w-4" : "bg-foreground/20"}`}
                  />
                ))}
              </div>
            )}
          </GlassCard>

          <GlassCard className="p-6">
            <h2 className="font-grotesk font-semibold text-lg text-foreground mb-3">Description</h2>
            <p className="text-sm text-foreground/60 leading-relaxed">
              {product.description || "Aucune description disponible pour ce produit."}
            </p>
          </GlassCard>

          {product.reviews && product.reviews.length > 0 && (
            <GlassCard className="p-6">
              <h2 className="font-grotesk font-semibold text-lg text-foreground mb-4">
                Avis ({product.reviews.length})
              </h2>
              <div className="space-y-3">
                {product.reviews.map((r, i) => (
                  <div key={i} className="p-4 rounded-xl bg-foreground/[0.03] border border-foreground/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-foreground">{r.author || "Anonyme"}</span>
                      <span className="text-xs text-foreground/50">{r.date || ""}</span>
                    </div>
                    <div className="flex items-center gap-0.5 mb-2">
                      {Array.from({ length: 5 }).map((_, j) => (
                        <Star
                          key={j}
                          className={`w-3 h-3 ${j < (r.rating || 0) ? "text-amber-400 fill-amber-400" : "text-foreground/20"}`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-foreground/50">{r.comment || ""}</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </div>

        <div className="space-y-4">
          {cost == null && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-3 text-[11px] text-amber-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Coût d'achat non renseigné : la marge nette ne peut pas être calculée et le prix minimum conseillé est indisponible.
              </span>
            </div>
          )}

          <GlassCard className="p-6">
            <h3 className="font-grotesk font-semibold text-foreground mb-4">Informations & marge</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-foreground/60">Prix de vente</span>
                <span className="text-emerald-400 font-medium">{eur(sell)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground/60">Coût d'achat</span>
                <span className={cost != null ? "text-foreground/80" : "text-amber-400"}>
                  {cost != null ? eur(cost) : "Non renseigné"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-foreground/60">Gain net calculé</span>
                <span className={margin.net != null ? "text-emerald-400 font-medium" : "text-foreground/40"}>
                  {margin.net != null
                    ? `${eur(margin.net)}${marginPercent != null ? ` (${marginPercent} %)` : ""}`
                    : "— (coût manquant)"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-foreground/60 flex items-center gap-1"><Tag className="w-3 h-3" /> Prix min. conseillé</span>
                <span className={minPrice != null ? "text-sky-400 font-medium" : "text-foreground/40"}>
                  {minPrice != null ? `${eur(minPrice)} (marge ${TARGET_MARGIN * 100} %)` : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground/60 flex items-center gap-1"><Truck className="w-3 h-3" /> Stock</span>
                <span className={`font-medium ${stockColor}`}>{stockLabel}</span>
              </div>
              <div className="flex justify-between"><span className="text-foreground/60">Plateforme</span><span className="text-foreground/80">{product.platform || "—"}</span></div>
              <div className="flex justify-between"><span className="text-foreground/60">Catégorie</span><span className="text-foreground/80">{product.category || "—"}</span></div>
              {product.supplier && <div className="flex justify-between"><span className="text-foreground/60">Fournisseur</span><span className="text-foreground/80">{product.supplier}</span></div>}
              {product.weight && <div className="flex justify-between"><span className="text-foreground/60">Poids</span><span className="text-foreground/80">{product.weight}</span></div>}
              <div className="flex justify-between">
                <span className="text-foreground/60">Ajouté le</span>
                <span className="text-foreground/80">{product.added_date || product.created_at || "—"}</span>
              </div>
            </div>
            {margin.estimated.length > 0 && (
              <p className="mt-3 text-[10px] text-foreground/40 leading-relaxed">
                Estimations non déduites du net : {margin.estimated.join(", ")}. Frais de paiement estimés à {eur(estimatedFee)} (tests 1,5 % + 0,25 €), frais de port non inclus.
              </p>
            )}
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="font-grotesk font-semibold text-foreground mb-1 flex items-center gap-2">
              <Globe className="w-4 h-4" /> Publication & lien public
            </h3>
            <p className="text-[11px] text-foreground/50 mb-4">
              La publication crée la fiche dans la boutique publique : un visiteur peut l’ouvrir et passer commande.
            </p>

            {stores.length > 1 && (
              <label className="block text-[11px] text-foreground/60 mb-3">
                Boutique de destination
                <select
                  value={storeId || ""}
                  onChange={(e) => { setSelectedStoreId(e.target.value); setLocalPublicId(null); }}
                  className="mt-1 w-full h-9 rounded-lg bg-foreground/5 border border-foreground/10 px-2 text-xs text-foreground"
                >
                  {(stores as any[]).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </label>
            )}

            <div className="flex items-center gap-2 mb-3">
              <StatusBadge status={product.status || "inactif"} />
              <span className="text-[11px] text-foreground/50">
                {isPublished ? "Visible dans la boutique publique" : "Non publié"}
              </span>
            </div>

            <div className="space-y-2">
              <Button
                size="sm"
                className="w-full"
                onClick={() => handleSetStatus("actif")}
                disabled={actionBusy || isPublished}
              >
                {isPublished ? "Déjà publié" : "Publier le produit"}
              </Button>
              {isPublished && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => handleSetStatus("archivé")}
                  disabled={actionBusy}
                >
                  Archiver
                </Button>
              )}

              <div className="pt-2">
                <label className="text-[10px] text-foreground/50 mb-1 block">Lien public</label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={publicLink || (storeId ? "Publiez d’abord l’article" : "Aucune boutique disponible")}
                    className="flex-1 min-w-0 h-9 rounded-lg bg-foreground/5 border border-foreground/10 px-2 text-[10px] text-foreground/70"
                  />
                  <Button size="sm" variant="outline" onClick={handleCopyLink} disabled={!publicLink}>
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copier
                  </Button>
                </div>
                {linkMessage && (
                  <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {linkMessage}
                  </p>
                )}
                {!storeId && (
                  <p className="text-[10px] text-amber-400 mt-1">
                    Créez une boutique pour activer le lien public.
                  </p>
                )}
              </div>

              {actionOk && <p className="text-[11px] text-emerald-400">{actionOk}</p>}
              {actionError && <p className="text-[11px] text-red-400">{actionError}</p>}
            </div>
          </GlassCard>

          {product.tags && product.tags.length > 0 && (
            <GlassCard className="p-6">
              <h3 className="font-grotesk font-semibold text-foreground mb-3">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {product.tags.map((t) => (
                  <span key={t} className="text-xs px-2 py-1 rounded-full bg-foreground/5 border border-foreground/10 text-foreground/50">{t}</span>
                ))}
              </div>
            </GlassCard>
          )}

          {aliexpressUrl && (
            <a href={aliexpressUrl} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-sky-500/30 text-sky-400 text-sm font-medium hover:bg-sky-500/10 transition-all">
              <ExternalLink className="w-4 h-4" /> Voir sur AliExpress
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
