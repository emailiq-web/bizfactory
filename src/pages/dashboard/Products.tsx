import { useState, useEffect, useRef, type ChangeEvent } from "react";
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
  formatPrice, generateCSVTemplate, parseCSVWithHeaders, applyColumnMapping,
  CSV_FIELDS, type CSVField, type CSVColumnMapping, cn,
} from "../../lib/utils";
import { computeMargin, minimumPrice, paymentFee, TEST_FEE_RATE, TEST_FEE_FIXED } from "../../lib/margin";
import { archiveStoreProduct, importStoreProducts, upsertStoreProduct } from "../../lib/storeCatalog";
import { publishAndVerifyStore } from "../../lib/storePublication";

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

const PAGE_SIZE = 20;

type ProductRow = Record<string, any>;

export default function Products() {
  const { t } = useTranslation();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [stores, setStores] = useState<ProductRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editProduct, setEditProduct] = useState<ProductRow | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [columnMapping, setColumnMapping] = useState<CSVColumnMapping>({});
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [importing, setImporting] = useState(false);
  const [calcProduct, setCalcProduct] = useState<ProductRow | null>(null);
  const [calcPrice, setCalcPrice] = useState("");
  const [calcCost, setCalcCost] = useState("");
  const [calcSaving, setCalcSaving] = useState(false);
  const [calcNotice, setCalcNotice] = useState("");
  const [targetMargin, setTargetMargin] = useState("40");
  const [productNotice, setProductNotice] = useState("");
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.from("products").select("*").order("created_at", { ascending: false }).then(({ data: prods, error }) => {
      if (!error) setProducts(prods || []);
    });
    supabase.from("stores").select("*").order("created_at", { ascending: false }).then(({ data: sts, error }) => {
      if (!error) setStores(sts || []);
    });
  }, []);

  useEffect(() => { setPage(1); }, [search, statusFilter]);

  const filtered = products.filter((p) => {
    if (search && !String(p.name || "").toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const getStoreName = (id: string) => stores.find((s) => s.id === id)?.name || "—";
  const getStoreCurrency = (storeId: string) => {
    const s = stores.find((st) => st.id === storeId);
    return s?.currency || "EUR";
  };
  const getLowStockCount = () =>
    products.filter((p) => p.status === "active" && p.low_stock_threshold != null && Number(p.stock) <= Number(p.low_stock_threshold)).length;

  const marginInfo = (p: ProductRow) => {
    if (p.cost_price == null || p.cost_price === "") return null;
    const result = computeMargin({
      revenue: Number(p.price) || 0,
      productCost: Number(p.cost_price),
      fees: paymentFee(Number(p.price) || 0),
      feeLabel: "frais de paiement estimés",
    });
    if (result.net == null) return null;
    const margin = p.price > 0 ? (result.net / Number(p.price)) * 100 : 0;
    return { profit: result.net, margin };
  };

  const toggleStatus = async (p: ProductRow) => {
    const storeId = p.store_id;
    if (!storeId) return;
    const nextStatus = p.status === "active" ? "draft" : "active";
    setProductNotice("");
    try {
      const saved = await upsertStoreProduct(storeId, p.id, { ...p, status: nextStatus });
      setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...saved } : x)));
      if (nextStatus === "active") {
        const link = await publishAndVerifyStore(storeId);
        setProductNotice(`Produit publié. Lien public vérifié : ${link}`);
      } else {
        setProductNotice("Produit repassé en brouillon.");
      }
    } catch (err: any) {
      setProductNotice(err?.message || "Impossible de modifier le statut du produit.");
    }
  };

  const handleDelete = async (id: string) => {
    setProductNotice("");
    try {
      const saved = await archiveStoreProduct(id);
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...saved } : p)));
      setProductNotice("Produit archivé. Il reste conservé dans l'historique.");
    } catch (err: any) {
      setProductNotice(err?.message || "Impossible d'archiver le produit.");
    }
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

  const saveProduct = async (status: "active" | "draft") => {
    if (!editProduct) return;
    const storeId = editProduct.store_id || stores[0]?.id;
    if (!storeId) { setProductNotice("Sélectionnez une boutique avant d’enregistrer le produit."); return; }
    const name = String(editProduct.name || "").trim();
    if (!name) { setProductNotice("Indiquez le titre de l’article avant de l’enregistrer."); return; }
    const payload = {
      name,
      description: String(editProduct.description || ""),
      price: Number(editProduct.price) || 0,
      cost_price: editProduct.cost_price === "" || editProduct.cost_price == null ? null : Number(editProduct.cost_price),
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

    setSaving(true);
    setProductNotice("");
    try {
      const saved = await upsertStoreProduct(storeId, editProduct.id ?? null, payload);
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists
          ? prev.map((p) => (p.id === saved.id ? { ...p, ...saved } : p))
          : [{ ...(saved as ProductRow) }, ...prev];
      });
      if (status === "active") {
        const link = await publishAndVerifyStore(storeId);
        try { await navigator.clipboard.writeText(link); setProductNotice(`Article publié. Lien public vérifié et copié : ${link}`); }
        catch { setProductNotice(`Article publié. Lien public vérifié : ${link}`); }
      } else {
        setProductNotice("Brouillon enregistré. Publiez l’article pour obtenir le lien public.");
      }
      setEditProduct(null);
    } catch (err: any) {
      setProductNotice(err?.message || "Enregistrement impossible. Réessayez.");
    } finally {
      setSaving(false);
    }
  };

  const calcDetailedMargin = (() => {
    const p = parseFloat(calcPrice);
    const c = parseFloat(calcCost);
    if (isNaN(p) || p <= 0 || isNaN(c)) return null;
    return computeMargin({ revenue: p, productCost: c, fees: paymentFee(p), feeLabel: "frais de paiement estimés" });
  })();
  const calcMinimumValue = (() => {
    const c = parseFloat(calcCost);
    const target = parseFloat(targetMargin) / 100;
    if (isNaN(c) || c < 0 || isNaN(target)) return null;
    return minimumPrice(c, TEST_FEE_RATE, TEST_FEE_FIXED, target);
  })();
  const calcResultValue = (() => {
    if (!calcDetailedMargin || calcDetailedMargin.net == null) return null;
    const price = parseFloat(calcPrice);
    const cost = parseFloat(calcCost);
    const margin = price > 0 ? (calcDetailedMargin.net / price) * 100 : 0;
    const markup = cost > 0 ? (calcDetailedMargin.net / cost) * 100 : 0;
    return { profit: calcDetailedMargin.net, margin, markup };
  })();

  const resetImport = () => {
    setCsvText(""); setCsvHeaders([]); setCsvRows([]); setColumnMapping({});
    setImportError(""); setImportSuccess(""); if (fileRef.current) fileRef.current.value = "";
  };
  const downloadTemplate = () => {
    const blob = new Blob([generateCSVTemplate()], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "produits-modele.csv"; a.click(); URL.revokeObjectURL(url);
  };
  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { const text = String(ev.target?.result || ""); setCsvText(text); handleCsvText(text); };
    reader.readAsText(file);
  };
  const handleCsvText = (text: string) => {
    setCsvText(text); setImportError(""); setImportSuccess("");
    const parsed = parseCSVWithHeaders(text);
    setCsvHeaders(parsed.headers); setCsvRows(parsed.rows); setColumnMapping(guessColumnMapping(parsed.headers));
  };
  const handleMappingChange = (field: CSVField, header: string) => {
    setColumnMapping((prev) => {
      const next = { ...prev };
      if (!header) delete next[field]; else next[field] = header;
      return next;
    });
  };
  const importPreview = applyColumnMapping(csvRows, columnMapping).filter((p) => p.name);

  const handleImport = async () => {
    if (!stores[0]?.id) { setImportError("Créez d’abord une boutique avant d’importer des produits."); return; }
    if (importPreview.length === 0) { setImportError("Aucune ligne exploitable. Vérifiez la correspondance des colonnes."); return; }
    setImporting(true); setImportError(""); setImportSuccess("");
    try {
      const result = await importStoreProducts(stores[0].id, importPreview as Record<string, unknown>[]);
      setProducts((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        result.inserted.forEach((p) => byId.set(p.id, { ...byId.get(p.id), ...p }));
        return Array.from(byId.values()).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
      });
      const dup = result.skipped_count > 0 ? ` (${result.skipped_count} doublon(s) ignoré(s))` : "";
      setImportSuccess(`${result.inserted_count} produit(s) importé(s)${dup}.`);
      setCsvText(""); setCsvRows([]); setCsvHeaders([]); setColumnMapping({});
      if (fileRef.current) fileRef.current.value = "";
    } catch (err: any) {
      setImportError(err?.message || "L'import a échoué. Réessayez.");
    } finally {
      setImporting(false);
    }
  };

  const lowStockCount = getLowStockCount();

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-grotesk text-2xl font-bold">{t("products.title")}</h1>
            {lowStockCount > 0 && (
              <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30 gap-1">
                <AlertTriangle className="w-3 h-3" />
                {lowStockCount} low stock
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
              {pageItems.map((p, i) => {
                const mi = marginInfo(p);
                return (
                  <m.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="border-b border-foreground/5 last:border-0 hover:bg-foreground/[0.02] transition-colors">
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
                          <span className={cn("text-xs font-medium", mi.margin >= 40 ? "text-emerald-400" : mi.margin >= 20 ? "text-amber-400" : "text-red-400")}>{mi.margin.toFixed(1)}%</span>
                          <span className="text-xs text-foreground/60 ml-1">({formatPrice(mi.profit, getStoreCurrency(p.store_id))})</span>
                        </div>
                      ) : (
                        <button onClick={() => { setCalcProduct(p); setCalcPrice(String(p.price)); setCalcCost(String(p.cost_price || "")); setCalcNotice(""); }} className="text-xs text-foreground/50 hover:text-purple-400 transition-colors">
                          <Calculator className="w-3.5 h-3.5 inline mr-1" />Set cost
                        </button>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className={cn(p.stock === 0 ? "text-red-400" : p.low_stock_threshold != null && p.stock <= p.low_stock_threshold ? "text-amber-400" : "text-foreground/70")}>{p.stock}</span>
                        {p.low_stock_threshold != null && p.stock > 0 && p.stock <= p.low_stock_threshold && <AlertTriangle className="w-3 h-3 text-amber-400" />}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={cn("text-xs px-2 py-0.5 rounded-full", p.status === "active" ? "text-green-400 bg-green-500/10 border border-green-500/20" : p.status === "draft" ? "text-foreground/50 bg-foreground/5 border border-foreground/10" : "text-red-400 bg-red-500/10 border border-red-500/20")}>{p.status}</span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => { setCalcProduct(p); setCalcPrice(String(p.price)); setCalcCost(String(p.cost_price || "")); setCalcNotice(""); }} aria-label={`Calculer la marge de ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/10 text-foreground/70 hover:text-foreground transition-colors"><Calculator className="w-4 h-4" /></button>
                        <button type="button" onClick={() => toggleStatus(p)} aria-label={`${p.status === "active" ? "Mettre en pause" : "Activer"} ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/10 text-foreground/70 hover:text-foreground transition-colors">{p.status === "active" ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}</button>
                        <button type="button" onClick={() => setEditProduct({ ...p })} aria-label={`Modifier ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/10 text-foreground/70 hover:text-foreground transition-colors"><Edit2 className="w-4 h-4" /></button>
                        <button type="button" onClick={() => handleDelete(p.id)} aria-label={`Archiver ${p.name}`} className="p-2 rounded-lg hover:bg-red-500/10 text-foreground/70 hover:text-red-400 transition-colors"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </m.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-foreground/50"><Package className="w-8 h-8 mx-auto mb-2" /><p className="text-sm">{t("products.no_products")}</p></div>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-foreground/5 px-4 py-3 text-xs text-foreground/60">
            <span>Page {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Précédent</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Suivant</Button>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Edit / Add Product */}
      <Dialog open={!!editProduct} onOpenChange={(o) => !o && setEditProduct(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editProduct?.id ? t("products.edit_product") : t("products.new_product")}</DialogTitle>
          </DialogHeader>
          {editProduct && (
            <div className="space-y-4">
              {!editProduct.id && stores.length > 0 && (
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">Boutique</label>
                  <Select value={editProduct.store_id || stores[0].id} onChange={(e) => setEditProduct({ ...editProduct, store_id: e.target.value })}>
                    {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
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
                  <Input type="number" value={editProduct.cost_price ?? ""} onChange={(e) => setEditProduct({ ...editProduct, cost_price: e.target.value === "" ? "" : parseFloat(e.target.value) || 0 })} placeholder="Ex. 12" />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.stock")}</label>
                  <Input type="number" value={editProduct.stock} onChange={(e) => setEditProduct({ ...editProduct, stock: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">État</label>
                  <Select value={editProduct.condition || "Bon état"} onChange={(e) => setEditProduct({ ...editProduct, condition: e.target.value })}>
                    <option value="Neuf avec étiquette">Neuf avec étiquette</option>
                    <option value="Neuf sans étiquette">Neuf sans étiquette</option>
                    <option value="Très bon état">Très bon état</option>
                    <option value="Bon état">Bon état</option>
                    <option value="Satisfaisant">Satisfaisant</option>
                  </Select>
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-foreground/50 mb-1 block">Photo (URL)</label>
                  <Input value={editProduct.image_url || ""} onChange={(e) => setEditProduct({ ...editProduct, image_url: e.target.value })} placeholder="https://..." />
                  <p className="mt-1 text-[11px] text-foreground/40">Photo nette, fond simple, bonne lumière. Format portrait conseillé.</p>
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.category")}</label>
                  <Input value={editProduct.category || ""} onChange={(e) => setEditProduct({ ...editProduct, category: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">SKU</label>
                  <Input value={editProduct.sku || ""} onChange={(e) => setEditProduct({ ...editProduct, sku: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-foreground/50 mb-1 block">Seuil de stock faible (alerte)</label>
                  <Input type="number" value={editProduct.low_stock_threshold ?? ""} onChange={(e) => setEditProduct({ ...editProduct, low_stock_threshold: e.target.value === "" ? "" : parseInt(e.target.value) || 0 })} />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-foreground/50 mb-1 block">{t("products.description")}</label>
                  <textarea className="w-full rounded-lg bg-foreground/5 border border-foreground/10 p-3 text-sm min-h-[80px] focus:outline-none focus:ring-2 focus:ring-purple-500/30" value={editProduct.description} onChange={(e) => setEditProduct({ ...editProduct, description: e.target.value })} placeholder="Ex. Très bon état, peu porté. Taille M, coupe droite." />
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" disabled={saving} onClick={() => saveProduct("draft")}>
                  {saving ? "Enregistrement..." : t("products.save_draft")}
                </Button>
                <Button className="flex-1" disabled={saving} onClick={() => saveProduct("active")}>
                  {saving ? "Enregistrement..." : editProduct?.id ? t("products.publish") : t("products.save_publish")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* CSV Import */}
      <Dialog open={showImport} onOpenChange={(o) => { if (!o) { setShowImport(false); resetImport(); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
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
              <textarea value={csvText} onChange={(e) => handleCsvText(e.target.value)} rows={5} className="w-full rounded-lg bg-foreground/5 border border-foreground/10 p-3 text-sm font-mono text-xs min-h-[80px] focus:outline-none focus:ring-2 focus:ring-purple-500/30" placeholder={"name,description,price,category,stock\nMon produit,Description,29.99,Catégorie,100"} />
            </div>

            {csvHeaders.length > 0 && (
              <div className="p-3 rounded-lg bg-foreground/[0.03] border border-foreground/10">
                <p className="text-xs font-medium text-foreground/70 mb-3">Correspondance des colonnes</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {MAPPABLE_FIELDS.map((field) => (
                    <div key={field}>
                      <label className="text-[11px] text-foreground/50 mb-1 block">{FIELD_LABELS[field]}</label>
                      <Select value={columnMapping[field] || ""} onChange={(e) => handleMappingChange(field, e.target.value)}>
                        <option value="">Ignorer cette colonne</option>
                        {csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                      </Select>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-foreground/50 mt-3">Ajustez la correspondance, puis vérifiez l’aperçu avant l’import.</p>
              </div>
            )}

            {csvRows.length > 0 && (
              <div className="p-3 rounded-lg bg-foreground/[0.03] border border-foreground/10">
                <p className="text-xs text-emerald-400 mb-2">Aperçu des produits après correction ({importPreview.length} sur {csvRows.length})</p>
                {importPreview.length === 0 ? (
                  <p className="text-xs text-amber-400">Aucune ligne exploitable. Vérifiez la correspondance des colonnes.</p>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {importPreview.map((p, i) => (
                      <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b border-foreground/5 last:border-0 gap-3">
                        <div className="min-w-0">
                          <span className="text-foreground/70 truncate block">{p.name}</span>
                          {(p.category || p.description) && <span className="text-foreground/50 truncate block">{[p.category, p.description].filter(Boolean).join(" · ")}</span>}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-foreground/60">{formatPrice(Number(p.price) || 0)}</span>
                          {p.cost_price != null && <span className="text-foreground/40 ml-2">revient {formatPrice(Number(p.cost_price) || 0)}</span>}
                          <span className="text-foreground/50 ml-2">stock {p.stock ?? 0}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {importError && <p className="text-sm text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{importError}</p>}
            {importSuccess && <p className="text-sm text-emerald-400 bg-emerald-500/10 rounded-lg px-3 py-2">{importSuccess}</p>}
            <Button className="w-full gap-2" onClick={handleImport} disabled={importPreview.length === 0 || importing}>
              {importing ? "Importation en cours..." : `Importer ${importPreview.length} produit(s)`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Margin Calculator */}
      <Dialog open={!!calcProduct} onOpenChange={(o) => !o && setCalcProduct(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-purple-400" />
              Margin Calculator — {calcProduct?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {calcNotice && <p className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400" role="alert">{calcNotice}</p>}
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
            {calcMinimumValue !== null && (
              <p className="rounded-xl border border-purple-500/20 bg-purple-500/10 p-3 text-xs text-purple-100">
                Prix de vente minimum pour dégager {targetMargin || "0"} % : <strong>{formatPrice(calcMinimumValue as number, getStoreCurrency(calcProduct?.store_id || ""))}</strong>
                <span className="block text-purple-200/70 mt-1">
                  Frais de paiement estimés à {TEST_FEE_RATE * 100} % + {formatPrice(TEST_FEE_FIXED, getStoreCurrency(calcProduct?.store_id || ""))} · frais de port non inclus.
                </span>
              </p>
            )}
            {calcDetailedMargin && (
              <p className="text-xs text-foreground/60">
                À {formatPrice(Number(calcPrice) || 0, getStoreCurrency(calcProduct?.store_id || ""))}, gain net estimé :{" "}
                <strong className={calcDetailedMargin.net === null ? "text-amber-400" : "text-emerald-400"}>
                  {calcDetailedMargin.net === null
                    ? `coût manquant (${calcDetailedMargin.missing.join(", ")})`
                    : formatPrice(calcDetailedMargin.net, getStoreCurrency(calcProduct?.store_id || ""))}
                </strong>
                {calcDetailedMargin.estimated.length > 0 && ` · ${calcDetailedMargin.estimated.join(", ")} estimés`}
              </p>
            )}
            {calcResultValue && (
              <GlassCard className="p-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-emerald-400">{formatPrice(calcResultValue.profit, getStoreCurrency(calcProduct?.store_id || ""))}</p>
                    <p className="text-xs text-foreground/60">Profit</p>
                  </div>
                  <div>
                    <p className={cn("text-2xl font-bold", calcResultValue.margin >= 40 ? "text-emerald-400" : calcResultValue.margin >= 20 ? "text-amber-400" : "text-red-400")}>
                      {calcResultValue.margin.toFixed(1)}%
                    </p>
                    <p className="text-xs text-foreground/60">Margin</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-purple-400">{calcResultValue.markup.toFixed(1)}%</p>
                    <p className="text-xs text-foreground/60">Markup</p>
                  </div>
                </div>
              </GlassCard>
            )}
            {calcProduct && calcCost && (
              <Button className="w-full" disabled={calcSaving} onClick={async () => {
                const storeId = calcProduct.store_id;
                if (!storeId) { setCalcNotice("Boutique introuvable pour ce produit."); return; }
                setCalcSaving(true); setCalcNotice("");
                try {
                  const saved = await upsertStoreProduct(storeId, calcProduct.id, { ...calcProduct, cost_price: parseFloat(calcCost) });
                  setProducts((prev) => prev.map((p) => p.id === calcProduct.id ? { ...p, ...saved } : p));
                  setCalcProduct(null);
                } catch (err: any) {
                  setCalcNotice(err?.message || "Impossible d’enregistrer le coût. Réessayez.");
                } finally {
                  setCalcSaving(false);
                }
              }}>
                {calcSaving ? "Enregistrement..." : "Save cost price"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
