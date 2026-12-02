import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "../..");
const read = (relative: string) => readFileSync(resolve(root, relative), "utf8");

describe("resolvePlan — source de vérité abonnement", () => {
  const security = read("supabase/functions/_shared/security.ts");
  const fn = security.slice(
    security.indexOf("export async function resolvePlan"),
    security.indexOf("Quota mensuel + limite absolue"),
  );

  it("lit le statut et l'échéance en plus du plan", () => {
    expect(fn).toContain('.select("plan, status, current_period_end")');
  });

  it("n'accorde un plan que si le statut est actif et la période non échue", () => {
    expect(fn).toContain('status !== "active" && status !== "trialing"');
    expect(fn).toContain("Number.isFinite(periodEndMs)");
    expect(fn).toContain("periodEndMs <= Date.now()");
    expect(fn).toContain('return "free"');
  });

  it("limite les plans payants à une liste fermée", () => {
    expect(security).toContain('new Set(["starter", "pro", "enterprise"])');
  });
});

describe("waitlist-welcome — confirmation anonyme durcie", () => {
  const fn = read("supabase/functions/waitlist-welcome/index.ts");

  it("valide strictement l'adresse et l'action d'inscription", () => {
    expect(fn).toContain("email: z.string().trim().max(254)");
    expect(fn).toContain('action: z.literal("subscribe").optional()');
    expect(fn).toContain("}).strict()");
  });

  it("ne fait pas confiance au navigateur pour le destinataire ou le contenu", () => {
    expect(fn).toContain("to: [email]");
    expect(fn).toContain("subject: SUBJECT");
    expect(fn).toContain("html: renderWelcomeEmail(confirmationLink)");
    expect(fn).not.toMatch(/\bfrom:\s*body|\bto:\s*body|\bsubject:\s*body|\bhtml:\s*body/);
  });

  it("exige que l'adresse soit réellement inscrite avant envoi", () => {
    expect(fn).toContain('client.rpc("join_waitlist", { p_email: email })');
    expect(fn.indexOf("await registerEmail(email)")).toBeLessThan(fn.indexOf("await sendWelcomeEmail(email, link.toString(), tokenHash)"));
    expect(fn).toContain('.from("waitlist_entries")');
    expect(fn).toContain('.eq("email", email)');
    expect(fn).not.toContain('"not_subscribed"');
  });

  it("applique une limite de débit avec une clé hashée, sans IP persistée", () => {
    expect(fn).toContain('"consume_public_rate_limit"');
    expect(fn).toContain('sha256Hex(`${RATE_LIMIT_NAMESPACE}:${clientIp(req)}`)');
  });

  it("utilise une clé d'idempotence propre à chaque lien de confirmation", () => {
    expect(fn).toContain('"Idempotency-Key": idempotencyKey');
    expect(fn).toContain("`bf-waitlist-${tokenHash}`");
  });

  it("n'ajoute aucun chiffre d'inscrits", () => {
    expect(fn).not.toMatch(/\d+\s*(inscrits|membres|personnes)/i);
    expect(fn).toContain("Merci de nous avoir rejoint");
  });

  it("déclare la fonction comme anonyme avec garde-fous serveur", () => {
    const config = read("supabase/config.toml");
    expect(config).toContain("[functions.waitlist-welcome]");
    expect(config).toMatch(/\[functions\.waitlist-welcome\]\nverify_jwt = false/);
  });
});

describe("limite de débit publique — un compteur par fonction", () => {
  // `consume_public_rate_limit` (migration 14) ne stocke qu'une ligne par clé :
  // la seule isolation possible est le préfixe de la clé. Sans lui, la vitrine
  // (60/min) et les inscriptions (5/min) se bloquaient mutuellement.
  const cases = [
    ["supabase/functions/waitlist-welcome/index.ts", '"waitlist-welcome"'],
    ["supabase/functions/newsletter-optin/index.ts", '"newsletter-optin"'],
    ["supabase/functions/storefront/index.ts", '"storefront"'],
  ] as const;

  for (const [file, namespace] of cases) {
    it(`${file} : clé de débit préfixée par le nom de la fonction`, () => {
      const source = read(file);
      expect(source).toContain('"consume_public_rate_limit"');
      expect(source).toContain(`const RATE_LIMIT_NAMESPACE = ${namespace};`);
      expect(source).toMatch(/RATE_LIMIT_NAMESPACE\}:\$\{/);
    });
  }

  it("place-order garde sa propre clé de débit", () => {
    expect(read("supabase/functions/place-order/index.ts")).toContain('digest("checkout:" + ip)');
  });
});

