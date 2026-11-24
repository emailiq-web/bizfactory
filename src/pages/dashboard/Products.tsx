import { useState, useEffect, useRef } from "react";
import { m } from "framer-motion";
import { useTranslation } from "../../lib/i18n";
import { Package, Search, Plus, Edit2, Trash2, ToggleLeft, ToggleRight, Upload, Download, AlertTriangle, Calculator, FileSpreadsheet } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { supabase } from "../../lib/supabase";
import {
  formatPrice, formatProfit, generateCSVTemplate, parseCSVWithHeaders, applyColumnMapping,
  CSV_FIELDS, type CSVField, type CSVColumnMapping, cn,
} from "../../lib/utils";
import { computeMargin, minimumPrice, paymentFee, TEST_FEE_RATE, TEST_FEE_FIXED } from "../../lib/margin";

const MAPPABLE_FIELDS: CSVField[] = ["name", "price", "cost_price", "stock", "category", "description"];

const FIELD_LABELS: Record<CSVField, string> = {
  name: "Nom",
  description: "Description",
  price: "Prix",
  cost_price: "Prix de revient",
  compare_at_price: "Prix comparé",
  category: "Catégorie",
  stock: "Stock",
  low_stock_threshold: "Seuil de stock faible",
  sku: "SKU",
  tags: "Étiquettes",
  is_physical: "Produit physique",
  weight: "Poids",
};

const HEADER_ALIASES: Record<string, CSVField> = {
  nom: "name", "nom du produit": "name", produit: "name", product: "name",
  description: "description", desc: "description",
  prix: "price", "prix de vente": "price",
  "prix de revient": "cost_price", cout: "cost_price", "coût": "cost_price", "cost price": "cost_price",
  categorie: "category", "catégorie": "category",
  stock: "stock", quantite: "stock", "quantité": "stock",
  sku: "sku", reference: "sku", référence: "sku",
  tags: "tags", etiquettes: "tags", "étiquettes": "tags",
  poids: "weight", weight: "weight",
};

function guessColumnMapping(headers: string[]): CSVColumnMapping {
  const mapping: CSVColumnMapping = {};
  headers.forEach((header) => {
    const normalized = header.trim().toLowerCase();
    const canonical = normalized.replace(/[\s-]+/g, "_");
    const field = (CSV_FIELDS as readonly string[]).find((f) => f === canonical)
      ?? HEADER_ALIASES[normalized]
      ?? HEADER_ALIASES[canonical];
    if (field) mapping[field as CSVField] = header;
  });
  return mapping;
}

