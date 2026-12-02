import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("PlanCheckout — délivrance après vérification serveur", () => {
  const code = read("src/pages/PlanCheckout.tsx");

  it("ne considère pas le retour Stripe comme une preuve de paiement", () => {
    expect(code).toContain('searchParams.getAll("payment_intent")');
    expect(code).toContain("confirmPayment(returnedIntent, planId)");
    expect(code).not.toContain("checkoutUrl");
  });

  it("laisse Stripe ajouter le PaymentIntent à l'URL de retour", () => {
    expect(code).toContain("const returnUrl = `${window.location.origin}${window.location.pathname}`");
    expect(code).not.toContain("{PAYMENT_INTENT_ID}");
    expect(code).toContain('redirect: "always"');
  });

  it("renvoie vers le tableau de bord après licence active, pas vers l'activation", () => {
    expect(code).toContain('navigate("/dashboard")');
    expect(code).toContain("Aller au tableau de bord");
    // La licence est déjà active côté serveur : /license-activation renverrait
    // « clé déjà utilisée ». Le CTA ne doit donc pas y renvoyer.
    expect(code).not.toContain('navigate("/license-activation")');
  });

  it("mentionne la vérification de la boîte de réception sans affirmer l'envoi, et les liens légaux", () => {
    expect(code).toContain("Un e-mail de confirmation a été demandé");
    expect(code).toContain("vérifiez votre boîte de réception");
    expect(code).toContain('to="/legal/mentions-legales"');
    expect(code).toContain('to="/legal/confidentialite"');
    expect(code).toContain('to="/legal/cgv"');
  });
});

describe("PublicPacks — achat via Stripe, source de vérité unique", () => {
  const code = read("src/pages/PublicPacks.tsx");

  it("redirige l'achat vers le checkout Stripe du pack", () => {
    expect(code).toContain('navigate(`/plan-checkout/${pack.id}`)');
    expect(code).not.toContain("useBuyPack");
    expect(code).not.toContain("localStorage");
  });

  it("prend prix et volume dans LIFETIME_PACKS sans copie locale", () => {
    expect(code).toContain('from "../lib/plans"');
    expect(code).toContain("LIFETIME_PACKS.find");
    expect(code).toContain("price: catalog.price, products: catalog.products");
  });

  it("affiche les prix en euros", () => {
    expect(code).toContain("{pack.price} €");
  });
});
