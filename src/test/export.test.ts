import { describe, it, expect, vi } from "vitest";
import * as XLSX from "xlsx";
import {
  buildCsv,
  csvCell,
  exportCSV,
  exportXLSX,
  generateInvoicePDF,
  generateReceiptPDF,
  generateDeliveryNotePDF,
  spreadsheetSafe,
} from "../lib/export";

vi.mock("jspdf", () => {
  const save = vi.fn();
  const doc = {
    internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
    setFontSize: vi.fn(),
    setTextColor: vi.fn(),
    text: vi.fn(),
    setDrawColor: vi.fn(),
    line: vi.fn(),
    autoTable: vi.fn(),
    save,
    lastAutoTable: { finalY: 100 },
  };
  const jsPDF = vi.fn(function () { return doc; });
  return { default: jsPDF, jsPDF };
});

vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));
vi.mock("xlsx", () => ({
  utils: { book_new: vi.fn(), json_to_sheet: vi.fn(), book_append_sheet: vi.fn() },
  writeFile: vi.fn(),
}));

describe("exportCSV", () => {
  it("generates a CSV blob and creates download link", () => {
    const createSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    const clickSpy = vi.fn();
    const link = { href: "", download: "", click: clickSpy } as any;
    vi.spyOn(document, "createElement").mockReturnValue(link);

    exportCSV("test", [{ id: 1, name: "Foo" }], ["id", "name"]);

    expect(createSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    createSpy.mockRestore();
  });
});

describe("protection contre l'injection de formules dans les exports", () => {
  it("neutralise les préfixes interprétés comme des formules", () => {
    for (const value of ["=1+1", "+SUM(A1:A2)", "-cmd", "@SUM(A1)", "\t=1+1", "  =1+1"]) {
      expect(spreadsheetSafe(value)).toBe(`'${value}`);
    }
  });

  it("laisse les nombres signés et le texte ordinaire inchangés", () => {
    for (const value of ["-12.50", "+3", "12 500,00", "Client Test", "", null, undefined, 0]) {
      expect(spreadsheetSafe(value)).toBe(String(value ?? ""));
    }
  });

  it("échappe guillemets et virgules après neutralisation", () => {
    expect(csvCell('=HYPERLINK("a,b")')).toBe(`"'=HYPERLINK(""a,b"")"`);
  });

  it("protège l'en-tête et les lignes du CSV", () => {
    const lines = buildCsv([{ name: "=1+1", note: "normal", price: -4.5 }], ["name", "note", "price"]).split("\n");
    expect(lines[0]).toBe("name,note,price");
    expect(lines[1]).toBe(`'=1+1,normal,-4.5`);
  });

  it("neutralise aussi les chaînes envoyées à XLSX", () => {
    exportXLSX("test", [{ name: "=1+1", price: 3 }]);
    const rows = vi.mocked(XLSX.utils.json_to_sheet).mock.calls[0][0];
    expect((rows as any)[0].name).toBe("'=1+1");
    expect((rows as any)[0].price).toBe(3);
  });
});

describe("generateInvoicePDF", () => {
  it("creates a PDF for an order", () => {
    const order = { id: "ord_123", customer_name: "John", customer_email: "john@test.com", created_at: "2026-01-01", items: [{ product_name: "Test", quantity: 1, unit_price: 10 }], subtotal: 10, total: 10 };
    expect(() => generateInvoicePDF(order)).not.toThrow();
  });
});

describe("generateReceiptPDF", () => {
  it("creates a PDF receipt", () => {
    expect(() => generateReceiptPDF({ id: "purch_1", amount: 29.99, status: "completed", type: "pack", date: "2026-01-01" })).not.toThrow();
  });
});

describe("generateDeliveryNotePDF", () => {
  it("creates a PDF delivery note", () => {
    const order = { id: "ord_1", customer_name: "John", customer_email: "john@test.com", items: [{ product_name: "Test", quantity: 2, unit_price: 15 }] };
    expect(() => generateDeliveryNotePDF(order)).not.toThrow();
  });
});