export default function Products() {
  const { t } = useTranslation();
  const [products, setProducts] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editProduct, setEditProduct] = useState<any>(null);
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [columnMapping, setColumnMapping] = useState<CSVColumnMapping>({});
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [importing, setImporting] = useState(false);
  const [calcProduct, setCalcProduct] = useState<any>(null);
  const [calcPrice, setCalcPrice] = useState("");
  const [calcCost, setCalcCost] = useState("");
  const [targetMargin, setTargetMargin] = useState("40");
  const [productNotice, setProductNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.from("products").select("*").then(({ data: prods, error }) => {
      if (!error) setProducts(prods || []);
    });
    supabase.from("stores").select("*").then(({ data: sts, error }) => {
      if (!error) setStores(sts || []);
    });
  }, []);

  const filtered = products.filter((p) => {
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    return true;
  });

  const getStoreName = (id: string) => stores.find((s) => s.id === id)?.name || "—";
  const getStoreCurrency = (storeId: string) => {
    const s = stores.find((st) => st.id === storeId);
    return s?.currency || "USD";
  };

  const toggleStatus = async (p: any) => {
    const ns = p.status === "active" ? "draft" : "active";
    await supabase.from("products").update({ status: ns }).eq("id", p.id);
    setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, status: ns } : x)));
  };

  const handleDelete = async (id: string) => {
    await supabase.from("products").delete().eq("id", id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const openNewProduct = () => {
    if (stores.length === 0) {
      setProductNotice("Créez d’abord une boutique dans « Ma boutique » avant d’ajouter un article.");
      return;
    }
    setProductNotice("");
    setEditProduct({
      name: "", description: "", price: 0, cost_price: "", stock: 1,
      condition: "Bon état", image_url: "", category: "", sku: "",
      low_stock_threshold: "", store_id: stores[0].id, status: "draft",
    });
  };

  /** Enregistre l'article et, à la publication, copie le vrai lien public /store/:id. */
  const saveProduct = async (status: "active" | "draft") => {
    if (!editProduct) return;
    const storeId = editProduct.store_id || stores[0]?.id;
    const payload: Record<string, unknown> = {
      name: String(editProduct.name || "").trim(),
      description: String(editProduct.description || ""),
      price: Number(editProduct.price) || 0,
      cost_price: editProduct.cost_price === "" || editProduct.cost_price == null
        ? null
        : Number(editProduct.cost_price),
      stock: Math.max(0, Number(editProduct.stock) || 0),
      condition: String(editProduct.condition || ""),
      image_url: String(editProduct.image_url || ""),
      category: String(editProduct.category || ""),
      sku: String(editProduct.sku || ""),
      low_stock_threshold: editProduct.low_stock_threshold === "" || editProduct.low_stock_threshold == null
        ? null
        : Number(editProduct.low_stock_threshold),
      status,
    };
    if (storeId) payload.store_id = storeId;
    if (!payload.name) {
      setProductNotice("Indiquez le titre de l’article avant de l’enregistrer.");
      return;
    }

    if (editProduct.id) {
      const { data, error } = await supabase
        .from("products").update(payload).eq("id", editProduct.id).select().single();
      if (error) {
        setProductNotice(`Enregistrement impossible : ${error.message}`);
        return;
      }
      setProducts((prev) => prev.map((p) => (p.id === data.id ? data : p)));
    } else {
      const { data, error } = await supabase
        .from("products").insert(payload).select().single();
      if (error) {
        setProductNotice(`Création impossible : ${error.message}`);
        return;
      }
      setProducts((prev) => [data, ...prev]);
    }

    if (status === "active" && storeId) {
      const link = `${window.location.origin}/store/${storeId}`;
      try {
        await navigator.clipboard.writeText(link);
        setProductNotice(`Article publié. Lien public copié : ${link}`);
      } catch {
        setProductNotice(`Article publié. Lien public : ${link}`);
      }
    } else {
      setProductNotice("Brouillon enregistré. Publiez l’article pour obtenir le lien public.");
    }
    setEditProduct(null);
  };

  const importPreview = applyColumnMapping(csvRows, columnMapping);

  const resetImport = () => {
    setCsvText("");
    setCsvHeaders([]);
    setCsvRows([]);
    setColumnMapping({});
    setImportError("");
    setImportSuccess("");
  };

  const handleCsvText = (text: string) => {
    const { headers, rows } = parseCSVWithHeaders(text);
    setCsvText(text);
    setCsvHeaders(headers);
    setCsvRows(rows);
    setColumnMapping(guessColumnMapping(headers));
    setImportError("");
    setImportSuccess("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => handleCsvText((ev.target?.result as string) || "");
    reader.readAsText(file);
  };

  const handleMappingChange = (field: CSVField, header: string) => {
    setColumnMapping((prev) => {
      const next = { ...prev };
      if (header) next[field] = header;
      else delete next[field];
      return next;
    });
    setImportSuccess("");
    setImportError("");
  };

  const handleImport = async () => {
    setImportError("");
    setImportSuccess("");
    if (!columnMapping.name) {
      setImportError("Veuillez associer la colonne « Nom » avant d'importer.");
      return;
    }
    if (importPreview.length === 0) {
      setImportError("Aucune ligne valide à importer. Vérifiez le fichier et la correspondance des colonnes.");
      return;
    }
    setImporting(true);
    try {
      const { data: created, error: impErr } = await supabase.from("products").insert(importPreview).select();
      if (impErr) throw impErr;
      const count = created?.length ?? importPreview.length;
      setProducts((prev) => [...prev, ...(created || [])]);
      resetImport();
      setImportSuccess(`${count} produit${count > 1 ? "s" : ""} importé${count > 1 ? "s" : ""} avec succès.`);
    } catch (err: any) {
      setImportError(`Échec de l'import : ${err?.message || "erreur inconnue"}`);
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([generateCSVTemplate()], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "products_template.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const marginInfo = (p: any) => {
    if (p.cost_price === undefined || p.cost_price === null) return null;
    const info = formatProfit(p.price, p.cost_price);
    return info;
  };

  const getLowStockCount = () => {
    return products.filter((p) => {
      if (p.status !== "active") return false;
      const t = p.low_stock_threshold ?? 10;
      return p.stock > 0 && p.stock <= t;
    }).length;
  };

  const calcResult = (() => {
    const p = parseFloat(calcPrice);
    const c = parseFloat(calcCost);
    if (isNaN(p) || isNaN(c) || p <= 0) return null;
    return formatProfit(p, c);
  })();

  const calcTarget = Number(targetMargin) / 100;
  const calcMinimum = Number.isFinite(calcTarget) && calcTarget > 0 && calcTarget < 1
    ? minimumPrice(Number(calcCost), TEST_FEE_RATE, TEST_FEE_FIXED, calcTarget)
    : null;
  const calcDetailedMargin = (() => {
    const p = parseFloat(calcPrice);
    const c = parseFloat(calcCost);
    if (isNaN(p) || p <= 0 || isNaN(c)) return null;
    return computeMargin({ revenue: p, productCost: c, fees: paymentFee(p), feeLabel: "frais de paiement estimés" });
  })();

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-grotesk text-2xl font-bold">{t("products.title")}</h1>
            {getLowStockCount() > 0 && (
              <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30 gap-1">
                <AlertTriangle className="w-3 h-3" />
                {getLowStockCount()} low stock
              </Badge>
            )}
          </div>
          <p className="text-foreground/50 text-sm mt-1">{products.length} {t("products.count")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowImport(true)} className="gap-2">
            <Upload className="w-4 h-4" /> CSV
          </Button>
          <Button className="gap-2" onClick={openNewProduct}>
            <Plus className="w-4 h-4" /> {t("products.add")}
          </Button>
        </div>
      </div>

      {productNotice && (
        <div className="mb-5 rounded-xl border border-purple-500/20 bg-purple-500/10 px-4 py-3 text-xs text-purple-200 break-all">
          {productNotice}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-6">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/20" />
          <Input placeholder={t("products.search")} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36">
          <option value="all">{t("products.all")}</option>
          <option value="active">{t("products.active")}</option>
          <option value="draft">{t("products.draft")}</option>
          <option value="archived">{t("products.archived")}</option>
        </Select>
      </div>

      {/* Table */}
      <GlassCard className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-foreground/5 text-foreground/60 text-xs uppercase tracking-wider">
                <th className="text-left p-4 font-medium">{t("products.product")}</th>
                <th className="text-left p-4 font-medium">{t("products.store")}</th>
                <th className="text-left p-4 font-medium">{t("products.price")}</th>
                <th className="text-left p-4 font-medium">Marge</th>
                <th className="text-left p-4 font-medium">{t("products.stock")}</th>
                <th className="text-left p-4 font-medium">{t("products.status")}</th>
                <th className="text-right p-4 font-medium">{t("products.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => {
                const mi = marginInfo(p);
                return (
                  <m.tr
                    key={p.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className="border-b border-foreground/5 last:border-0 hover:bg-foreground/[0.02] transition-colors"
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4 text-purple-400" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{p.name}</p>
                          <p className="text-xs text-foreground/60">{p.category}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-foreground/50">{getStoreName(p.store_id)}</td>
                    <td className="p-4">
                      <span className="font-semibold">{formatPrice(p.price, getStoreCurrency(p.store_id))}</span>
                      {p.compare_at_price && <span className="text-xs text-foreground/50 line-through ml-1">{formatPrice(p.compare_at_price, getStoreCurrency(p.store_id))}</span>}
                    </td>
                    <td className="p-4">
                      {mi ? (
                        <div>
                          <span className={cn("text-xs font-medium", mi.margin >= 40 ? "text-emerald-400" : mi.margin >= 20 ? "text-amber-400" : "text-red-400")}>
                            {mi.margin.toFixed(1)}%
                          </span>
                          <span className="text-xs text-foreground/60 ml-1">({formatPrice(mi.profit, getStoreCurrency(p.store_id))})</span>
                        </div>
                      ) : (
                        <button onClick={() => { setCalcProduct(p); setCalcPrice(String(p.price)); setCalcCost(String(p.cost_price || "")); }} className="text-xs text-foreground/50 hover:text-purple-400 transition-colors">
                          <Calculator className="w-3.5 h-3.5 inline mr-1" />Set cost
                        </button>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          p.stock === 0 ? "text-red-400" :
                          p.low_stock_threshold && p.stock <= p.low_stock_threshold && p.stock > 0 ? "text-amber-400" :
                          "text-foreground/70"
                        )}>{p.stock}</span>
                        {p.low_stock_threshold && p.stock > 0 && p.stock <= p.low_stock_threshold && (
                          <AlertTriangle className="w-3 h-3 text-amber-400" />
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={cn(
                        "text-xs px-2 py-0.5 rounded-full",
                        p.status === "active" ? "text-green-400 bg-green-500/10 border border-green-500/20" :
                        p.status === "draft" ? "text-foreground/50 bg-foreground/5 border border-foreground/10" :
                        "text-red-400 bg-red-500/10 border border-red-500/20"
                      )}>{p.status}</span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => { setCalcProduct(p); setCalcPrice(String(p.price)); setCalcCost(String(p.cost_price || "")); }} aria-label={`Calculer la marge de ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/10 text-foreground/70 hover:text-foreground transition-colors">
                          <Calculator className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => toggleStatus(p)} aria-label={`${p.status === "active" ? "Mettre en pause" : "Activer"} ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/10 text-foreground/70 hover:text-foreground transition-colors">
                          {p.status === "active" ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                        </button>
                        <button type="button" onClick={() => setEditProduct({ ...p })} aria-label={`Modifier ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/10 text-foreground/70 hover:text-foreground transition-colors">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => handleDelete(p.id)} aria-label={`Supprimer ${p.name}`} className="p-2 rounded-lg hover:bg-red-500/10 text-foreground/70 hover:text-red-400 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </m.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-foreground/50">
            <Package className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm">{t("products.no_products")}</p>
          </div>
        )}
      </GlassCard>

      {/* Edit Dialog */}
      <Dialog open={!!editProduct} onOpenChange={(o) => !o && setEditProduct(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editProduct?.id ? t("products.edit_title") : t("products.add_title")}</DialogTitle></DialogHeader>
          {editProduct && (
            <div className="space-y-4">
              {!editProduct.id && (
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">Boutique</label>
                  <Select value={editProduct.store_id || ""} onChange={(e) => setEditProduct({ ...editProduct, store_id: e.target.value })}>
                    {stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}
                  </Select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.name")}</label>
                  <Input value={editProduct.name} onChange={(e) => setEditProduct({ ...editProduct, name: e.target.value })} placeholder="Ex. Veste en jean Levi’s 501" />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.price")}</label>
                  <Input type="number" value={editProduct.price} onChange={(e) => setEditProduct({ ...editProduct, price: parseFloat(e.target.value) || 0 })} />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">Coût d’achat (facultatif)</label>
                  <Input type="number" value={editProduct.cost_price ?? ""} onChange={(e) => setEditProduct({ ...editProduct, cost_price: e.target.value ? parseFloat(e.target.value) : "" })} placeholder="Ex. 12" />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.compare_price")}</label>
                  <Input type="number" value={editProduct.compare_at_price || ""} onChange={(e) => setEditProduct({ ...editProduct, compare_at_price: parseFloat(e.target.value) || undefined })} />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.category")}</label>
                  <Input value={editProduct.category || ""} onChange={(e) => setEditProduct({ ...editProduct, category: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">État</label>
                  <Select value={editProduct.condition || ""} onChange={(e) => setEditProduct({ ...editProduct, condition: e.target.value })}>
                    <option value="">Non précisé</option>
                    <option>Comme neuf</option>
                    <option>Bon état</option>
                    <option>Usé</option>
                    <option>Pièce unique</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.stock")}</label>
                  <Input type="number" value={editProduct.stock} onChange={(e) => setEditProduct({ ...editProduct, stock: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">Low stock alert</label>
                  <Input type="number" value={editProduct.low_stock_threshold ?? ""} onChange={(e) => setEditProduct({ ...editProduct, low_stock_threshold: e.target.value ? parseInt(e.target.value) : undefined })} placeholder="e.g. 10" />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.sku")}</label>
                  <Input value={editProduct.sku} onChange={(e) => setEditProduct({ ...editProduct, sku: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.description")}</label>
                  <textarea value={editProduct.description} onChange={(e) => setEditProduct({ ...editProduct, description: e.target.value })} rows={3} className="w-full rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2 text-sm text-foreground placeholder:text-foreground/20 focus:outline-none focus:border-purple-500/50 transition-colors resize-none" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.image_url")}</label>
                  <Input value={editProduct.image_url || ""} onChange={(e) => setEditProduct({ ...editProduct, image_url: e.target.value })} placeholder="https://..." />
                </div>
              </div>
              {/* Aperçu : ce que verra l'acheteur avant publication */}
              <div className="glass rounded-xl p-3 flex gap-3 items-start">
                {editProduct.image_url ? (
                  <img src={editProduct.image_url} alt="Aperçu de l’article" className="w-16 h-16 rounded-lg object-cover" />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-foreground/5 grid place-items-center text-xl">📷</div>
                )}
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-sm truncate">{editProduct.name || "Titre de l’article"}</p>
                  <p className="text-foreground/50">{editProduct.condition || "État non précisé"} · stock {Number(editProduct.stock) || 0} · {formatPrice(Number(editProduct.price) || 0, getStoreCurrency(editProduct.store_id))}</p>
                  {editProduct.cost_price !== "" && editProduct.cost_price != null ? (
                    <p className="text-emerald-400 mt-1">
                      Gain estimé : {formatPrice(
                        computeMargin({
                          revenue: Number(editProduct.price) || 0,
                          productCost: Number(editProduct.cost_price),
                          fees: paymentFee(Number(editProduct.price) || 0),
                          feeLabel: "frais de paiement estimés",
                        }).net ?? 0,
                        getStoreCurrency(editProduct.store_id),
                      )} · frais de port non déduits
                    </p>
                  ) : (
                    <p className="text-amber-400 mt-1">Coût d’achat non renseigné : la marge ne pourra pas être calculée.</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => saveProduct("draft")}>
                  Enregistrer le brouillon
                </Button>
                <Button onClick={() => saveProduct("active")}>
                  Publier et copier le lien
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Import CSV Dialog */}
      <Dialog open={showImport} onOpenChange={(o) => { if (!o) { setShowImport(false); resetImport(); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-purple-400" />
              Import CSV
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Button variant="outline" onClick={downloadTemplate} className="gap-2 w-full">
              <Download className="w-4 h-4" /> Télécharger le modèle CSV
            </Button>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Importer un fichier CSV</label>
              <input ref={fileRef} type="file" accept=".csv" onChange={handleFileUpload} className="w-full text-sm text-foreground/50 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-purple-500/10 file:text-purple-400 hover:file:bg-purple-500/20 cursor-pointer" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Ou coller les données CSV</label>
              <textarea value={csvText} onChange={(e) => handleCsvText(e.target.value)} rows={5} className="w-full rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2 text-sm text-foreground font-mono placeholder:text-foreground/20 focus:outline-none focus:border-purple-500/50 transition-colors resize-none" placeholder="name,description,price,cost_price,..." />
            </div>

            {csvHeaders.length > 0 && (
              <div className="glass rounded-lg p-3">
                <p className="text-xs font-medium text-foreground/80 mb-2">Colonnes détectées ({csvHeaders.length}) : {csvHeaders.join(" · ")}</p>
                <p className="text-[11px] text-foreground/50 mb-3">Vérifiez la correspondance des colonnes avant l'import.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {MAPPABLE_FIELDS.map((field) => (
                    <div key={field}>
                      <label className="text-[11px] text-foreground/60 mb-1 block">{FIELD_LABELS[field]}</label>
                      <Select value={columnMapping[field] || ""} onChange={(e) => handleMappingChange(field, e.target.value)} className="h-8 text-xs">
                        <option value="">— Ignorer —</option>
                        {csvHeaders.map((header) => <option key={header} value={header}>{header}</option>)}
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {csvRows.length > 0 && (
              <div className="glass rounded-lg p-3">
                <p className="text-xs text-emerald-400 mb-2">Aperçu des produits après correction ({importPreview.length})</p>
                {importPreview.length === 0 ? (
                  <p className="text-xs text-amber-400">Aucune ligne exploitable avec cette correspondance.</p>
                ) : (
                  <ul className="text-xs text-foreground/60 space-y-1 max-h-36 overflow-y-auto">
                    {importPreview.map((p, i) => (
                      <li key={i} className="flex flex-col gap-0.5 py-1 border-b border-foreground/5 last:border-0">
                        <span className="flex items-center gap-2">
                          <span className="text-purple-400 font-medium">{p.name}</span>
                          <span className="text-foreground/50">—</span>
                          <span>{formatPrice(p.price || 0)}</span>
                          {p.cost_price !== undefined && <span className="text-foreground/50">(revient : {formatPrice(p.cost_price)})</span>}
                          <span className="text-foreground/50">stock : {p.stock ?? 0}</span>
                        </span>
                        {(p.category || p.description) && (
                          <span className="text-[11px] text-foreground/50 truncate">
                            {[p.category, p.description].filter(Boolean).join(" — ")}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {importError && <p className="text-xs text-red-400 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">{importError}</p>}
            {importSuccess && <p className="text-xs text-emerald-400 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2">{importSuccess}</p>}

            <Button className="w-full gap-2" onClick={handleImport} disabled={importPreview.length === 0 || !columnMapping.name || importing}>
              {importing ? "Importation en cours..." : `Importer ${importPreview.length} produit${importPreview.length > 1 ? "s" : ""}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Margin Calculator Dialog */}
      <Dialog open={!!calcProduct && !editProduct} onOpenChange={(o) => { if (!o) setCalcProduct(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-purple-400" />
              Margin Calculator — {calcProduct?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Selling price</label>
              <Input type="number" value={calcPrice} onChange={(e) => setCalcPrice(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Coût d’achat</label>
              <Input type="number" value={calcCost} onChange={(e) => setCalcCost(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Gain visé (%)</label>
              <Input type="number" min={1} max={90} value={targetMargin} onChange={(e) => setTargetMargin(e.target.value)} />
            </div>
            {calcMinimum !== null && (
              <p className="rounded-xl border border-purple-500/20 bg-purple-500/10 p-3 text-xs text-purple-100">
                Prix de vente minimum pour dégager {targetMargin || "0"} % : <strong>{formatPrice(calcMinimum)}</strong>
                <span className="block text-purple-200/70 mt-1">
                  Frais de paiement estimés à {TEST_FEE_RATE * 100} % + {formatPrice(TEST_FEE_FIXED)} · frais de port non inclus.
                </span>
              </p>
            )}
            {calcDetailedMargin && (
              <p className="text-xs text-foreground/60">
                À {formatPrice(Number(calcPrice) || 0)}, gain net estimé :{" "}
                <strong className={calcDetailedMargin.net === null ? "text-amber-400" : "text-emerald-400"}>
                  {calcDetailedMargin.net === null
                    ? `coût manquant (${calcDetailedMargin.missing.join(", ")})`
                    : formatPrice(calcDetailedMargin.net)}
                </strong>
                {calcDetailedMargin.estimated.length > 0 && ` · ${calcDetailedMargin.estimated.join(", ")} estimés`}
              </p>
            )}
            {calcResult && (
              <GlassCard className="p-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-emerald-400">{formatPrice(calcResult.profit)}</p>
                    <p className="text-xs text-foreground/60">Profit</p>
                  </div>
                  <div>
                    <p className={cn("text-2xl font-bold", calcResult.margin >= 40 ? "text-emerald-400" : calcResult.margin >= 20 ? "text-amber-400" : "text-red-400")}>
                      {calcResult.margin.toFixed(1)}%
                    </p>
                    <p className="text-xs text-foreground/60">Margin</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-purple-400">{calcResult.markup.toFixed(1)}%</p>
                    <p className="text-xs text-foreground/60">Markup</p>
                  </div>
                </div>
              </GlassCard>
            )}
            {calcProduct && calcCost && (
              <Button className="w-full" onClick={async () => {
                await supabase.from("products").update({ cost_price: parseFloat(calcCost) || undefined }).eq("id", calcProduct.id);
                setProducts((prev) => prev.map((p) => p.id === calcProduct.id ? { ...p, cost_price: parseFloat(calcCost) || undefined } : p));
                setCalcProduct(null);
              }}>
                Save cost price
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

