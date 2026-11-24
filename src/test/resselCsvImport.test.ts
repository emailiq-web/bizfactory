import { describe, expect, it } from "vitest";
import { buildRows } from "../pages/ressel/ResselCsvImport";

describe("import CSV Ressel", () => {
  it("distingue un coût inconnu d'un coût nul", () => {
    const { prepared } = buildRows(
      [["Nom", "Prix", "Coût"], ["Article A", "20", ""], ["Article B", "20", "0"]],
      { name: "Nom", sell_price: "Prix", cost_price: "Coût" } as Parameters<typeof buildRows>[1],
    );
    expect(prepared[0].errors).toEqual([]);
    expect(prepared[0].product.cost_price).toBeNull();
    expect(prepared[0].product.margin).toBeNull();
    expect(prepared[1].product.cost_price).toBe(0);
    expect(prepared[1].product.margin).toBe(100);
  });
});
