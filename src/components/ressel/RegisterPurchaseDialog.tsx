import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { useCreateResselProduct } from "../../lib/queries";
import { computeMargin } from "../../lib/margin";
import { generateId } from "../../lib/utils";
import { cn } from "../../lib/utils";
import { ORIGIN_LABELS, eur, purchaseUnitCost, type VeilleOrigin } from "../../lib/resselVeille";

/**
 * Données pré-remplies depuis une annonce de veille (étape 4) ou une autre
 * source. `noteKind` distingue ce qui vient d'un rappel local, d'une
 * notification officielle Vinted ou d'une simple estimation de prix : ces
 * origines ne doivent jamais être présentées comme une vente confirmée.
 */
export type PurchasePrefill = {
  name: string;
  costPrice?: number | null;
  extraFees?: number | null;
  sellPrice?: number | null;
  platform?: string;
  note?: string;
  noteKind?: VeilleOrigin;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefill?: PurchasePrefill | null;
  onRegistered?: () => void;
};

const noteStyles: Record<VeilleOrigin, string> = {
  rappel: "bg-amber-500/10 border-amber-500/25 text-amber-300",
  notification: "bg-blue-500/10 border-blue-500/25 text-blue-300",
  estimation: "bg-violet-500/10 border-violet-500/25 text-violet-300",
};

/**
 * « Enregistrer un achat » : saisir le prix d'achat et les frais réellement
 * payés, calculer un coût de revient honnête, puis créer l'article de stock.
 * L'article est créé sans fiche publique : il apparaîtra dans « à publier » et
 * sa marge ne sera calculée qu'après une vraie vente.
 */
export default function RegisterPurchaseDialog({ open, onOpenChange, prefill, onRegistered }: Props) {
  const queryClient = useQueryClient();
  const create = useCreateResselProduct();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [extraFees, setExtraFees] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [platform, setPlatform] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Pré-remplissage sans ressaisie quand l'utilisateur vient d'une annonce.
  useEffect(() => {
    if (!open) return;
    setName(prefill?.name ?? "");
    setCostPrice(prefill?.costPrice != null && prefill.costPrice > 0 ? String(prefill.costPrice) : "");
    setExtraFees(prefill?.extraFees != null && prefill.extraFees > 0 ? String(prefill.extraFees) : "");
    setSellPrice(prefill?.sellPrice != null && prefill.sellPrice > 0 ? String(prefill.sellPrice) : "");
    setPlatform(prefill?.platform ?? "");
    setQuantity("1");
    setError(null);
    const t = window.setTimeout(() => nameRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open, prefill]);

  // Navigation clavier : Échap ferme la fenêtre.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onOpenChange]);

  const num = (v: string) => {
    const parsed = parseFloat(v.replace(",", "."));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  };

  const buyPrice = num(costPrice);
  const fees = num(extraFees);
  const sell = num(sellPrice);
  const qty = Math.max(1, Math.trunc(Number(quantity) || 1));
  // Coût de revient = prix d'achat + port/frais réellement payés.
  const unitCost = purchaseUnitCost(buyPrice, fees);

  const marginPreview =
    sell != null && unitCost != null
      ? computeMargin({
          revenue: sell,
          productCost: unitCost,
          fees: null,
          feeLabel: "frais vendeur",
        })
      : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Indiquez le nom de l'article acheté.");
      return;
    }
    if (buyPrice == null || buyPrice <= 0) {
      setError("Indiquez un prix d'achat supérieur à 0 €.");
      return;
    }

    try {
      await create.mutateAsync({
        id: `RS-${generateId()}`,
        name: name.trim(),
        image: "📦",
        cost_price: unitCost,
        sell_price: sell ?? 0,
        stock: qty,
        platform: platform.trim() || prefill?.platform || "Achat manuel",
        category: "",
        status: "actif",
        margin: 0,
        added_date: new Date().toISOString().slice(0, 10),
      });
      queryClient.invalidateQueries({ queryKey: ["ressel"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      onOpenChange(false);
      onRegistered?.();
    } catch (err: any) {
      setError(`Enregistrement impossible : ${err?.message || "erreur inconnue"}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent role="dialog" aria-modal="true" aria-label="Enregistrer un achat">
        <DialogHeader>
          <DialogTitle>Enregistrer un achat</DialogTitle>
          <p className="text-[11px] text-foreground/50">
            Saisissez ce que vous avez réellement payé. Le coût de revient sert de base au calcul de marge lors de la vente.
          </p>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          {prefill?.note && prefill.noteKind && (
            <div className={cn("flex items-start gap-2 p-2.5 rounded-xl border text-[11px] leading-relaxed", noteStyles[prefill.noteKind])}>
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{ORIGIN_LABELS[prefill.noteKind]}</p>
                <p className="opacity-90 mt-0.5 break-words">{prefill.note}</p>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="purchase-name" className="block text-[11px] text-foreground/60 mb-1">
              Article acheté <span className="text-red-400">*</span>
            </label>
            <Input
              id="purchase-name"
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Veste en jean Levi's"
              autoComplete="off"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="purchase-price" className="block text-[11px] text-foreground/60 mb-1">
                Prix d'achat (€) <span className="text-red-400">*</span>
              </label>
              <Input
                id="purchase-price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="18"
              />
            </div>
            <div>
              <label htmlFor="purchase-fees" className="block text-[11px] text-foreground/60 mb-1">
                Frais / port à l'achat (€)
              </label>
              <Input
                id="purchase-fees"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={extraFees}
                onChange={(e) => setExtraFees(e.target.value)}
                placeholder="4"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="purchase-sell" className="block text-[11px] text-foreground/60 mb-1">
                Prix de vente prévu (€) <span className="text-foreground/30">facultatif</span>
              </label>
              <Input
                id="purchase-sell"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                placeholder="40"
              />
            </div>
            <div>
              <label htmlFor="purchase-qty" className="block text-[11px] text-foreground/60 mb-1">
                Quantité
              </label>
              <Input
                id="purchase-qty"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="purchase-platform" className="block text-[11px] text-foreground/60 mb-1">
              Provenance <span className="text-foreground/30">facultatif</span>
            </label>
            <Input
              id="purchase-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="Ex. Vinted, friperie, achat manuel"
              autoComplete="off"
            />
          </div>

          <div className="p-3 rounded-xl bg-foreground/[0.03] border border-foreground/[0.06] space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-foreground/60">Coût de revient unitaire</span>
              <span className={cn("font-semibold", unitCost != null ? "text-foreground" : "text-amber-400")}>
                {unitCost != null ? eur.format(unitCost) : "à renseigner"}
              </span>
            </div>
            {marginPreview && (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground/60">Marge prévue avant frais vendeur</span>
                  <span className={cn("font-semibold", marginPreview.net != null && marginPreview.net > 0 ? "text-emerald-400" : "text-amber-400")}>
                    {marginPreview.net != null ? eur.format(marginPreview.net) : "à renseigner"}
                  </span>
                </div>
                <p className="text-[10px] text-amber-400/80">
                  Estimation : les frais vendeur réels ne sont pas encore connus et seront déduits lors de la vente.
                </p>
              </>
            )}
          </div>

          {error && (
            <p className="flex items-start gap-1.5 text-[11px] text-red-400">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" disabled={create.isPending} className="flex-1">
              {create.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enregistrement…</>
              ) : (
                <><CheckCircle2 className="w-4 h-4 mr-2" /> Enregistrer l'achat</>
              )}
            </Button>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} aria-label="Fermer">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
