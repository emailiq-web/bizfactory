import { describe, it, expect } from "vitest";
import {
  formatPrice, generateId, generateLicenseKey, cn,
  generateCSVTemplate, parseCSVProducts, parseCSVWithHeaders, applyColumnMapping,
} from "../lib/utils";

describe("formatPrice", () => {
  it("formats a number as EUR in French locale by default", () => {
    expect(formatPrice(29.99)).toBe("29,99 €");
  });

  it("formats zero", () => {
    expect(formatPrice(0)).toBe("0,00 €");
  });

  it("formats large numbers", () => {
    expect(formatPrice(1234.5)).toBe("1 234,50 €");
  });

  it("still supports an explicit currency and locale", () => {
    expect(formatPrice(29.99, "USD", "en-US")).toBe("$29.99");
  });
});

describe("generateId", () => {
  it("generates an 8-character string", () => {
    expect(generateId()).toHaveLength(8);
  });

  it("generates unique ids", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateId()));
    expect(ids.size).toBe(100);
  });
});

describe("generateLicenseKey", () => {
  it("generates a key with 4 parts separated by dashes", () => {
    const key = generateLicenseKey();
    expect(key.split("-")).toHaveLength(4);
  });

  it("each part has 8 characters", () => {
    const key = generateLicenseKey();
    key.split("-").forEach((part) => expect(part).toHaveLength(8));
  });
});

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("px-4", "py-2")).toBe("px-4 py-2");
  });

  it("handles conditional classes", () => {
    const withCondition = (condition: boolean) => cn("base", condition && "hidden", "visible");
    expect(withCondition(false)).toBe("base visible");
  });
});

describe("parseCSVProducts", () => {
  it("gère les virgules à l'intérieur d'un champ entre guillemets", () => {
    const csv = 'name,description,price\n"Chemise, bleue","Une description, avec virgule",29.99\n';
    const products = parseCSVProducts(csv);
    expect(products).toHaveLength(1);
    expect(products[0].name).toBe("Chemise, bleue");
    expect(products[0].description).toBe("Une description, avec virgule");
    expect(products[0].price).toBe(29.99);
  });

  it("gère les guillemets échappés (\"\") dans les champs", () => {
    const csv = 'name,description,price\n"Mug ""Premium""","Texte avec ""guillemets""",12.5\n';
    const products = parseCSVProducts(csv);
    expect(products[0].name).toBe('Mug "Premium"');
    expect(products[0].description).toBe('Texte avec "guillemets"');
  });

  it("gère un retour à la ligne à l'intérieur d'un champ cité", () => {
    const csv = 'name,description,price\n"Livre","Première ligne\nDeuxième ligne",9.99\n';
    const products = parseCSVProducts(csv);
    expect(products).toHaveLength(1);
    expect(products[0].description).toBe("Première ligne\nDeuxième ligne");
  });

  it("relit correctement le modèle CSV généré", () => {
    const products = parseCSVProducts(generateCSVTemplate());
    expect(products).toHaveLength(1);
    expect(products[0].name).toBe("Produit exemple");
    expect(products[0].description).toBe('Description avec une virgule, et un "guillemet"');
    expect(products[0].price).toBe(29.99);
    expect(products[0].cost_price).toBe(15);
    expect(products[0].stock).toBe(100);
    expect(products[0].tags).toEqual(["tag1", "tag2"]);
    expect(products[0].is_physical).toBe(true);
    expect(products[0].weight).toBe(0.5);
  });
});

describe("parseCSVWithHeaders / applyColumnMapping", () => {
  it("retourne les en-têtes détectés et les lignes indexées par en-tête", () => {
    const parsed = parseCSVWithHeaders('Nom,Description,Prix\n"Produit, A","Desc, avec virgule",19.99\n');
    expect(parsed.headers).toEqual(["Nom", "Description", "Prix"]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0].Nom).toBe("Produit, A");
    expect(parsed.rows[0].Prix).toBe("19.99");
  });

  it("applique une correspondance de colonnes personnalisée", () => {
    const { rows } = parseCSVWithHeaders('Nom,Description,Prix,Stock,Catégorie\n"Produit, A","Description",19.99,5,Vêtements\n');
    const mapped = applyColumnMapping(rows, {
      name: "Nom",
      description: "Description",
      price: "Prix",
      stock: "Stock",
      category: "Catégorie",
    });
    expect(mapped).toHaveLength(1);
    expect(mapped[0]).toMatchObject({
      name: "Produit, A",
      description: "Description",
      price: 19.99,
      stock: 5,
      category: "Vêtements",
    });
  });

  it("ignore les lignes sans nom et les colonnes non associées", () => {
    const { rows } = parseCSVWithHeaders('Titre,Prix\n,19.99\n"Valide",5.5\n');
    const mapped = applyColumnMapping(rows, { name: "Titre", price: "Prix", stock: "Colonne absente" });
    expect(mapped).toHaveLength(1);
    expect(mapped[0].stock).toBe(0);
  });
});
