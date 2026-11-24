import { useRef, useState } from "react";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Download,
  Trash2,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import { useCreateResselProduct } from "../../lib/queries";

/**
 * Import CSV réel pour `ressel_products`.
 *
 * Aucune donnée n'est simulée : le fichier est lu, découpé (`,` ou `;`,
 * guillemets et retours à la ligne inclus), les colonnes sont détectées puis
 * corrigées par l'utilisateur, chaque ligne est validée, et seules les lignes
 * valides sont insérées via `useCreateResselProduct()`.
 */

type Delimiter = "," | ";";
type TargetField =
  | "name"
  | "sell_price"
  | "cost_price"
  | "stock"
  | "category"
  | "platform"
  | "status"
  | "image"
  | "added_date";

type Mapping = Record<TargetField, string>; // "" = colonne non choisie

type PreparedRow = {
  line: number;
  values: Record<TargetField, string>;
  product: Record<string, any>;
  errors: string[];
};

type ImportSummary = {
  total: number;
  imported: number;
  failed: number;
  failures: string[];
  validation: string[];
};

const TARGET_FIELDS: Array<{ key: TargetField; label: string; required?: boolean }> = [
  { key: "name", label: "Nom du produit", required: true },
  { key: "sell_price", label: "Prix de vente", required: true },
  { key: "cost_price", label: "Coût d'achat" },
  { key: "stock", label: "Stock" },
  { key: "category", label: "Catégorie" },
  { key: "platform", label: "Plateforme" },
  { key: "status", label: "Statut" },
  { key: "image", label: "Image / URL" },
  { key: "added_date", label: "Date d'ajout" },
];

const SYNONYMS: Record<TargetField, string[]> = {
  name: ["name", "nom", "produit", "product", "product_name", "designation", "libelle", "title", "intitule"],
  sell_price: ["sell_price", "price", "prix", "prix_vente", "prix_de_vente", "selling_price", "sale_price", "retail_price", "pvu", "montant", "prix_public"],
  cost_price: ["cost_price", "cost", "cout", "cout_achat", "prix_achat", "prix_d_achat", "purchase_price", "wholesale_price", "achat"],
  stock: ["stock", "quantite", "quantity", "qty", "disponible", "quantite_stock"],
  category: ["category", "categorie", "type", "famille", "rayon"],
  platform: ["platform", "plateforme", "marketplace", "source", "canal"],
  status: ["status", "statut", "state", "etat"],
  image: ["image", "image_url", "photo", "picture", "visuel", "images", "url_image"],
  added_date: ["added_date", "date", "date_ajout", "created_at", "date_creation"],
};

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function detectDelimiter(text: string): Delimiter {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/)[0] || "";
  let commas = 0;
  let semis = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const char = firstLine[i];
    if (char === '"') {
      if (inQuotes && firstLine[i + 1] === '"') i++;
      else inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (char === ",") commas++;
      else if (char === ";") semis++;
    }
  }
  return semis > commas ? ";" : ",";
}

/** Découpage CSV : séparateur choisi, guillemets, "" échappés, CRLF et BOM. */
function parseDelimited(text: string, delimiter: Delimiter): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    record.push(field);
    field = "";
  };
  const pushRecord = () => {
    pushField();
    if (record.some((value) => value.trim() !== "")) records.push(record);
    record = [];
  };

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"' && field === "") {
      inQuotes = true;
      continue;
    }
    if (char === delimiter) {
      pushField();
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      pushRecord();
      continue;
    }
    field += char;
  }
  if (field !== "" || record.length > 0) pushRecord();
  return records;
}

function detectMapping(headers: string[]): Mapping {
  const normalized = headers.map((h) => ({ raw: h, key: normalizeHeader(h) }));
  const mapping = {} as Mapping;
  for (const field of TARGET_FIELDS) {
    const found = normalized.find((h) => SYNONYMS[field.key].includes(h.key));
    mapping[field.key] = found?.raw || "";
  }
  return mapping;
}

