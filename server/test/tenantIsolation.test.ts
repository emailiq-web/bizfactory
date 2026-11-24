// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type Row = Record<string, any>;

const STORE_A = "11111111-1111-4111-8111-111111111111";
const STORE_B = "22222222-2222-4222-8222-222222222222";
const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ADMIN = "00000000-0000-4000-8000-000000000000";
const ORDER_A = "33333333-3333-4333-8333-333333333333";
const ORDER_B = "44444444-4444-4444-8444-444444444444";
const PRODUCT_A = "55555555-5555-4555-8555-555555555555";
const PRODUCT_B = "66666666-6666-4666-8666-666666666666";
const TICKET_A = "77777777-7777-4777-8777-777777777777";
const TICKET_B = "88888888-8888-4888-8888-888888888888";

const actorA = { userId: USER_A, userRole: "user" };
const actorAdmin = { userId: ADMIN, userRole: "admin" };

/**
 * Faux client Supabase en mémoire. Il reproduit la chaîne fluide utilisée par
 * les services (select/eq/in/order/single/maybeSingle/insert/update/delete/rpc)
 * afin de vérifier le comportement réel d'isolation sans base ni .env.
 */
const { state, supabaseAdmin, userRpc, paymentIntents, reset } = vi.hoisted(() => {
  const state: {
    tables: Record<string, Row[]>;
    rpcCalls: Array<{ name: string; args: any }>;
    rpcImpl: Record<string, (args: any) => { data: any; error: any }>;
  } = { tables: {}, rpcCalls: [], rpcImpl: {} };

  const paymentIntents: Record<string, any> = {};

  function makeBuilder(table: string) {
    const b: any = {};
    let mode: "select" | "insert" | "update" | "delete" = "select";
    let payload: any = null;
    const filters: Array<(row: Row) => boolean> = [];
    let singleFlag = false;
    let maybeFlag = false;
    let countExact = false;

    const rows = () => (state.tables[table] ||= []);
    const matches = (row: Row) => filters.every((f) => f(row));

    const compute = () => {
      const all = rows();
      if (mode === "insert") {
        const row = { ...payload };
        all.push(row);
        return { data: singleFlag ? row : all, error: null, count: undefined };
      }
      if (mode === "update") {
        const found = all.filter(matches);
        found.forEach((row) => Object.assign(row, payload));
        if (singleFlag) {
          return { data: found[0] ?? null, error: found.length ? null : { message: "no rows" }, count: undefined };
        }
        return { data: found, error: null, count: undefined };
      }
      if (mode === "delete") {
        const found = all.filter(matches);
        state.tables[table] = all.filter((row) => !matches(row));
        return { data: found, error: null, count: undefined };
      }
      const found = all.filter(matches);
      if (countExact) return { data: null, error: null, count: found.length };
      if (singleFlag) {
        return {
          data: found[0] ?? null,
          error: found.length ? null : { message: "no rows" },
          count: undefined,
        };
      }
      if (maybeFlag) return { data: found[0] ?? null, error: null, count: undefined };
      return { data: found, error: null, count: undefined };
    };

    b.select = (_cols?: string, opts?: any) => {
      if (opts?.count === "exact") countExact = true;
      return b;
    };
    b.insert = (p: any) => { mode = "insert"; payload = p; return b; };
    b.update = (p: any) => { mode = "update"; payload = p; return b; };
    b.delete = () => { mode = "delete"; return b; };
    b.eq = (col: string, value: any) => { filters.push((row) => row[col] === value); return b; };
    b.in = (col: string, values: any[]) => { filters.push((row) => values.includes(row[col])); return b; };
    b.order = () => b;
    b.limit = () => b;
    b.single = () => { singleFlag = true; return b; };
    b.maybeSingle = () => { maybeFlag = true; return b; };
    b.then = (onFulfilled: any, onRejected: any) => Promise.resolve(compute()).then(onFulfilled, onRejected);
    return b;
  }

  const supabaseAdmin: any = {
    from: (table: string) => makeBuilder(table),
    rpc: (name: string, args: any) => {
      state.rpcCalls.push({ name, args });
      const impl = state.rpcImpl[name];
      return Promise.resolve(impl ? impl(args) : { data: null, error: null });
    },
    auth: {
      getUser: async (token: string) => ({
        data: { user: { id: token, email: `${token}@test.local` } },
        error: null,
      }),
    },
  };

  const userRpc: any = {
    calls: [] as Array<{ name: string; args: any }>,
    impl: {} as Record<string, (args: any) => { data: any; error: any }>,
    rpc(name: string, args: any) {
      userRpc.calls.push({ name, args });
      const impl = userRpc.impl[name];
      return Promise.resolve(impl ? impl(args) : { data: { ok: true, plan: "pack_fashion" }, error: null });
    },
  };

  function reset() {
    state.tables = {};
    state.rpcCalls = [];
    state.rpcImpl = {};
    userRpc.calls = [];
    userRpc.impl = {};
    for (const key of Object.keys(paymentIntents)) delete paymentIntents[key];
  }

  return { state, supabaseAdmin, userRpc, paymentIntents, reset };
});

