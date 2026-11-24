/**
 * Veille Vinted → revente : logique partagée avec l'extension locale
 * `extensions/ressel-veille/modele.js`.
 *
 * Les montants sont traités en centimes entiers, exactement comme dans
 * l'extension, pour éviter que 18,10 € + 4,00 € devienne 22,099999 €. Le but de
 * ce module est double :
 *  - afficher la comparaison au budget avec les mêmes mots que l'extension ;
 *  - transformer une annonce choisie en achat pré-rempli, sans ressaisie.
 *
 * Aucune estimation de prix n'est présentée comme une vente confirmée : l'origine
 * (rappel local, notification officielle Vinted, estimation) est conservée et
 * affichée dans le formulaire d'enregistrement.
 */

export type VeilleOrigin = "rappel" | "notification" | "estimation";

export const ORIGIN_LABELS: Record<VeilleOrigin, string> = {
  rappel: "Rappel programmé localement",
  notification: "Notification officielle Vinted",
  estimation: "Estimation de prix",
};

export const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

/** Port de `centimes()` de l'extension : accepte « 18 », « 18,5 », « 18,50 ». */
export function centimes(texte: unknown): number | null {
  const montant = String(texte ?? "").trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(montant)) return null;
  const [euros, fraction = ""] = montant.split(".");
  const valeur = Number(euros) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(valeur) ? valeur : null;
}

export function formatCents(valeur: number): string {
  return eur.format(valeur / 100);
}

/**
 * Coût de revient unitaire enregistré dans `ressel_products.cost_price` :
 * prix d'achat + port/frais réellement payés. Un prix absent reste `null`
 * (« à renseigner ») ; des frais laissés vides valent 0 (rien déclaré).
 */
export function purchaseUnitCost(price: number | null, extraFees: number | null): number | null {
  if (price == null || !Number.isFinite(price) || price <= 0) return null;
  const fees = extraFees != null && Number.isFinite(extraFees) && extraFees >= 0 ? extraFees : 0;
  return Math.round((price + fees) * 100) / 100;
}

/** Port de `comparer()` de l'extension, avec le budget exprimé en centimes. */
export function comparerBudget(budget: number | null, prixTexte: unknown, fraisTexte: unknown): string {
  const prix = centimes(prixTexte);
  const frais = centimes(fraisTexte);
  if (prix === null) return "Indique le prix affiché.";
  if (frais === null) {
    return "Ajoute le port et les frais pour comparer le total. Saisis 0 s’ils sont offerts.";
  }
  const total = prix + frais;
  if (!Number.isSafeInteger(total)) return "Vérifie les montants saisis.";
  if (budget == null) return `Total ${formatCents(total)} · budget non renseigné.`;
  if (total === budget) return `Total ${formatCents(total)} · exactement ton budget.`;
  const ecart = total < budget ? "sous le budget" : "au-dessus du budget";
  return `Total ${formatCents(total)} · ${formatCents(Math.abs(budget - total))} ${ecart}.`;
}

export type WatchAdInput = {
  name: string;
  price: string;
  fees: string;
  budget: string;
  origin: VeilleOrigin;
  platform?: string;
};

export type WatchAdAnalysis = {
  totalCents: number | null;
  budgetCents: number | null;
  withinBudget: boolean;
  message: string;
  canRegister: boolean;
  prefill: {
    name: string;
    costPrice: number | null;
    extraFees: number | null;
    sellPrice: number | null;
    platform: string;
    note: string;
    noteKind: VeilleOrigin;
  } | null;
};

/**
 * Analyse une annonce et construit le pré-remplissage de l'achat. Le coût
 * d'achat reprend le total prix + port/frais saisi ici : aucune ressaisie.
 */
export function analyseAnnonce(ad: WatchAdInput): WatchAdAnalysis {
  const budgetCents = centimes(ad.budget);
  const priceCents = centimes(ad.price);
  const feesCents = centimes(ad.fees);
  const message = comparerBudget(budgetCents, ad.price, ad.fees);
  const totalCents =
    priceCents != null && feesCents != null && Number.isSafeInteger(priceCents + feesCents)
      ? priceCents + feesCents
      : null;
  const canRegister = Boolean(ad.name.trim()) && totalCents != null && totalCents > 0;
  const originNote = ORIGIN_LABELS[ad.origin];

  return {
    totalCents,
    budgetCents,
    withinBudget: totalCents != null && budgetCents != null ? totalCents <= budgetCents : false,
    message,
    canRegister,
    prefill: canRegister
      ? {
          name: ad.name.trim(),
          costPrice: totalCents! / 100,
          extraFees: 0,
          sellPrice: null,
          platform: ad.platform?.trim() || "Vinted",
          note: `${originNote}. ${message} Le total est repris tel quel comme coût d'achat ; corrigez-le si le prix final change.`,
          noteKind: ad.origin,
        }
      : null,
  };
}
