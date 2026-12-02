import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Package,
  TrendingUp,
  AlertTriangle,
  Eye,
  Copy,
  Send,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useResselProducts, useStores } from "../../lib/queries";
import { ResselLoadError } from "../../components/ressel/ResselLoadError";
import { publicProductLink, setResselProductPublication } from "../../lib/resselPublish";
import {
  computeMargin,
  paymentFee,
  TEST_FEE_RATE,
  TEST_FEE_FIXED,
  type MarginInput,
} from "../../lib/margin";
import { KpiRow } from "../../components/ressel/KpiRow";
import { SearchFilters } from "../../components/ressel/SearchFilters";
import { StatusBadge } from "../../components/ressel/StatusBadge";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { cn, formatPrice } from "../../lib/utils";

const filterOptions = [
  { value: "all", label: "Tous" },
  { value: "actif", label: "Actif" },
  { value: "rupture", label: "Rupture" },
  { value: "archivé", label: "Archivé" },
];

/** Ligne réelle de `ressel_products` (champs snake_case). */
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
};

function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : parseFloat(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

const eur = (value: number) => formatPrice(value, "EUR", "fr-FR");

function marginFor(product: ProductRow): { percent: number | null; net: number | null } {
  const sell = toNumber(product.sell_price) ?? 0;
  const rawCost = toNumber(product.cost_price);
  const cost = rawCost != null && rawCost > 0 ? rawCost : null;
  const input: MarginInput = {
    revenue: sell,
    productCost: cost,
    shippingCost: null,
    fees: null,
    feeLabel: `frais de paiement (test ${TEST_FEE_RATE * 100} % + ${eur(TEST_FEE_FIXED)})`,
  };
  const result = computeMargin(input);
  return {
    net: result.net,
    percent: result.net != null && sell > 0 ? Math.round((result.net / sell) * 100) : null,
  };
}

export default function ResselProducts() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [feedback, setFeedback] = useState<{ id: string; text: string; ok: boolean } | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const { data: products = [], isLoading, isError, isFetching, refetch } = useResselProducts();
  const { data: stores = [] } = useStores();
  const queryClient = useQueryClient();

  const storeId = (stores as any[])[0]?.id as string | undefined;
  const publicLinkFor = (product: ProductRow) =>
    storeId && product.public_product_id
      ? publicProductLink(storeId, product.public_product_id)
      : "";

  const rows = products as ProductRow[];

  const filtered = rows.filter((product) => {
    if (filter !== "all" && product.status !== filter) return false;
    if (search) {
      const term = search.toLowerCase();
      const name = String(product.name || "").toLowerCase();
      const category = String(product.category || "").toLowerCase();
      if (!name.includes(term) && !category.includes(term)) return false;
    }
    return true;
  });

  const activeProducts = rows.filter((p) => p.status === "actif").length;
  const knownMargins = rows
    .map(marginFor)
    .filter((m) => m.percent != null)
    .map((m) => m.percent as number);
  const avgMargin = knownMargins.length
    ? Math.round(knownMargins.reduce((sum, value) => sum + value, 0) / knownMargins.length)
    : null;
  const totalValue = rows.reduce(
    (sum, p) => sum + (toNumber(p.sell_price) ?? 0) * (toNumber(p.stock) ?? 0),
    0,
  );
  const outOfStock = rows.filter((p) => (toNumber(p.stock) ?? 0) === 0).length;

  const handlePublish = async (event: React.MouseEvent, product: ProductRow) => {
    event.stopPropagation();
    setFeedback(null);
    setPublishingId(product.id);
    try {
      if (!storeId) throw new Error("créez d'abord une boutique");
      await setResselProductPublication(product, storeId, "actif");
      queryClient.invalidateQueries({ queryKey: ["ressel"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setFeedback({ id: product.id, text: "Article publié dans la boutique publique.", ok: true });
    } catch (err: any) {
      setFeedback({ id: product.id, text: `Publication impossible : ${err?.message || "erreur"}`, ok: false });
    } finally {
      setPublishingId(null);
    }
  };

  const handleCopy = async (event: React.MouseEvent, product: ProductRow) => {
    event.stopPropagation();
    const link = publicLinkFor(product);
    if (!link) {
      setFeedback({ id: product.id, text: "Créez une boutique pour activer le lien public.", ok: false });
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setFeedback({ id: product.id, text: "Lien public copié.", ok: true });
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = link;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);
      setFeedback({
        id: product.id,
        text: copied ? "Lien public copié." : "Copie impossible : copiez le lien depuis la fiche produit.",
        ok: copied,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Catalogue Produits</h1>
        <p className="text-foreground/60 text-sm mt-1">Gérez votre inventaire de produits revendus</p>
      </div>

      {isError && (
        <ResselLoadError message="Impossible de charger le catalogue." retry={() => void refetch()} retrying={isFetching} />
      )}
      {!isLoading && !isError && (
        <KpiRow items={[
          { icon: Package, label: "Produits actifs", value: activeProducts.toString(), color: "from-emerald-400 to-teal-500" },
          { icon: TrendingUp, label: "Marge moyenne", value: avgMargin != null ? `${avgMargin} %` : "—", color: "from-blue-400 to-indigo-500" },
          { icon: AlertTriangle, label: "Ruptures", value: outOfStock.toString(), color: "from-red-400 to-rose-500" },
          { icon: Eye, label: "Valeur stock", value: eur(totalValue), color: "from-amber-400 to-orange-500" },
        ]} />
      )}

      <SearchFilters
        search={search} onSearchChange={setSearch}
        filter={filter} onFilterChange={setFilter}
        filterOptions={filterOptions}
        searchPlaceholder="Rechercher un produit..."
      />

      <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {filtered.map((product, index) => {
          const sell = toNumber(product.sell_price);
          const rawCost = toNumber(product.cost_price);
          const cost = rawCost != null && rawCost > 0 ? rawCost : null;
          const margin = marginFor(product);
          const stock = Math.max(0, Math.trunc(toNumber(product.stock) ?? 0));
          const imageValue = (product.image || "").trim();
          const images = Array.isArray(product.images) && product.images.length
            ? product.images
            : imageValue
              ? imageValue.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
              : ["📦"];
          // Un article n'est réellement « publié » que s'il possède une fiche
          // dans la boutique publique (voir resselPublish.ts). Le statut interne
          // `actif` décrit seulement le stock privé, pas la mise en ligne.
          const isPublished = Boolean(product.public_product_id);
          const cardFeedback = feedback?.id === product.id ? feedback : null;

          return (
            <div key={product.id}
              className="stagger-fade-in cursor-pointer"
              style={{ animationDelay: `${index * 30}ms` }}
              onClick={() => navigate(`/ressel/products/${product.id}`)}
            >
              <GlassCard className={cn(
                "p-4 transition-colors group hover:border-sky-500/30",
                product.status === "rupture" && "border-red-500/20",
                product.status === "archivé" && "opacity-60",
              )}>
                <div className="flex items-start justify-between mb-3">
                  <span className="text-3xl">
                    {images[0]?.startsWith("http") ? (
                      <img src={images[0]} alt={product.name} className="w-9 h-9 object-cover rounded" />
                    ) : (images[0] || "📦")}
                  </span>
                  <StatusBadge status={product.status || "inactif"} />
                </div>
                <h3 className="text-sm font-medium text-foreground group-hover:text-emerald-300 transition-colors truncate">{product.name}</h3>
                <p className="text-[11px] text-foreground/50 mt-0.5 truncate">
                  {product.category || "Catégorie non renseignée"} • {product.platform || "Plateforme non renseignée"}
                </p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-foreground/[0.06]">
                  <div className="text-[11px]">
                    <span className="text-foreground/60">Coût </span>
                    <span className={cost != null ? "text-foreground/80" : "text-amber-400"}>
                      {cost != null ? eur(cost) : "Non renseigné"}
                    </span>
                  </div>
                  <div className="text-[11px]">
                    <span className="text-foreground/60">Vente </span>
                    <span className="text-emerald-400 font-medium">{sell != null ? eur(sell) : "—"}</span>
                  </div>
                  <span className={cn(
                    "text-[10px] font-bold",
                    margin.percent != null ? "text-emerald-400" : "text-foreground/40",
                  )}>
                    {margin.percent != null ? `+${margin.percent} %` : "—"}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span className={cn(
                    "font-medium",
                    stock === 0 ? "text-red-400" : stock < 10 ? "text-amber-400" : "text-foreground/60",
                  )}>
                    Stock : {stock}
                  </span>
                  <span className="text-foreground/20">{product.added_date || product.created_at || "—"}</span>
                </div>

                <div className="mt-3 pt-2 border-t border-foreground/[0.06] flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={isPublished ? "outline" : "default"}
                    className="flex-1 h-7 text-[10px]"
                    onClick={(event) => handlePublish(event, product)}
                    disabled={isPublished || publishingId === product.id}
                  >
                    <Send className="w-3 h-3 mr-1" />
                    {isPublished ? "Publié" : "Publier"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-[10px]"
                    onClick={(event) => handleCopy(event, product)}
                    disabled={!storeId}
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>

                {cardFeedback && (
                  <p className={cn(
                    "mt-2 flex items-start gap-1 text-[10px]",
                    cardFeedback.ok ? "text-emerald-400" : "text-red-400",
                  )}>
                    {cardFeedback.ok
                      ? <CheckCircle2 className="w-3 h-3 shrink-0" />
                      : <AlertCircle className="w-3 h-3 shrink-0" />}
                    {cardFeedback.text}
                  </p>
                )}
                {margin.net == null && (
                  <p className="mt-1 text-[9px] text-amber-400/70">
                    Marge non calculable : coût d'achat manquant. Frais estimés {eur(paymentFee(sell ?? 0))}.
                  </p>
                )}
              </GlassCard>
            </div>
          );
        })}
      </div>

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="text-center py-12 text-foreground/50 text-sm">Aucun produit trouvé</div>
      )}
    </div>
  );
}