// Aucune vraie config / .env n'est chargée : les valeurs ci-dessous sont factices.
vi.mock("../src/config/env.js", () => ({
  env: {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-factice",
    SUPABASE_ANON_KEY: "anon-factice",
    SHOPS_DIR: "C:/temp/bizfactory-shops",
    ROOT_DOMAIN: "shop.test",
    PUBLIC_APP_URL: "https://app.test",
  },
}));

vi.mock("../src/config/database.js", () => ({
  supabaseAdmin,
  supabaseAnon: supabaseAdmin,
  createUserClient: () => userRpc,
}));

vi.mock("../src/services/payments/stripe.service.js", () => ({
  stripeService: {
    retrievePaymentIntent: (id: string) =>
      Promise.resolve(
        paymentIntents[id] ?? {
          id,
          status: "requires_payment_method",
          amount: 0,
          currency: "eur",
          metadata: null,
        }
      ),
  },
}));

import { assertStoreOwnership } from "../src/middleware/ownership.js";
import { ordersService } from "../src/services/orders.service.js";
import { storesService } from "../src/services/stores.service.js";
import { productsService } from "../src/services/products.service.js";
import { ticketsService } from "../src/services/tickets.service.js";
import { purchasesService } from "../src/services/purchases.service.js";
import { aliexpressService } from "../src/services/aliexpress.service.js";
import { analyticsService } from "../src/services/analytics.service.js";
import { createOrderSchema, updateOrderSchema } from "../src/validators/orders.validator.js";
import { buyPackSchema } from "../src/validators/payments.validator.js";

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

beforeEach(() => {
  reset();
  state.tables = {
    profiles: [
      { id: USER_A, role: "user", license_active: false },
      { id: USER_B, role: "user", license_active: false },
      { id: ADMIN, role: "admin", license_active: false },
    ],
    stores: [
      { id: STORE_A, user_id: USER_A, name: "Boutique A", subdomain: "shop-a", deploy_status: "draft" },
      { id: STORE_B, user_id: USER_B, name: "Boutique B", subdomain: "shop-b", deploy_status: "draft" },
    ],
    orders: [
      { id: ORDER_A, store_id: STORE_A, total: 10, payment_status: "pending", status: "pending" },
      { id: ORDER_B, store_id: STORE_B, total: 20, payment_status: "paid", status: "pending" },
    ],
    order_items: [],
    products: [
      { id: PRODUCT_A, store_id: STORE_A, name: "Produit A", price: 10, status: "draft" },
      { id: PRODUCT_B, store_id: STORE_B, name: "Produit B", price: 20, status: "draft" },
    ],
    tickets: [
      { id: TICKET_A, user_id: USER_A, subject: "Ticket A", status: "open" },
      { id: TICKET_B, user_id: USER_B, subject: "Ticket B", status: "open" },
    ],
    ticket_replies: [],
    purchases: [],
    product_packs: [{ id: "pack_fashion", name: "Fashion", price: 99 }],
    license_keys: [
      { id: "lk-pack", key: "BF-PACK-AAAA", plan: "pack_fashion", is_lifetime: true, status: "available" },
      { id: "lk-sub", key: "BF-SUB-BBBB", plan: "starter", is_lifetime: false, status: "available" },
    ],
    subscriptions: [],
    favorites: [],
  };
});

