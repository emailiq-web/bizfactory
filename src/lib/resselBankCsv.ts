export type BankImportRow = {
  date: string;
  label: string;
  amount: number;
  currency: string;
  type: "credit" | "debit";
  import_fingerprint: string;
};

export type BankImportError = { line: number; reason: string };

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') { value += '"'; index++; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      cells.push(value.trim());
      value = "";
    } else value += char;
  }
  cells.push(value.trim());
  return cells;
}

function detectDelimiter(line: string): string {
  const candidates = [";", ",", "\t"];
  return candidates.map((delimiter) => ({ delimiter, count: splitCsvLine(line, delimiter).length }))
    .sort((left, right) => right.count - left.count)[0].delimiter;
}

function normalizeHeader(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseDate(value: string): string | null {
  const input = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const date = new Date(`${input}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }
  const match = input.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null;
  return date.toISOString().slice(0, 10);
}

function parseAmount(value: string): number | null {
  let input = value.trim().replace(/[\s\u00a0\u202f€$£]/g, "");
  if (!input) return null;
  const comma = input.lastIndexOf(",");
  const dot = input.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    const thousands = decimal === "," ? /\./g : /,/g;
    input = input.replace(thousands, "").replace(decimal, ".");
  } else if (comma >= 0) input = input.replace(/,/g, ".");
  input = input.replace(/[^\d.+-]/g, "");
  const amount = Number(input);
  return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : null;
}

const HEADER_ALIASES = {
  date: ["date", "datedoperation", "dateoperation", "transactiondate", "bookingdate"],
  label: ["label", "libelle", "description", "communication", "motif", "operation", "transaction"],
  amount: ["amount", "montant", "value"],
  debit: ["debit", "withdrawal", "sortie"],
  credit: ["credit", "deposit", "entree"],
  type: ["type", "sens", "nature"],
  currency: ["currency", "devise", "monnaie"],
  reference: ["reference", "ref", "transactionid", "identifiant", "operationid"],
} as const;

function findColumn(headers: string[], aliases: readonly string[]): number {
  return headers.findIndex((header) => aliases.includes(normalizeHeader(header) as never));
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function parseBankCsv(text: string): Promise<{ rows: BankImportRow[]; errors: BankImportError[] }> {
  const content = text.replace(/^\uFEFF/, "");
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return { rows: [], errors: [{ line: 1, reason: "Le fichier doit contenir un en-tête et au moins une opération." }] };

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitCsvLine(lines[0], delimiter);
  const columns = Object.fromEntries(Object.entries(HEADER_ALIASES).map(([key, aliases]) => [key, findColumn(headers, aliases)])) as Record<keyof typeof HEADER_ALIASES, number>;
  if (columns.date < 0 || columns.label < 0 || (columns.amount < 0 && columns.debit < 0 && columns.credit < 0)) {
    return { rows: [], errors: [{ line: 1, reason: "Colonnes requises : date, libellé et montant (ou débit/crédit)." }] };
  }

  const rows: BankImportRow[] = [];
  const errors: BankImportError[] = [];
  const occurrences = new Map<string, number>();

  for (let index = 1; index < lines.length; index++) {
    const cells = splitCsvLine(lines[index], delimiter);
    const cell = (column: number) => column >= 0 ? (cells[column] || "").trim() : "";
    const date = parseDate(cell(columns.date));
    const label = cell(columns.label).slice(0, 500);
    const debitText = cell(columns.debit);
    const creditText = cell(columns.credit);
    const directAmount = columns.amount >= 0 ? parseAmount(cell(columns.amount)) : null;
    const debit = debitText ? parseAmount(debitText) : null;
    const credit = creditText ? parseAmount(creditText) : null;

    let amount: number | null = directAmount;
    if (columns.amount < 0) {
      if (debit !== null && credit !== null && debit !== 0 && credit !== 0) amount = null;
      else if (debit !== null && debit !== 0) amount = -Math.abs(debit);
      else if (credit !== null && credit !== 0) amount = Math.abs(credit);
      else amount = null;
    }
    const typeValue = normalizeHeader(cell(columns.type));
    if (amount !== null && columns.type >= 0) {
      if (["debit", "withdrawal", "sortie", "debitoperation"].includes(typeValue)) amount = -Math.abs(amount);
      if (["credit", "deposit", "entree", "creditoperation"].includes(typeValue)) amount = Math.abs(amount);
    }
    if (date && label && amount !== null && amount !== 0) {
      const currencyInput = cell(columns.currency).toUpperCase();
      const currency = /^[A-Z]{3}$/.test(currencyInput) ? currencyInput : "EUR";
      const reference = cell(columns.reference).normalize("NFKC").toLowerCase();
      const base = [date, label.normalize("NFKC").trim().toLowerCase(), amount.toFixed(2), currency, reference].join("|");
      const occurrence = occurrences.get(base) || 0;
      occurrences.set(base, occurrence + 1);
      rows.push({ date, label, amount, currency, type: amount < 0 ? "debit" : "credit", import_fingerprint: await sha256(`${base}|${occurrence}`) });
    } else {
      errors.push({ line: index + 1, reason: !date ? "Date invalide." : !label ? "Libellé vide." : "Montant invalide ou nul." });
    }
  }
  return { rows, errors };
}