describe("fonctions email — liste blanche et templates serveur", () => {
  const templates = read("supabase/functions/_shared/emailTemplates.ts");
  const emailFunctions = [
    ["send-email-secure", read("supabase/functions/send-email-secure/index.ts")],
    ["send-email", read("supabase/functions/send-email/index.ts")],
  ] as const;

  for (const [name, source] of emailFunctions) {
    it(`${name} : JWT + quota + opération validée`, () => {
      expect(source).toContain("requireUser(req)");
      expect(source).toContain('enforceRateLimit(createServiceClient(), userId, "email")');
      expect(source).toContain("z.enum([...EMAIL_OPERATIONS])");
      expect(source).toContain("selectEmailTemplate(");
      expect(source).toContain("errorResponse(error)");
    });

    it(`${name} : aucun destinataire/objet/HTML venant du navigateur`, () => {
      expect(source).not.toContain("input.to");
      expect(source).not.toContain("input.subject");
      expect(source).not.toContain("input.html");
      expect(source).not.toContain("payload.to");
      expect(source).toContain("sendConfiguredEmail(");
      expect(source).not.toContain("fetch(");
    });
  }

  it("les templates sont figés et le destinataire est résolu côté serveur", () => {
    expect(templates).toContain('"license_activated"');
    expect(templates).toContain('"license_expiring"');
    expect(templates).toContain('"admin_license_alert"');
    expect(templates).toContain("context.email");
    expect(templates).toContain("context.isAdmin");
    expect(templates).toContain('Deno.env.get("ADMIN_NOTIFICATION_EMAIL")');
    expect(templates).toContain("escapeHtml");
    expect(templates).not.toContain("input.");
  });

  it("les deux fonctions restent déployées, la désactivation live est manuelle", () => {
    const config = read("supabase/config.toml");
    const deploy = read("supabase/setup/deploy-functions.ps1");
    expect(config).toContain("[functions.send-email-secure]");
    expect(config).toContain("[functions.send-email]");
    expect(deploy).toContain('"send-email-secure"');
    expect(deploy).toContain('"send-email"');
    expect(deploy).toContain("désactivation live");
    // Le domaine vérifié Resend est onboarding@ : ne pas réécrire l'expéditeur
    // en noreply@ lors d'un redéploiement des Edge Functions.
    expect(deploy).toContain("BizFactory <onboarding@bizfactory.fr>");
    expect(deploy).not.toContain("BizFactory <noreply@bizfactory.fr>");
  });
});

describe("ressel-ai-description — quota et brouillon", () => {
  const source = read("supabase/functions/ressel-ai-description/index.ts");

  it("aligne identité, limite de débit et quota sur bizia-generate-store", () => {
    expect(source).toContain("requireUser(req)");
    expect(source).toContain('enforceRateLimit(service, userId, "ressel-ai")');
    expect(source).toContain('consumeQuota(service, userId, plan, "ai")');
    expect(source).toContain("resolvePlan(supabase, userId)");
    expect(source).not.toContain("auth.getUser(");
    expect(source).toContain("errorResponse(error)");
  });

  it("ne renvoie qu'un brouillon relu par le marchand", () => {
    expect(source).toContain("draft: true");
    expect(source).toContain("Ne prétends jamais qu'une publication a eu lieu");
  });
});

describe("builder-deploy — plan, environnement et propriété", () => {
  const source = read("supabase/functions/builder-deploy/index.ts");

  it("exige un abonnement payant relu côté serveur", () => {
    expect(source).toContain("resolvePlan(supabase, userId)");
    expect(source).toContain("isPaidPlan(plan)");
    expect(source).toContain('"plan_required"');
  });

  it("n'accepte que des variables publiques en liste blanche", () => {
    const whitelist = source.slice(
      source.indexOf("const ALLOWED_ENV_KEYS"),
      source.indexOf("function vercelHeaders"),
    );
    expect(whitelist).toContain("NEXT_PUBLIC_");
    expect(whitelist).not.toMatch(/API_KEY|SECRET_KEY|ACCESS_TOKEN|PASSWORD/i);
    expect(source).toContain("validateEnv(payload.env)");
    expect(source).not.toContain("Object.entries(payload.env)");
  });

  it("lie le nom au user et ne révèle que ses propres déploiements", () => {
    expect(source).toContain("ownerPrefix(userId)");
    expect(source).toContain("deploymentName(payload.name, userId)");
    expect(source).toContain("isOwnedDeployment(data.name, userId)");
  });

  it("conserve le plafond de 10 Mo et le nettoyage du nom", () => {
    expect(source).toContain("MAX_TOTAL_BYTES = 10_000_000");
    expect(source).toContain('replace(/[^a-z0-9-]/g, "-")');
  });
});