// ---------------------------------------------------------------------------
// Boutiques
// ---------------------------------------------------------------------------
describe("isolation des boutiques", () => {
  it("ne liste que les boutiques du marchand", async () => {
    const stores = await storesService.list(actorA);
    expect(stores.map((s: any) => s.id)).toEqual([STORE_A]);
  });

  it("interdit à A de lire la boutique de B", async () => {
    await expectCode(storesService.get(actorA, STORE_B), "FORBIDDEN");
  });

  it("interdit à A de modifier ou supprimer la boutique de B", async () => {
    await expectCode(storesService.update(actorA, STORE_B, { name: "Piraté" }), "FORBIDDEN");
    await expectCode(storesService.delete(actorA, STORE_B), "FORBIDDEN");
    expect(state.tables.stores.find((s) => s.id === STORE_B)!.name).toBe("Boutique B");
  });

  it(" impose user_id = req.userId à la création, même si le client envoie un autre id", async () => {
    const created = await storesService.create(USER_A, { name: "Nouvelle", user_id: USER_B });
    expect(created.user_id).toBeUndefined(); // mapStore ne réexpose pas user_id
    expect(state.tables.stores.at(-1)!.user_id).toBe(USER_A);
  });
});

// ---------------------------------------------------------------------------
// Commandes
// ---------------------------------------------------------------------------
describe("isolation des commandes et statut de paiement", () => {
  it("ne liste que les commandes des boutiques du marchand", async () => {
    const orders = await ordersService.list(actorA);
    expect(orders.map((o: any) => o.id)).toEqual([ORDER_A]);
  });

  it("refuse une liste explicitement ciblée sur la boutique de B", async () => {
    await expectCode(ordersService.list(actorA, STORE_B), "FORBIDDEN");
  });

  it("interdit lecture, modification et suppression cross-comptes", async () => {
    await expectCode(ordersService.get(actorA, ORDER_B), "FORBIDDEN");
    await expectCode(ordersService.update(actorA, ORDER_B, { status: "shipped" }), "FORBIDDEN");
    await expectCode(ordersService.delete(actorA, ORDER_B), "FORBIDDEN");
    expect(state.tables.orders.find((o) => o.id === ORDER_B)!.status).toBe("pending");
    expect(state.tables.orders.some((o) => o.id === ORDER_B)).toBe(true);
  });

  it("refuse la création d'une commande dans la boutique de B", async () => {
    await expectCode(
      ordersService.create(actorA, { store_id: STORE_B, total: 5, items: [] }),
      "FORBIDDEN"
    );
  });

  it("le validateur ignore payment_status fourni par le client", () => {
    const created: any = createOrderSchema.parse({
      store_id: STORE_A,
      customer_name: "Client",
      customer_email: "client@test.fr",
      customer_address: "1 rue de test",
      items: [{ product_id: PRODUCT_A, product_name: "P", quantity: 1, unit_price: 10, total: 10 }],
      subtotal: 10,
      shipping: 0,
      total: 10,
      payment_status: "paid",
      price: 1,
    });
    expect(created).not.toHaveProperty("payment_status");
    expect(created).not.toHaveProperty("price");

    const updated: any = updateOrderSchema.parse({ status: "confirmed", payment_status: "paid" });
    expect(updated).not.toHaveProperty("payment_status");
  });

  it("force payment_status = pending à la création", async () => {
    await ordersService.create(actorA, {
      store_id: STORE_A,
      total: 10,
      payment_status: "paid",
      items: [],
    });
    expect(state.tables.orders.at(-1)!.payment_status).toBe("pending");
  });

  it("ne permet jamais de modifier payment_status via update", async () => {
    const updated: any = await ordersService.update(actorA, ORDER_A, {
      payment_status: "paid",
      status: "confirmed",
    });
    expect(updated.payment_status).toBe("pending");
    expect(state.tables.orders.find((o) => o.id === ORDER_A)!.payment_status).toBe("pending");
  });
});

// ---------------------------------------------------------------------------
// Produits
// ---------------------------------------------------------------------------
describe("isolation des produits", () => {
  it("ne liste que les produits des boutiques du marchand", async () => {
    const products = await productsService.list(actorA);
    expect(products.map((p: any) => p.id)).toEqual([PRODUCT_A]);
  });

  it("interdit lecture, publication, modification et suppression cross-comptes", async () => {
    await expectCode(productsService.get(actorA, PRODUCT_B), "FORBIDDEN");
    await expectCode(productsService.update(actorA, PRODUCT_B, { status: "published" }), "FORBIDDEN");
    await expectCode(productsService.delete(actorA, PRODUCT_B), "FORBIDDEN");
    expect(state.tables.products.find((p) => p.id === PRODUCT_B)!.status).toBe("draft");
    expect(state.tables.products.some((p) => p.id === PRODUCT_B)).toBe(true);
  });

  it("refuse la création d'un produit dans la boutique de B", async () => {
    await expectCode(
      productsService.create(actorA, { store_id: STORE_B, name: "Intrus", price: 1 }),
      "FORBIDDEN"
    );
  });
});

