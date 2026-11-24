import { PREFIX, adresseRecherche, centimes, comparer, estRecherche, formatPrix } from "./modele.js";

const liste = document.querySelector("#liste");
const editeur = document.querySelector("#editeur");
const ajout = document.querySelector("#ajouter");
const calcul = document.querySelector("#calcul");
const selection = calcul.elements.recherche;
const message = document.querySelector("#message");
let recherches = new Map();
let cleEditee = null;

function afficherBudget() {
  const recherche = recherches.get(selection.value);
  document.querySelector("#resultat").textContent = recherche
    ? comparer(recherche.budget, calcul.elements.prix.value, calcul.elements.frais.value)
    : "";
}

function modifier(cle, recherche) {
  cleEditee = cle;
  ajout.elements.nom.value = recherche.nom;
  ajout.elements.lien.value = recherche.url;
  ajout.elements.budget.value = (recherche.budget / 100).toFixed(2).replace(".", ",");
  ajout.elements.intervalle.value = String(recherche.intervalle);
  editeur.open = true;
  ajout.elements.nom.focus();
}

function fermerFormulaire() {
  cleEditee = null;
  ajout.reset();
  editeur.open = false;
}

function action(libelle, nom, handler) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "secondary";
  bouton.textContent = libelle;
  bouton.setAttribute("aria-label", libelle + " « " + nom + " »");
  bouton.addEventListener("click", handler);
  return bouton;
}

async function actualiser() {
  const valeurs = await chrome.storage.local.get(null);
  recherches = new Map(Object.entries(valeurs)
    .filter(([cle, valeur]) => cle.startsWith(PREFIX) && estRecherche(valeur))
    .sort((a, b) => a[1].nom.localeCompare(b[1].nom, "fr")));
  const precedente = selection.value;
  selection.replaceChildren();
  liste.replaceChildren();
  for (const [cle, recherche] of recherches) {
    const ligne = document.createElement("li");
    const lien = document.createElement("a");
    lien.href = recherche.url;
    lien.target = "_blank";
    lien.rel = "noopener noreferrer";
    lien.textContent = recherche.nom + " ↗";
    const infos = document.createElement("small");
    const frequence = recherche.intervalle === 60 ? " · rappel horaire"
      : recherche.intervalle === 1440 ? " · rappel quotidien" : "";
    infos.textContent = "Budget " + formatPrix(recherche.budget) + frequence;
    const actions = document.createElement("div");
    actions.className = "actions";
    actions.append(action("Modifier", recherche.nom, () => modifier(cle, recherche)),
      action("Retirer", recherche.nom, async () => {
        try {
          await chrome.storage.local.remove(cle);
          if (cleEditee === cle) fermerFormulaire();
          message.textContent = "Recherche retirée.";
        } catch { message.textContent = "Impossible de retirer cette recherche."; }
      }));
    ligne.append(lien, infos, actions);
    liste.append(ligne);
    selection.add(new Option(recherche.nom, cle));
  }
  if (recherches.has(precedente)) selection.value = precedente;
  document.querySelector("#vide").hidden = recherches.size > 0;
  document.querySelector("#evaluation").hidden = recherches.size === 0;
  afficherBudget();
}

ajout.addEventListener("submit", async (event) => {
  event.preventDefault();
  const nom = ajout.elements.nom.value.trim();
  const url = adresseRecherche(ajout.elements.lien.value.trim());
  const budget = centimes(ajout.elements.budget.value);
  const intervalle = Number(ajout.elements.intervalle.value);
  if (!url || !nom || budget === null || budget <= 0) {
    message.textContent = "Vérifie le nom, le lien du catalogue Vinted France et le budget positif en euros.";
    return;
  }
  try {
    if (intervalle && !await chrome.permissions.request({permissions: ["notifications"]})) {
      message.textContent = "Autorise les notifications ou choisis « Désactivé » pour enregistrer ta recherche.";
      return;
    }
    const cle = cleEditee ?? PREFIX + crypto.randomUUID();
    await chrome.storage.local.set({[cle]: {nom, url, budget, intervalle}});
    fermerFormulaire();
    await actualiser();
    selection.value = cle;
    afficherBudget();
    message.textContent = "Recherche enregistrée.";
  } catch { message.textContent = "Impossible d’enregistrer la recherche sur cet appareil."; }
});
editeur.addEventListener("toggle", () => {
  if (!editeur.open) { cleEditee = null; ajout.reset(); }
});
calcul.addEventListener("submit", event => event.preventDefault());
calcul.addEventListener("input", afficherBudget);
selection.addEventListener("change", afficherBudget);
chrome.storage.onChanged.addListener((_changements, zone) => {
  if (zone === "local") void actualiser().catch(() => { message.textContent = "Lecture du stockage impossible."; });
});
void actualiser().catch(() => { message.textContent = "Lecture du stockage impossible."; });
