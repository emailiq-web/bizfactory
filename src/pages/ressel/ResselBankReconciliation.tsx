import { useRef, useState } from "react";
import { m } from "framer-motion";
import { AlertCircle, Check, FileUp, Loader2, ReceiptText } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { useToast } from "../../components/Toast";
import { useCreateResselBankTransactions, useResselBankTransactions, useResselOrders, useUpdateResselBankTransaction } from "../../lib/queries";
import { parseBankCsv, type BankImportError, type BankImportRow } from "../../lib/resselBankCsv";

function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: /^[A-Z]{3}$/.test(currency) ? currency : "EUR" }).format(amount);
}

export default function ResselBankReconciliation() {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<BankImportRow[]>([]);
  const [parseErrors, setParseErrors] = useState<BankImportError[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const { data: transactions = [], isLoading, isError, error } = useResselBankTransactions();
  const { data: sales = [] } = useResselOrders();
  const createTransactions = useCreateResselBankTransactions();
  const updateTransaction = useUpdateResselBankTransaction();
  const [orderSelections, setOrderSelections] = useState<Record<string, string>>({});
  const [matchingTransactionId, setMatchingTransactionId] = useState<string | null>(null);

  const handleFile = async (file?: File) => {
    setNotice(null);
    setPreview([]);
    setParseErrors([]);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") || file.size > 5 * 1024 * 1024) {
      setParseErrors([{ line: 1, reason: "Choisissez un fichier CSV de 5 Mo maximum." }]);
      return;
    }
    setFileName(file.name);
    try {
      const result = await parseBankCsv(await file.text());
      setPreview(result.rows);
      setParseErrors(result.errors);
      if (!result.rows.length && !result.errors.length) setParseErrors([{ line: 1, reason: "Aucune opération trouvée dans ce fichier." }]);
    } catch {
      setParseErrors([{ line: 1, reason: "Lecture impossible. Vérifiez que le fichier est un CSV valide." }]);
    }
  };

  const handleImport = async () => {
    if (!preview.length || parseErrors.length || isError) return;
    const known = new Set(transactions.map((transaction: { import_fingerprint?: string | null }) => transaction.import_fingerprint).filter(Boolean));
    const newRows = preview.filter((row) => !known.has(row.import_fingerprint));
    if (!newRows.length) {
      setNotice("Toutes les opérations de ce fichier figurent déjà dans l’historique.");
      return;
    }
    try {
      await createTransactions.mutateAsync(newRows.map((row) => ({ ...row, matched_order_id: null, reconciled: false })));
      toast("success", "Import terminé", `${newRows.length} opération${newRows.length > 1 ? "s" : ""} ajoutée${newRows.length > 1 ? "s" : ""}.`);
      setPreview([]);
      setParseErrors([]);
      setFileName("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "L’enregistrement a échoué.";
      setNotice(`Import non enregistré : ${message}`);
    }
  };

  const matchToSale = async (transactionId: string) => {
    const orderId = orderSelections[transactionId];
    if (!orderId) return;
    setMatchingTransactionId(transactionId);
    try {
      await updateTransaction.mutateAsync({ id: transactionId, data: { matched_order_id: orderId, reconciled: true } });
      toast("success", "Rapprochement enregistré", "L’opération est reliée à la vente choisie.");
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Le rapprochement n’a pas pu être enregistré.");
    } finally {
      setMatchingTransactionId(null);
    }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="font-grotesk text-xl font-bold text-foreground">Rapprochement bancaire</h2>
        <p className="text-foreground/60 text-sm mt-1">Importez un relevé CSV puis vérifiez les opérations avant de les enregistrer.</p>
      </div>

      <GlassCard className="p-5 space-y-4">
        <div className="flex items-start gap-3">
          <FileUp className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-foreground">Importer un fichier CSV</h3>
            <p className="text-xs text-foreground/55 mt-1">Le fichier est lu dans le navigateur. Il n’est envoyé qu’après confirmation. Colonnes attendues : date, libellé et montant, ou débit/crédit. Jusqu’à 5 Mo.</p>
          </div>
        </div>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Choisir un relevé CSV" onChange={(event) => { void handleFile(event.target.files?.[0]); }} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><FileUp className="w-4 h-4 mr-2" />Choisir un CSV</Button>
          {fileName && <span className="text-xs text-foreground/55">{fileName} · {preview.length} opération{preview.length === 1 ? "" : "s"} détectée{preview.length === 1 ? "" : "s"}</span>}
        </div>
        {parseErrors.length > 0 && <div role="alert" className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-200"><p className="font-medium mb-1">Le fichier contient des lignes à corriger. Rien n’a été importé.</p>{parseErrors.slice(0, 8).map((item, index) => <p key={`${item.line}-${index}`}>Ligne {item.line} : {item.reason}</p>)}{parseErrors.length > 8 && <p>…et {parseErrors.length - 8} autre(s).</p>}</div>}
        {notice && <p role="status" className="text-xs text-amber-200">{notice}</p>}

        {preview.length > 0 && parseErrors.length === 0 && <>
          <div className="overflow-x-auto rounded-xl border border-foreground/10">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-foreground/55 border-b border-foreground/10"><th className="p-2">Date</th><th className="p-2">Libellé</th><th className="p-2 text-right">Montant</th><th className="p-2">Sens</th></tr></thead>
              <tbody>{preview.slice(0, 12).map((row, index) => <tr key={`${row.import_fingerprint}-${index}`} className="border-b border-foreground/5"><td className="p-2 whitespace-nowrap">{new Date(`${row.date}T00:00:00`).toLocaleDateString("fr-FR")}</td><td className="p-2 max-w-[300px] truncate">{row.label}</td><td className="p-2 text-right whitespace-nowrap">{formatAmount(row.amount, row.currency)}</td><td className="p-2">{row.type === "credit" ? "Crédit" : "Débit"}</td></tr>)}</tbody>
            </table>
          </div>
          {preview.length > 12 && <p className="text-[11px] text-foreground/45">Aperçu des 12 premières opérations sur {preview.length}.</p>}
          <p className="text-xs text-foreground/50">Les opérations importées restent à rapprocher manuellement. Aucun lien avec une commande n’est créé automatiquement.</p>
          <Button type="button" onClick={() => void handleImport()} disabled={createTransactions.isPending || isError}>
            {createTransactions.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Enregistrement…</> : <><Check className="w-4 h-4 mr-2" />Confirmer l’import</>}
          </Button>
        </>}
      </GlassCard>

      <GlassCard className="p-5">
        <div className="flex items-center gap-2 mb-4"><ReceiptText className="w-4 h-4 text-purple-400" /><h3 className="font-grotesk font-semibold text-foreground">Historique importé</h3></div>
        {isLoading ? <p role="status" className="text-sm text-foreground/50">Chargement…</p> : isError ? <p role="alert" className="text-sm text-red-300">Impossible de charger les transactions : {error instanceof Error ? error.message : "erreur inconnue"}</p> : transactions.length === 0 ? <p className="text-sm text-foreground/50">Aucune opération importée.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-foreground/50 border-b border-foreground/10"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Libellé</th><th className="py-2 pr-3 text-right">Montant</th><th className="py-2">Rapprochement</th></tr></thead>
            <tbody>{transactions.slice(0, 100).map((transaction: { id: string; date: string; label: string; amount: number; currency: string; type: string; reconciled: boolean; matched_order_id?: string | null }) => <tr key={transaction.id} className="border-b border-foreground/5"><td className="py-2 pr-3 whitespace-nowrap">{transaction.date}</td><td className="py-2 pr-3">{transaction.label}</td><td className="py-2 pr-3 text-right whitespace-nowrap">{formatAmount(Number(transaction.amount), transaction.currency)}</td><td className="py-2 text-xs text-foreground/50">{transaction.reconciled ? `Rapprochée · ${transaction.matched_order_id || "vente"}` : transaction.type !== "credit" ? "Dépense à classer" : <div className="flex min-w-60 items-center gap-2"><select aria-label={`Vente associée à ${transaction.label}`} value={orderSelections[transaction.id] || ""} onChange={(event) => setOrderSelections((current) => ({ ...current, [transaction.id]: event.target.value }))} className="max-w-52 rounded border border-foreground/10 bg-background px-2 py-1 text-xs text-foreground"><option value="">Choisir une vente…</option>{sales.slice(0, 100).map((sale: { id: string; product: string; amount: number; date: string }) => <option key={sale.id} value={sale.id}>{sale.product} · {formatAmount(Number(sale.amount), transaction.currency)} · {sale.date}</option>)}</select><Button size="sm" variant="outline" disabled={!orderSelections[transaction.id] || matchingTransactionId === transaction.id} onClick={() => void matchToSale(transaction.id)}>{matchingTransactionId === transaction.id ? <Loader2 className="w-3 h-3 animate-spin" /> : "Associer"}</Button></div>}</td></tr>)}</tbody>
          </table></div>
        )}
        {transactions.length > 100 && <p className="text-[11px] text-foreground/45 mt-2">Affichage des 100 opérations les plus récentes.</p>}
      </GlassCard>
      <div className="flex gap-2 text-[11px] text-foreground/45"><AlertCircle className="w-3.5 h-3.5 shrink-0" />L’import lit le CSV dans le navigateur. Vérifiez les données et la devise dans l’aperçu avant de confirmer.</div>
    </m.div>
  );
}
