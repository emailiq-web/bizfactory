import popupHtml from "./ressel-veille/veille.html?raw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adresseRecherche, comparer } from "./ressel-veille/modele.js";

const url = "https://www.vinted.fr/catalog?search_text=veste&price_to=30&size_ids[]=23";

describe("Veille Vinted", () => {
  it("conserve les filtres du catalogue France", () => {
    expect(adresseRecherche(url)).toBe(new URL(url).href);
    expect(adresseRecherche("https://vinted.fr/catalog/5-men#articles")).toBe("https://www.vinted.fr/catalog/5-men");
    for (const lien of ["http://vinted.fr/catalog", "https://vinted.fr.example.com/catalog", "https://www.vinted.fr/member/1", "https://www.vinted.fr:8080/catalog"]) {
      expect(adresseRecherche(lien)).toBeNull();
    }
  });

  it("compare en centimes et demande les frais inconnus", () => {
    expect(comparer(3000, "24,95", "5.05")).toContain("exactement ton budget");
    expect(comparer(3000, "30", "0,01")).toContain("au-dessus");
    expect(comparer(3000, "29,99", "0")).toContain("sous le budget");
    expect(comparer(3000, "24", "")).toContain("Ajoute le port");
  });
});

describe("Parcours dans la fenêtre de l’extension", () => {
  let records, modified;
  const tick = () => vi.waitFor(() => expect(document.querySelector("#liste a")).toBeTruthy());
  beforeEach(async () => {
    records = {};
    document.body.innerHTML = new DOMParser().parseFromString(popupHtml, "text/html").body.innerHTML;
    vi.resetModules();
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: async () => ({...records}),
          set: async values => { Object.assign(records, values); modified({}, "local"); },
          remove: async key => { delete records[key]; modified({}, "local"); },
        },
        onChanged: { addListener: fn => { modified = fn; } },
      },
      permissions: { request: vi.fn().mockResolvedValue(false) },
    });
    await import("./ressel-veille/veille.js");
  });
  afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ""; });

  it("enregistre, évalue, modifie et retire une recherche", async () => {
    const form = document.querySelector("#ajouter");
    form.elements.nom.value = "Vestes";
    form.elements.lien.value = url;
    form.elements.budget.value = "30";
    form.requestSubmit();
    await tick();
    expect(document.querySelector("#liste a").href).toBe(new URL(url).href);
    const evaluation = document.querySelector("#calcul");
    evaluation.elements.prix.value = "27";
    evaluation.elements.frais.value = "4";
    evaluation.dispatchEvent(new Event("input"));
    expect(document.querySelector("output").textContent).toContain("au-dessus");
    document.querySelector('[aria-label="Modifier « Vestes »"]').click();
    form.elements.budget.value = "35";
    form.requestSubmit();
    await vi.waitFor(() => expect(document.querySelector("output").textContent).toContain("sous le budget"));
    expect(Object.keys(records)).toHaveLength(1);
    document.querySelector('[aria-label="Retirer « Vestes »"]').click();
    await vi.waitFor(() => expect(document.querySelector("#evaluation").hidden).toBe(true));
  });

  it("laisse le choix lorsque les notifications sont refusées", async () => {
    const form = document.querySelector("#ajouter");
    form.elements.nom.value = "Vestes";
    form.elements.lien.value = url;
    form.elements.budget.value = "30";
    form.elements.intervalle.value = "60";
    form.requestSubmit();
    await vi.waitFor(() => expect(document.querySelector("#message").textContent).toContain("Désactivé"));
    expect(records).toEqual({});
  });
});

describe("Rappels locaux", () => {
  it("programme et restaure le rappel, puis ouvre Vinted uniquement au clic", async () => {
    vi.resetModules();
    const cle = "veille:test";
    const recherche = {nom: "Vestes", budget: 3000, url: new URL(url).href, intervalle: 60};
    const event = () => ({ addListener: vi.fn(), hasListener: () => false });
    const api = {
      runtime: { onInstalled: event(), onStartup: event() },
      storage: { local: { get: vi.fn(async () => ({[cle]: recherche})) }, onChanged: event() },
      alarms: { create: vi.fn(), get: vi.fn(), clear: vi.fn(), onAlarm: event() },
      permissions: { contains: vi.fn(async () => true), onAdded: event() },
      notifications: { create: vi.fn(), clear: vi.fn(), onClicked: event() },
      tabs: { create: vi.fn() },
    };
    vi.stubGlobal("chrome", api);
    try {
      await import("./ressel-veille/rappels.js");
      await api.runtime.onStartup.addListener.mock.calls[0][0]();
      expect(api.alarms.create).toHaveBeenCalledWith(cle, {periodInMinutes: 60});
      const reveil = api.alarms.onAlarm.addListener.mock.calls[0][0];
      await reveil({name: cle});
      expect(api.notifications.create).toHaveBeenCalledWith(cle, expect.objectContaining({title: "Rappel de recherche Vinted"}));
      expect(api.tabs.create).not.toHaveBeenCalled();
      api.notifications.onClicked.addListener.mock.calls[0][0](cle);
      await vi.waitFor(() => expect(api.tabs.create).toHaveBeenCalledWith({url: recherche.url}));
      api.storage.onChanged.addListener.mock.calls[0][0]({[cle]: {oldValue: recherche}}, "local");
      await vi.waitFor(() => expect(api.alarms.clear).toHaveBeenCalledWith(cle));
    } finally { vi.unstubAllGlobals(); }
  });
});