// ---------------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------------
describe("isolation des tickets", () => {
  it("ne liste que les tickets du marchand", async () => {
    const mine = await ticketsService.listMy(USER_A);
    expect(mine.map((t: any) => t.id)).toEqual([TICKET_A]);
  });

  it("interdit lecture, réponse et modification cross-comptes", async () => {
    await expectCode(ticketsService.get(actorA, TICKET_B), "FORBIDDEN");
    await expectCode(ticketsService.reply(actorA, TICKET_B, "je vois tout"), "FORBIDDEN");
    await expectCode(ticketsService.update(actorA, TICKET_B, { status: "closed" }), "FORBIDDEN");
    expect(state.tables.ticket_replies).toHaveLength(0);
    expect(state.tables.tickets.find((t) => t.id === TICKET_B)!.status).toBe("open");
  });

  it("la liste globale reste réservée à la route admin (requireAdmin)", () => {
    const routes = readFileSync(resolve(__dirname, "../src/routes/tickets.routes.ts"), "utf8");
    expect(routes).toContain('requireAdmin, ticketsController.list');
    expect(routes).not.toContain('router.get("/", ticketsController.list)');
  });
});

// ---------------------------------------------------------------------------
// Admin : contournement explicite uniquement
// ---------------------------------------------------------------------------
describe("contournement admin explicite", () => {
  it("n'accorde PAS de contournement implicite, même avec le rôle admin", async () => {
    await expectCode(assertStoreOwnership(actorAdmin, STORE_B), "FORBIDDEN");
  });

  it("n'autorise le bypass que lorsque l'option est explicitement activée", async () => {
    await expect(assertStoreOwnership(actorAdmin, STORE_B, { allowAdmin: true })).resolves.toBeUndefined();
  });

  it("la liste des licences est protégée par requireAdmin", () => {
    const routes = readFileSync(resolve(__dirname, "../src/routes/purchases.routes.ts"), "utf8");
    expect(routes).toContain('requireAdmin, purchasesController.listLicenseKeys');
  });
});

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------
describe("analytics cloisonnés", () => {
  it("ne comptabilise que les boutiques / commandes / produits du marchand", async () => {
    const stats = await analyticsService.getDashboardStats(USER_A);
    expect(stats).toEqual({ totalStores: 1, totalOrders: 1, totalProducts: 1 });
  });
});

