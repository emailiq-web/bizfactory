export const PREFIX = "veille:";
export const INTERVALLES = [0, 60, 1440];

export function adresseRecherche(texte) {
  let url;
  try { url = new URL(texte); } catch { return null; }
  if (url.protocol !== "https:" || !["vinted.fr", "www.vinted.fr"].includes(url.hostname)
      || url.username || url.password || url.port
      || !/^\/catalog(?:\/\d+(?:-[^/]+)?)?\/?$/.test(url.pathname)) return null;
  url.hostname = "www.vinted.fr";
  url.hash = "";
  return url.href;
}

export function centimes(texte) {
  const montant = String(texte).trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(montant)) return null;
  const [euros, fraction = ""] = montant.split(".");
  const valeur = Number(euros) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(valeur) ? valeur : null;
}

export function estRecherche(valeur) {
  return valeur && typeof valeur.nom === "string" && valeur.nom.trim() &&
    typeof valeur.url === "string" && adresseRecherche(valeur.url) === valeur.url &&
    Number.isSafeInteger(valeur.budget) && valeur.budget > 0 &&
    INTERVALLES.includes(valeur.intervalle);
}

const euros = new Intl.NumberFormat("fr-FR", {style: "currency", currency: "EUR"});
export const formatPrix = (valeur) => euros.format(valeur / 100);

export function comparer(budget, prixTexte, fraisTexte) {
  const prix = centimes(prixTexte);
  const frais = centimes(fraisTexte);
  if (prix === null) return "Indique le prix affiché.";
  if (frais === null) return "Ajoute le port et les frais pour comparer le total. Saisis 0 s’ils sont offerts.";
  const total = prix + frais;
  if (!Number.isSafeInteger(total)) return "Vérifie les montants saisis.";
  if (total === budget) return `Total ${formatPrix(total)} · exactement ton budget.`;
  const ecart = total < budget ? "sous le budget" : "au-dessus du budget";
  return `Total ${formatPrix(total)} · ${formatPrix(Math.abs(budget - total))} ${ecart}.`;
}
