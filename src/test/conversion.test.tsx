import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CartSuggestions, ProductSections, ShippingProgress, VolumeOffers } from "../components/ConversionWidgets";
import { priceLine, shippingFee, type ConversionOffer } from "../lib/conversion";

const item = { id: "tea", name: "Thé", stock: 9, price: 9.99 };
const extra = { id: "cup", name: "Tasse", stock: 1, price: 8 };
const duo: ConversionOffer = { id: "duo", store_id: "shop", product_id: item.id, kind: "volume",
  title: "Le duo", published: true, min_quantity: 2, discount_percent: 10, extra_product_id: null };
const cross: ConversionOffer = { ...duo, id: "cross", kind: "cross_sell", title: "Avec votre thé", extra_product_id: extra.id, min_quantity: null, discount_percent: null };

describe("Offres BizFactory", () => {
  it("publie le texte et la vidéo de l’article et calcule la livraison sur le montant remisé", () => {
    const blocks: ConversionOffer[] = [
      { ...duo, kind: "section", title: "Conseil", body_text: "Infuser trois minutes." },
      { ...duo, id: "video", kind: "story", title: "Démonstration", video_url: "https://media.example.test/the.mp4" },
      { ...duo, id: "draft", kind: "section", title: "Brouillon", published: false },
    ];
    render(<><ProductSections productId="tea" offers={blocks}/><ShippingProgress total={45} currency="EUR"/></>);
    expect(screen.getByText("Infuser trois minutes.")).toBeInTheDocument();
    expect(screen.getByLabelText("Démonstration")).toHaveAttribute("src", "https://media.example.test/the.mp4");
    expect(screen.queryByText("Brouillon")).toBeNull();
    expect(screen.getByRole("progressbar")).toHaveValue(45);
  });
  it("applique le meilleur palier publié à l’unité, y compris en devise sans centimes", () => {
    const offers = [duo, { ...duo, discount_percent: 15, min_quantity: 4 }, { ...duo, published: false, discount_percent: 80 }];
    expect(priceLine("tea", 9.99, 1, offers).total).toBe(9.99);
    expect(priceLine("tea", 9.99, 2, offers)).toMatchObject({ unit: 8.99, total: 17.98, savings: 2 });
    expect(priceLine("tea", 9.99, 4, offers).total).toBe(33.96);
    expect(priceLine("cup", 8, 4, offers).total).toBe(32);
    expect(priceLine("tea", 99, 2, offers, "JPY").total).toBe(178);
    expect(shippingFee(49.99)).toBe(5.99);
    expect(shippingFee(50)).toBe(0);
  });
  it("complète seulement la quantité manquante et respecte le stock", () => {
    const add = vi.fn();
    const { rerender } = render(<VolumeOffers product={item} offers={[duo]} currency="EUR" inCart={1} add={add}/>);
    fireEvent.click(screen.getByRole("button", { name: /Le duo/ }));
    expect(add).toHaveBeenCalledWith(1);
    rerender(<VolumeOffers product={{ ...item, stock: 1 }} offers={[duo]} currency="EUR" inCart={0} add={add}/>);
    expect(screen.getByRole("button", { name: /Le duo/ })).toBeDisabled();
  });
  it("propose un complément disponible une seule fois et le retire après ajout", () => {
    const add = vi.fn();
    const props = { products: [item, extra], offers: [cross, cross], currency: "EUR", add };
    const { rerender } = render(<CartSuggestions {...props} cart={{ tea: 1 }}/>);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter Tasse" }));
    expect(add).toHaveBeenCalledWith(extra);
    rerender(<CartSuggestions {...props} cart={{ tea: 1, cup: 1 }}/>);
    expect(screen.queryByText("Avec votre thé")).toBeNull();
    rerender(<CartSuggestions {...props} cart={{}}/>);
    expect(screen.queryByText("Avec votre thé")).toBeNull();
  });
});
