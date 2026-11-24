import {PREFIX, estRecherche} from "./modele.js";

async function programmer(cle, valeur) {
  if (estRecherche(valeur) && valeur.intervalle) {
    const existant = await chrome.alarms.get(cle);
    if (existant?.periodInMinutes !== valeur.intervalle) {
      await chrome.alarms.create(cle, { periodInMinutes: valeur.intervalle });
    }
  } else {
    await chrome.alarms.clear(cle);
    if (chrome.notifications) await chrome.notifications.clear(cle);
  }
}

async function restaurer() {
  const donnees = await chrome.storage.local.get(null);
  await Promise.all(Object.entries(donnees)
    .filter(([cle]) => cle.startsWith(PREFIX))
    .map(([cle, valeur]) => programmer(cle, valeur)));
}
chrome.runtime.onInstalled.addListener(restaurer);
chrome.runtime.onStartup.addListener(restaurer);

chrome.storage.onChanged.addListener((changements, zone) => {
  if (zone !== "local") return;
  for (const [cle, modification] of Object.entries(changements)) {
    if (cle.startsWith(PREFIX)) void programmer(cle, modification.newValue);
  }
});

chrome.alarms.onAlarm.addListener(async ({ name }) => {
  if (!name.startsWith(PREFIX)) return;
  const recherche = (await chrome.storage.local.get(name))[name];
  if (!estRecherche(recherche) || !recherche.intervalle) {
    await chrome.alarms.clear(name);
    return;
  }
  if (!await chrome.permissions.contains({permissions: ["notifications"]})) return;
  await chrome.notifications.create(name, {
    type: "basic", iconUrl: "icone.png", title: "Rappel de recherche Vinted",
    message: recherche.nom + " · Clique pour consulter les résultats sur Vinted."
  });
});

function ouvrirDepuisRappel(cle) {
  if (!cle.startsWith(PREFIX)) return;
  void chrome.storage.local.get(cle).then(async (donnees) => {
    if (estRecherche(donnees[cle])) await chrome.tabs.create({url: donnees[cle].url});
    await chrome.notifications.clear(cle);
  });
}

// L’API notifications est facultative et peut être activée après l’installation.
function ecouterNotifications() {
  if (chrome.notifications && !chrome.notifications.onClicked.hasListener(ouvrirDepuisRappel)) {
    chrome.notifications.onClicked.addListener(ouvrirDepuisRappel);
  }
}
ecouterNotifications();
chrome.permissions.onAdded.addListener(ecouterNotifications);
