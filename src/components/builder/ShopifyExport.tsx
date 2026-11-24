import { useState } from "react";
import { ShoppingCart, Download, FileText, ExternalLink, Check, Copy, X, AlertCircle, Loader2 } from "lucide-react";
import { generateShopifyCSV, generateShopifyLiquidTheme, downloadAsFile, createZipBlob, downloadBlob } from "../../lib/shopify";
import type { BuilderFile } from "../../types/builder";

export function ShopifyExport({ files, onClose }: {
  files: BuilderFile[];
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  const hasFiles = files.length > 0;

  const handleExportCSV = () => {
    const csv = generateShopifyCSV(files);
    downloadAsFile(csv, "shopify-products.csv");
  };

  const handleExportTheme = () => {
    setExporting(true);
    setTimeout(() => {
      const themeFiles = generateShopifyLiquidTheme(files);
      const zip = createZipBlob(themeFiles);
      downloadBlob(zip, "shopify-theme.zip");
      setExporting(false);
    }, 500);
  };

  const handleCopyCSV = async () => {
    const csv = generateShopifyCSV(files);
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers indisponible (permissions navigateur) : l'export fichier reste utilisable.
    }
  };

  const steps = [
    { num: 1, label: "Export your products", desc: "Download a CSV file with all products ready for Shopify import" },
    { num: 2, label: "Import to Shopify", desc: "Go to Shopify Admin → Products → Import → Upload the CSV" },
    { num: 3, label: "Choose a theme", desc: "Use the exported theme files or pick a free theme from Shopify" },
    { num: 4, label: "Launch your store", desc: "Customize colors, add your domain, and start selling" },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#0a0a0a] border border-foreground/10 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-foreground/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4 text-foreground" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Export to Shopify</h2>
              <p className="text-[10px] text-foreground/60">Import your store to Shopify</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-foreground/5 text-foreground/50 hover:text-foreground transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="space-y-3">
            <h3 className="text-xs font-medium text-foreground/60 uppercase tracking-wider">How it works</h3>
            <div className="space-y-2.5">
              {steps.map((step) => (
                <div key={step.num} className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0 mt-0.5">
                    <span className="text-[10px] font-bold text-sky-400">{step.num}</span>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-foreground/80">{step.label}</p>
                    <p className="text-[10px] text-foreground/60">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {hasFiles && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-medium text-foreground/60 uppercase tracking-wider">Export Options</h3>

              <button
                onClick={handleExportCSV}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-foreground/5 border border-foreground/10 hover:bg-sky-500/5 hover:border-sky-500/30 transition group"
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-sky-400" />
                  <div className="text-left">
                    <p className="text-xs font-medium text-foreground/80 group-hover:text-foreground transition">Products CSV</p>
                    <p className="text-[10px] text-foreground/60">Title, price, description — ready to import</p>
                  </div>
                </div>
                <Download className="w-4 h-4 text-foreground/50 group-hover:text-sky-400 transition" />
              </button>

              <button
                onClick={handleExportTheme}
                disabled={exporting}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-foreground/5 border border-foreground/10 hover:bg-emerald-500/5 hover:border-emerald-500/30 transition group disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  {exporting ? (
                    <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
                  ) : (
                    <ShoppingCart className="w-5 h-5 text-emerald-400" />
                  )}
                  <div className="text-left">
                    <p className="text-xs font-medium text-foreground/80 group-hover:text-foreground transition">Shopify Theme Files</p>
                    <p className="text-[10px] text-foreground/60">Liquid theme — layout, sections, styles</p>
                  </div>
                </div>
                <Download className="w-4 h-4 text-foreground/50 group-hover:text-emerald-400 transition" />
              </button>

              <button
                onClick={handleCopyCSV}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-foreground/5 border border-foreground/10 hover:bg-foreground/10 transition group"
              >
                <div className="flex items-center gap-3">
                  {copied ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Copy className="w-5 h-5 text-foreground/50" />
                  )}
                  <div className="text-left">
                    <p className="text-xs font-medium text-foreground/80 group-hover:text-foreground transition">Copy CSV to clipboard</p>
                    <p className="text-[10px] text-foreground/60">Paste directly into Shopify import</p>
                  </div>
                </div>
                {copied ? (
                  <span className="text-[10px] text-emerald-400">Copied!</span>
                ) : (
                  <Copy className="w-4 h-4 text-foreground/50 group-hover:text-foreground transition" />
                )}
              </button>
            </div>
          )}

          {!hasFiles && (
            <div className="text-center py-6 text-foreground/50">
              <AlertCircle className="w-8 h-8 mx-auto mb-2" />
              <p className="text-xs">Generate a store first before exporting</p>
            </div>
          )}

          <div className="p-3 rounded-xl bg-gradient-to-r from-sky-500/5 to-blue-500/5 border border-sky-500/10">
            <div className="flex items-start gap-2.5">
              <ExternalLink className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-medium text-sky-300">Shopify Import Instructions</p>
                <ol className="mt-1.5 text-[10px] text-foreground/60 space-y-1 list-decimal list-inside">
                  <li>Go to your Shopify Admin → <strong>Products</strong> → <strong>Import</strong></li>
                  <li>Upload the CSV file or paste the clipboard content</li>
                  <li>Map the columns if needed (Title, Price, etc.)</li>
                  <li>Click <strong>Import</strong> — your products will appear in your store</li>
                  <li>Go to <strong>Online Store</strong> → <strong>Themes</strong> → upload theme files</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end px-5 py-4 border-t border-foreground/10">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-foreground/5 hover:bg-foreground/10 text-xs transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
