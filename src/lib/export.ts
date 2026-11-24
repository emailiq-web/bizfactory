import { jsPDF } from "jspdf";
import "jspdf-autotable";
import * as XLSX from "xlsx";

function formatDate(iso?: string) {
  if (!iso) return new Date().toLocaleDateString("fr-FR");
  return new Date(iso).toLocaleDateString("fr-FR");
}

function formatCurrency(amount: number) {
  return `${amount.toFixed(2)} €`;
}

const FORMULA_LEADS = ["=", "+", "-", "@", "\t", "\r"];
const PLAIN_NUMBER = /^[+-]?\d[\d ]*(?:[.,]\d+)?$/;

/**
 * Neutralise une valeur qu'un tableur (Excel, LibreOffice, Sheets) lirait
 * comme une formule. Les deux octets de controle et les espaces devant un
 * signe sont pris en compte ; les nombres signes restent des nombres.
 */
function leadingNoiseLength(raw: string): number {
  let index = 0;
  while (index < raw.length) {
    const code = raw.charCodeAt(index);
    if (code > 0x20 && code !== 0xfeff) break;
    index++;
  }
  return index;
}

export function spreadsheetSafe(value: unknown): string {
  const raw = String(value ?? "");
  const trimmed = raw.slice(leadingNoiseLength(raw));
  if (!FORMULA_LEADS.includes(trimmed.charAt(0))) return raw;
  if (PLAIN_NUMBER.test(trimmed)) return raw;
  return `'${raw}`;
}

/** Echappement CSV avec protection contre l'injection de formules. */
export function csvCell(value: unknown): string {
  const safe = spreadsheetSafe(value);
  const needsQuotes = safe.includes('"') || safe.includes(",") || safe.includes("\r") || safe.includes("\n");
  return needsQuotes ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Construction pure du CSV, partagee par l'export et les tests. */
export function buildCsv(data: any[], fields: string[], onProgress?: (pct: number) => void): string {
  const chunkSize = 500;
  const total = data.length;
  let csv = fields.map(csvCell).join(",") + "\n";
  for (let i = 0; i < total; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    csv += chunk.map((row) =>
      fields.map((f) => {
        const val = f.includes("?.") ? f.split("?").reduce((o: any, k: string) => o?.[k.replace(".", "")], row) : row[f];
        return csvCell(val);
      }).join(",")
    ).join("\n") + "\n";
    onProgress?.(Math.round(((i + chunk.length) / total) * 100));
  }
  return csv;
}

export function exportCSV(filename: string, data: any[], fields: string[], onProgress?: (pct: number) => void) {
  const blob = new Blob([buildCsv(data, fields, onProgress)], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function exportXLSX(filename: string, data: any[], sheetName = "Sheet1") {
  const safeData = data.map((row) =>
    row && typeof row === "object"
      ? Object.fromEntries(
          Object.entries(row).map(([key, value]) => [key, typeof value === "string" ? spreadsheetSafe(value) : value]),
        )
      : row,
  );
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(safeData);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function generateInvoicePDF(order: any) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFontSize(22);
  doc.setTextColor(59, 130, 246);
  doc.text("BIZFACTORY", 14, 20);
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text("Facture", pageWidth - 14, 20, { align: "right" });

  doc.setDrawColor(59, 130, 246);
  doc.line(14, 25, pageWidth - 14, 25);

  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`N° Facture : INV-${order.id?.slice(0, 8).toUpperCase() || "N/A"}`, 14, 35);
  doc.text(`Date : ${formatDate(order.created_at || order.date)}`, 14, 41);

  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text("Facturé à :", 14, 52);
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(order.customer_name || "Client", 14, 59);
  doc.text(order.customer_email || "", 14, 65);

  const items = order.items?.map((item: any) => [
    item.product_name || "Produit",
    item.quantity || 1,
    formatCurrency(item.unit_price || 0),
    formatCurrency((item.quantity || 1) * (item.unit_price || 0)),
  ]) || [];

  (doc as any).autoTable({
    startY: 75,
    head: [["Produit", "Qté", "Prix unitaire", "Total"]],
    body: items,
    theme: "striped",
    headStyles: { fillColor: [59, 130, 246] },
    styles: { fontSize: 9 },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFontSize(10);
  doc.text("Sous-total :", pageWidth - 60, finalY);
  doc.text(formatCurrency(order.subtotal || order.total || 0), pageWidth - 14, finalY, { align: "right" });
  if (order.shipping) {
    doc.text("Livraison :", pageWidth - 60, finalY + 7);
    doc.text(formatCurrency(order.shipping), pageWidth - 14, finalY + 7, { align: "right" });
  }
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text("Total :", pageWidth - 60, finalY + 16);
  doc.text(formatCurrency(order.total || order.subtotal || 0), pageWidth - 14, finalY + 16, { align: "right" });

  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text("BizFactory - contact@bizfactory.fr", pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: "center" });

  doc.save(`facture_${order.id?.slice(0, 8) || "inconnue"}.pdf`);
}

export function generateReceiptPDF(purchase: any) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.setTextColor(59, 130, 246);
  doc.text("BIZFACTORY", 14, 20);
  doc.setFontSize(16);
  doc.setTextColor(0, 0, 0);
  doc.text("Reçu de paiement", 14, 32);
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`N° Reçu : RCP-${purchase.id?.slice(0, 8).toUpperCase() || "N/A"}`, 14, 42);
  doc.text(`Date : ${formatDate(purchase.date)}`, 14, 48);
  doc.text(`Client : ${purchase.user_id || "N/A"}`, 14, 54);
  doc.setFontSize(11);
  doc.text(`Montant : ${formatCurrency(purchase.amount || 0)}`, 14, 65);
  doc.text(`Statut : ${purchase.status || "completed"}`, 14, 73);
  doc.text(`Type : ${purchase.type || "purchase"}`, 14, 81);
  doc.save(`recu_${purchase.id?.slice(0, 8) || "inconnu"}.pdf`);
}

export function generateDeliveryNotePDF(order: any) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.setTextColor(59, 130, 246);
  doc.text("BIZFACTORY", 14, 20);
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text("Bon de livraison", 14, 32);

  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`N° Commande : ${order.id || "N/A"}`, 14, 42);
  doc.text(`Date : ${formatDate(order.created_at || order.date)}`, 14, 48);
  doc.text(`Client : ${order.customer_name || "N/A"}`, 14, 54);
  doc.text(`Email : ${order.customer_email || "N/A"}`, 14, 60);
  if (order.customer_address) doc.text(`Adresse : ${order.customer_address}`, 14, 66);

  const items = order.items?.map((item: any) => [
    item.product_name || "Produit",
    item.quantity || 1,
    formatCurrency(item.unit_price || 0),
    formatCurrency((item.quantity || 1) * (item.unit_price || 0)),
  ]) || [];

  (doc as any).autoTable({
    startY: 75,
    head: [["Produit", "Qté", "Prix unitaire", "Total"]],
    body: items,
    theme: "striped",
    headStyles: { fillColor: [59, 130, 246] },
  });

  doc.save(`livraison_${order.id?.slice(0, 8) || "inconnue"}.pdf`);
}