function parseNumber(raw: string): number | null {
  const value = raw.trim().replace(/[\s\u00a0\u20ac$]/g, "");
  if (!value) return null;
  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  let normalized = value;
  if (lastComma > lastDot) {
    normalized = value.replace(/\./g, "").replace(",", ".");
  } else if (lastComma >= 0) {
    normalized = value.replace(/,/g, "");
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeStatus(raw: string): "actif" | "rupture" | "archivé" | null {
  const key = normalizeHeader(raw);
  if (!key) return "actif"; // valeur par défaut du schéma
  if (["rupture", "rupture_de_stock", "en_rupture", "out_of_stock", "epuise", "0", "stock_0", "echeance"].includes(key)) return "rupture";
  if (["archive", "archived", "inactif", "desactive", "hors_catalogue"].includes(key)) return "archivé";
  if (["actif", "active", "en_stock", "disponible", "1", "publie", "published"].includes(key)) return "actif";
  return null;
}

function normalizeDate(raw: string): string {
  const value = raw.trim();
  if (!value) return new Date().toISOString().slice(0, 10);
  const match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return value.slice(0, 40);
}

export function buildRows(
  records: string[][],
  mapping: Mapping,
): { headers: string[]; prepared: PreparedRow[] } {
  if (records.length === 0) return { headers: [], prepared: [] };
  const headers = records[0].map((h) => h.trim());
  const read = (row: Record<string, string>, field: TargetField) => {
    const header = mapping[field];
    return header ? (row[header] ?? "").trim() : "";
  };

  const prepared: PreparedRow[] = records.slice(1).map((cells, index) => {
    const row: Record<string, string> = {};
    headers.forEach((header, position) => {
      row[header] = (cells[position] ?? "").trim();
    });

    const values = {} as Record<TargetField, string>;
    for (const field of TARGET_FIELDS) values[field.key] = read(row, field.key);

    const errors: string[] = [];
    const name = values.name;
    if (!name) errors.push("nom manquant");

    const sell = parseNumber(values.sell_price);
    if (sell == null) errors.push("prix de vente invalide");
    else if (sell < 0) errors.push("prix de vente négatif");

    const cost = values.cost_price ? parseNumber(values.cost_price) : null;
    if (values.cost_price && cost == null) errors.push("coût d'achat invalide");
    else if (cost != null && cost < 0) errors.push("coût d'achat négatif");

    const stock = values.stock ? parseNumber(values.stock) : 0;
    const validStock = stock !== null && Number.isInteger(stock) && stock >= 0;
    if (values.stock && !validStock) errors.push("stock invalide");

    const status = normalizeStatus(values.status);
    if (status == null) errors.push(`statut inconnu (« ${values.status} »)`);

    const margin =
      cost != null && sell != null && sell > 0
        ? Math.round(((sell - cost) / sell) * 10000) / 100
        : null;

    const product: Record<string, any> = {
      id: crypto.randomUUID(),
      name,
      image: values.image || "📦",
      cost_price: cost,
      sell_price: sell ?? 0,
      stock: validStock ? stock : 0,
      platform: values.platform || "",
      category: values.category || "",
      status: status ?? "actif",
      margin,
      added_date: normalizeDate(values.added_date),
    };

    return { line: index + 2, values, product, errors };
  });

  return { headers, prepared };
}

function downloadText(filename: string, content: string) {
  const blob = new Blob(["\ufeff" + content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ResselCsvImport() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createProduct = useCreateResselProduct();

  const [fileName, setFileName] = useState("");
  const [delimiter, setDelimiter] = useState<Delimiter>(",");
  const [rawRecords, setRawRecords] = useState<string[][]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Mapping>({} as Mapping);
  const [prepared, setPrepared] = useState<PreparedRow[]>([]);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const validRows = prepared.filter((row) => row.errors.length === 0);
  const invalidRows = prepared.filter((row) => row.errors.length > 0);

  const loadFile = async (file: File) => {
    setError("");
    setSummary(null);
    setImporting(false);
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setError("Veuillez sélectionner un fichier .csv.");
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) {
        setError("Le fichier est vide.");
        return;
      }
      const detected = detectDelimiter(text);
      const records = parseDelimited(text, detected);
      if (records.length < 2) {
        setError("Le fichier ne contient pas d'en-tête et au moins une ligne de données.");
        return;
      }
      const foundHeaders = records[0].map((h) => h.trim());
      const detectedMapping = detectMapping(foundHeaders);
      setFileName(file.name);
      setDelimiter(detected);
      setRawRecords(records);
      setHeaders(foundHeaders);
      setMapping(detectedMapping);
      setPrepared(buildRows(records, detectedMapping).prepared);
      if (!detectedMapping.name || !detectedMapping.sell_price) {
        setError(
          "Certaines colonnes obligatoires (nom, prix de vente) n'ont pas été reconnues : corrigez l'association ci-dessous.",
        );
      }
    } catch (err: any) {
      setError(`Lecture du fichier impossible : ${err?.message || "erreur inconnue"}`);
    }
  };

  const handleMappingSelect = (field: TargetField, header: string) => {
    const next = { ...mapping, [field]: header };
    setMapping(next);
    setSummary(null);
    if (rawRecords.length) setPrepared(buildRows(rawRecords, next).prepared);
  };

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setError("");
    setSummary(null);
    const failures: string[] = [];
    let imported = 0;
    for (const row of validRows) {
      try {
        await createProduct.mutateAsync(row.product);
        imported++;
      } catch (err: any) {
        failures.push(`Ligne ${row.line} : ${err?.message || "erreur inconnue"}`);
      }
    }
    setImporting(false);
    setSummary({
      total: prepared.length,
      imported,
      failed: invalidRows.length + failures.length,
      failures: failures.slice(0, 8),
      validation: invalidRows.slice(0, 8).map((row) => `Ligne ${row.line} : ${row.errors.join(", ")}`),
    });
    if (imported > 0) {
      setFileName("");
      setHeaders([]);
      setPrepared([]);
      setRawRecords([]);
    }
  };

  const reset = () => {
    setFileName("");
    setHeaders([]);
    setRawRecords([]);
    setMapping({} as Mapping);
    setPrepared([]);
    setSummary(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const template = () => {
    downloadText(
      "modele-import-produits.csv",
      "nom,prix_vente,prix_achat,stock,categorie,plateforme,statut,image,date_ajout\n" +
        '"Veste en jean",49.90,22.00,12,Mode,Vinted,actif,https://example.fr/veste.jpg,20/11/2026\n',
    );
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void loadFile(file);
        }}
      />

      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files?.[0];
          if (file) void loadFile(file);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          "border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all",
          fileName ? "border-emerald-500/30 bg-emerald-500/[0.03]" : "border-foreground/10 hover:border-emerald-500/30 hover:bg-emerald-500/[0.02]",
        )}
      >
        {importing ? (
          <div>
            <RefreshCw className="w-8 h-8 animate-spin text-emerald-400 mx-auto mb-2" />
            <p className="text-sm text-foreground/60">Import réel en cours…</p>
          </div>
        ) : fileName ? (
          <div>
            <FileSpreadsheet className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            <p className="text-sm text-emerald-400 font-medium">{fileName}</p>
            <p className="text-[11px] text-foreground/50 mt-1">
              {prepared.length} ligne(s) détectée(s) • séparateur « {delimiter} » • {validRows.length} valide(s)
            </p>
          </div>
        ) : (
          <div>
            <Upload className="w-8 h-8 text-foreground/50 mx-auto mb-2" />
            <p className="text-sm text-foreground/60">Cliquez ou déposez un fichier CSV</p>
            <p className="text-xs text-foreground/50 mt-1">Séparateur « , » ou « ; » détecté automatiquement</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={template}>
          <Download className="w-3.5 h-3.5 mr-1" /> Modèle CSV
        </Button>
        {fileName && (
          <Button size="sm" variant="outline" onClick={reset}>
            <Trash2 className="w-3.5 h-3.5 mr-1" /> Recommencer
          </Button>
        )}
      </div>

      {error && (
        <p className="flex items-start gap-2 text-xs text-amber-400 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {error}
        </p>
      )}

      {headers.length > 0 && (
        <>
          <div>
            <h3 className="text-xs font-semibold text-foreground/70 mb-2">
              Association des colonnes <span className="text-foreground/40 font-normal">(corrigez si besoin)</span>
            </h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {TARGET_FIELDS.map((field) => (
                <label key={field.key} className="flex flex-col gap-1">
                  <span className="text-[10px] text-foreground/50">
                    {field.label} {field.required && <span className="text-amber-400">*</span>}
                  </span>
                  <select
                    value={mapping[field.key] || ""}
                    onChange={(event) => handleMappingSelect(field.key, event.target.value)}
                    className={cn(
                      "h-8 rounded-lg bg-foreground/5 border px-2 text-[11px] text-foreground",
                      field.required && !mapping[field.key]
                        ? "border-amber-500/40"
                        : "border-foreground/10",
                    )}
                  >
                    <option value="">— Ne pas importer —</option>
                    {headers.map((header) => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-foreground/70 mb-2">
              Aperçu (5 premières lignes)
            </h3>
            <div className="overflow-x-auto rounded-lg border border-foreground/10">
              <table className="w-full text-[10px]">
                <thead className="bg-foreground/5 text-foreground/50">
                  <tr>
                    <th className="text-left px-2 py-1.5">Ligne</th>
                    {TARGET_FIELDS.filter((f) => mapping[f.key]).map((f) => (
                      <th key={f.key} className="text-left px-2 py-1.5 whitespace-nowrap">{f.label}</th>
                    ))}
                    <th className="text-left px-2 py-1.5">Contrôle</th>
                  </tr>
                </thead>
                <tbody>
                  {prepared.slice(0, 5).map((row) => (
                    <tr key={row.line} className="border-t border-foreground/5">
                      <td className="px-2 py-1.5 text-foreground/40">{row.line}</td>
                      {TARGET_FIELDS.filter((f) => mapping[f.key]).map((f) => (
                        <td key={f.key} className="px-2 py-1.5 text-foreground/70 max-w-[140px] truncate">
                          {row.values[f.key] || "—"}
                        </td>
                      ))}
                      <td className="px-2 py-1.5">
                        {row.errors.length === 0 ? (
                          <span className="text-emerald-400">OK</span>
                        ) : (
                          <span className="text-red-400" title={row.errors.join(", ")}>
                            {row.errors.length} erreur(s)
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {prepared.length === 0 && (
              <p className="text-[11px] text-foreground/50 mt-2">Aucune ligne de données exploitable.</p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Button
              size="sm"
              onClick={handleImport}
              disabled={importing || validRows.length === 0}
            >
              {importing ? "Import en cours…" : `Importer ${validRows.length} produit(s)`}
            </Button>
            {invalidRows.length > 0 && (
              <span className="text-[11px] text-amber-400">
                {invalidRows.length} ligne(s) ignorée(s) (invalides)
              </span>
            )}
          </div>
        </>
      )}

      {summary && (
        <div className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-3 space-y-2">
          <p className="flex items-center gap-2 text-xs text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            Terminé : {summary.imported} produit(s) importé(s) sur {summary.total} ligne(s), {summary.failed} échec(s).
          </p>
          {summary.validation.length > 0 && (
            <div>
              <p className="text-[10px] text-foreground/50 mb-1">Lignes invalides :</p>
              <ul className="text-[10px] text-amber-400/90 list-disc pl-4 space-y-0.5">
                {summary.validation.map((message) => <li key={message}>{message}</li>)}
              </ul>
            </div>
          )}
          {summary.failures.length > 0 && (
            <div>
              <p className="text-[10px] text-foreground/50 mb-1">Erreurs d'enregistrement :</p>
              <ul className="text-[10px] text-red-400/90 list-disc pl-4 space-y-0.5">
                {summary.failures.map((message) => <li key={message}>{message}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
