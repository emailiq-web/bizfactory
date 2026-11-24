import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Product } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number, currency = "EUR", locale = "fr-FR") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(price);
}

export function formatProfit(price: number, costPrice?: number): { profit: number; margin: number; markup: number } | null {
  if (costPrice === undefined || costPrice === null) return null;
  const profit = price - costPrice;
  const margin = price > 0 ? (profit / price) * 100 : 0;
  const markup = costPrice > 0 ? (profit / costPrice) * 100 : 0;
  return { profit, margin, markup };
}

/** Colonnes canoniques attendues pour un produit (clés du modèle Product). */
export const CSV_FIELDS = [
  "name", "description", "price", "cost_price", "compare_at_price", "category",
  "stock", "low_stock_threshold", "sku", "tags", "is_physical", "weight",
] as const;

export type CSVField = (typeof CSV_FIELDS)[number];

/** Association clé canonique -> nom de colonne présent dans le fichier CSV. */
export type CSVColumnMapping = Partial<Record<CSVField, string>>;

export interface ParsedCSV {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Découpe un texte CSV en enregistrements. Gère les champs entourés de
 * guillemets, les virgules à l'intérieur d'un champ, les guillemets échappés
 * ("") et les retours à la ligne à l'intérieur d'un champ.
 */
function parseCSVRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;
  let fieldWasQuoted = false;

  const pushField = () => {
    record.push(fieldWasQuoted ? field : field.trim());
    field = "";
    fieldWasQuoted = false;
  };
  const pushRecord = () => {
    pushField();
    if (record.some((value) => value !== "")) records.push(record);
    record = [];
  };

  // Suppression du BOM éventuel (Excel).
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"' && field === "") { inQuotes = true; fieldWasQuoted = true; continue; }
    if (char === ",") { pushField(); continue; }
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

/** Analyse un CSV avec sa ligne d'en-tête. Les lignes sont indexées par nom de colonne. */
export function parseCSVWithHeaders(text: string): ParsedCSV {
  const records = parseCSVRecords(text);
  if (records.length === 0) return { headers: [], rows: [] };
  const headers = records[0].map((header) => header.trim());
  const rows = records.slice(1).map((values) => {
    const row: Record<string, string> = {};
    headers.forEach((header, index) => { row[header] = values[index] ?? ""; });
    return row;
  });
  return { headers, rows };
}

function toNumber(value?: string): number | undefined {
  if (!value) return undefined;
  const parsed = parseFloat(value.replace(/\s/g, "").replace(",", "."));
  return Number.isNaN(parsed) ? undefined : parsed;
}

function toInteger(value?: string): number | undefined {
  const parsed = toNumber(value);
  return parsed === undefined ? undefined : Math.trunc(parsed);
}

/**
 * Convertit des lignes CSV indexées par colonne en produits, en appliquant
 * l'association fournie (clé canonique -> colonne source).
 */
export function applyColumnMapping(rows: Record<string, string>[], mapping: CSVColumnMapping): Partial<Product>[] {
  const read = (row: Record<string, string>, field: CSVField): string | undefined => {
    const header = mapping[field];
    if (!header) return undefined;
    const value = row[header];
    return value === undefined || value === "" ? undefined : value;
  };
  const products: Partial<Product>[] = [];

  for (const row of rows) {
    const name = read(row, "name");
    if (!name) continue;
    const tags = read(row, "tags");
    const physical = read(row, "is_physical");
    const product: Record<string, any> = { name };
    const description = read(row, "description");
    const category = read(row, "category");
    const sku = read(row, "sku");
    if (description !== undefined) product.description = description;
    if (category !== undefined) product.category = category;
    if (sku !== undefined) product.sku = sku;
    product.price = toNumber(read(row, "price")) ?? 0;
    const costPrice = toNumber(read(row, "cost_price"));
    const compareAtPrice = toNumber(read(row, "compare_at_price"));
    const weight = toNumber(read(row, "weight"));
    if (costPrice !== undefined) product.cost_price = costPrice;
    if (compareAtPrice !== undefined) product.compare_at_price = compareAtPrice;
    if (weight !== undefined) product.weight = weight;
    product.stock = toInteger(read(row, "stock")) ?? 0;
    product.low_stock_threshold = toInteger(read(row, "low_stock_threshold")) ?? 0;
    product.tags = tags ? tags.split(/[;,]/).map((tag) => tag.trim()).filter(Boolean) : [];
    product.is_physical = physical ? ["true", "1", "oui", "yes"].includes(physical.trim().toLowerCase()) : false;
    products.push(product as Partial<Product>);
  }
  return products;
}

export function generateCSVTemplate(): string {
  const headers = "name,description,price,cost_price,compare_at_price,category,stock,low_stock_threshold,sku,tags,is_physical,weight\n";
  const row = "\"Produit exemple\",\"Description avec une virgule, et un \"\"guillemet\"\"\",29.99,15.00,39.99,Vêtements,100,10,EX-001,\"tag1,tag2\",true,0.5\n";
  return headers + row;
}

/** Analyse un CSV produit en utilisant les en-têtes canoniques du modèle. */
export function parseCSVProducts(csvText: string): Partial<Product>[] {
  const { headers, rows } = parseCSVWithHeaders(csvText);
  const mapping: CSVColumnMapping = {};
  headers.forEach((header) => {
    if ((CSV_FIELDS as readonly string[]).includes(header)) mapping[header as CSVField] = header;
  });
  return applyColumnMapping(rows, mapping);
}

export const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar", locale: "en-US" },
  { code: "EUR", symbol: "€", name: "Euro", locale: "fr-FR" },
  { code: "GBP", symbol: "£", name: "British Pound", locale: "en-GB" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar", locale: "en-CA" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", locale: "en-AU" },
  { code: "CHF", symbol: "CHF", name: "Swiss Franc", locale: "de-CH" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", locale: "ja-JP" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan", locale: "zh-CN" },
  { code: "INR", symbol: "₹", name: "Indian Rupee", locale: "en-IN" },
  { code: "BRL", symbol: "R$", name: "Brazilian Real", locale: "pt-BR" },
];

export const COUNTRIES = [
  { code: "FR", name: "France" },
  { code: "BE", name: "Belgique" },
  { code: "CH", name: "Suisse" },
  { code: "CA", name: "Canada" },
  { code: "US", name: "États-Unis" },
  { code: "GB", name: "Royaume-Uni" },
  { code: "DE", name: "Allemagne" },
  { code: "IT", name: "Italie" },
  { code: "ES", name: "Espagne" },
  { code: "NL", name: "Pays-Bas" },
  { code: "AU", name: "Australie" },
  { code: "JP", name: "Japon" },
  { code: "CN", name: "Chine" },
  { code: "IN", name: "Inde" },
  { code: "BR", name: "Brésil" },
];

export function generateId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
}

export function generateLicenseKey() {
  const part = () => crypto.randomUUID().toUpperCase().slice(0, 8);
  return `${part()}-${part()}-${part()}-${part()}`;
}