// ---------------------------------------------------------------------------
// AliExpress
// ---------------------------------------------------------------------------
describe("import AliExpress", () => {
  const payload = {
    url: "https://aliexpress.com/item/1.html",
    title: "Article",
    price: 20,
    image: "",
    description: "desc",
    sku: "SKU1",
    seller: "vendeur",
    specs: {},
    scraped_at: new Date().toISOString(),
  };

  it("rejette un import sans utilisateur authentifié", async () => {
    await expectCode(aliexpressService.importProduct(undefined, payload), "UNAUTHORIZED");
  });

  it("la route applique requireAuth et ne devine plus l'utilisateur", () => {
    const routes = readFileSync(resolve(__dirname, "../src/routes/aliexpress.routes.ts"), "utf8");
    expect(routes).toContain("router.use(requireAuth)");
    const service = readFileSync(resolve(__dirname, "../src/services/aliexpress.service.ts"), "utf8");
    expect(service).not.toContain("resolveUserId");
    expect(service).not.toContain("select=id&limit=1");
  });

  it("utilise l'identité fournie comme p_user_id", async () => {
    const calls: any[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (_url: any, init: any) => {
      calls.push(JSON.parse(init.body));
      return { ok: true, json: async () => ({ id: "imported" }) } as any;
    }) as any;
    try {
      await aliexpressService.importProduct(USER_A, payload);
      expect(calls[0].p_user_id).toBe(USER_A);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

// ---------------------------------------------------------------------------
// Achat de pack / activation de licence
// ---------------------------------------------------------------------------
describe("octroi des packs lifetime", () => {
  const validIntent = {
    id: "pi_valid",
    status: "succeeded",
    amount: 9900,
    currency: "eur",
    metadata: { user_id: USER_A, flow: "pack", product_id: "pack_fashion" },
  };

  it("le schéma exige un paymentIntentId et ignore prix / nom", () => {
    expect(() => buyPackSchema.parse({ packId: "pack_fashion" })).toThrow();
    const parsed: any = buyPackSchema.parse({
      packId: "pack_fashion",
      paymentIntentId: "pi_valid",
      price: 1,
      packName: "gratuit",
    });
    expect(parsed.paymentIntentId).toBe("pi_valid");
    expect(parsed).not.toHaveProperty("price");
    expect(parsed).not.toHaveProperty("packName");
  });

  it("refuse un pack sans paiement vérifié et ne crée ni licence ni achat", async () => {
    await expectCode(purchasesService.buyPack(USER_A, "pack_fashion", "pi_missing"), "PAYMENT_ERROR");
    expect(state.rpcCalls).toHaveLength(0);
    expect(state.tables.license_keys).toHaveLength(2);
    expect(state.tables.purchases).toHaveLength(0);
  });

  it("refuse un intent valide mais lié à un autre utilisateur", async () => {
    paymentIntents.pi_wrong_user = {
      ...validIntent,
      id: "pi_wrong_user",
      metadata: { ...validIntent.metadata, user_id: USER_B },
    };
    await expectCode(purchasesService.buyPack(USER_A, "pack_fashion", "pi_wrong_user"), "PAYMENT_ERROR");
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("refuse un montant ou une devise incohérents", async () => {
    paymentIntents.pi_wrong_amount = { ...validIntent, id: "pi_wrong_amount", amount: 100 };
    paymentIntents.pi_wrong_currency = { ...validIntent, id: "pi_wrong_currency", currency: "usd" };
    await expectCode(purchasesService.buyPack(USER_A, "pack_fashion", "pi_wrong_amount"), "PAYMENT_ERROR");
    await expectCode(purchasesService.buyPack(USER_A, "pack_fashion", "pi_wrong_currency"), "PAYMENT_ERROR");
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("délivre via la RPC service_role après vérification, avec montant et uid serveur", async () => {
    paymentIntents.pi_valid = validIntent;
    state.rpcImpl.issue_payment_license = ({ p_payment_intent_id, p_plan }) => {
      const key = `BF-${p_payment_intent_id.toUpperCase()}`;
      state.tables.license_keys.push({
        id: key,
        key,
        plan: p_plan,
        is_lifetime: true,
        status: "active",
        activated_by: USER_A,
      });
      return { data: key, error: null };
    };

    const result = await purchasesService.buyPack(USER_A, "pack_fashion", "pi_valid");

    expect(state.rpcCalls).toEqual([
      expect.objectContaining({
        name: "issue_payment_license",
        args: expect.objectContaining({
          p_payment_intent_id: "pi_valid",
          p_user_id: USER_A,
          p_plan: "pack_fashion",
          p_amount_cents: 9900,
          p_is_lifetime: true,
        }),
      }),
    ]);
    expect(result.license_key).toBe("BF-PI_VALID");
    expect(state.tables.purchases).toEqual([
      expect.objectContaining({ user_id: USER_A, license_key: "BF-PI_VALID", amount: 99 }),
    ]);
  });

  it("active une clé de façon atomique via la RPC adaptée au type de clé", async () => {
    await purchasesService.activateLicenseKey(USER_A, " bf-sub-bbbb ", "jwt-user-a");
    expect(userRpc.calls[0]).toEqual({
      name: "activate_license_key",
      args: { p_key: "BF-SUB-BBBB" },
    });

    await purchasesService.activateLicenseKey(USER_A, "BF-PACK-AAAA", "jwt-user-a");
    expect(userRpc.calls[1]).toEqual({
      name: "activate_pack_key",
      args: { p_key: "BF-PACK-AAAA" },
    });
  });

  it("un favori ne peut pas être attribué à un autre compte via le corps client", async () => {
    await purchasesService.addFavorite(USER_A, "pack_fashion", {
      user_id: USER_B,
      pack_id: "pack_tech",
      title: "Fashion",
    });
    expect(state.tables.favorites).toEqual([
      expect.objectContaining({ user_id: USER_A, pack_id: "pack_fashion", title: "Fashion" }),
    ]);
  });
});
