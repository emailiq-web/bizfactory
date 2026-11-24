import { createUserClient, supabaseAdmin } from "../config/database.js";
import { PACK_PRICE_EUR } from "./payments/catalog.js";
import { stripeService } from "./payments/stripe.service.js";
import {
  ConflictError,
  NotFoundError,
  PaymentError,
  UnauthorizedError,
} from "../utils/errors.js";
import { logger } from "../utils/logger.js";

function rpcMessage(error: unknown): string {
  const message = (error as { message?: string })?.message;
  return typeof message === "string" ? message : String(error ?? "Erreur RPC");
}

export const purchasesService = {
  async list(userId?: string) {
    if (!userId) throw new UnauthorizedError("Authentification requise");
    const { data } = await supabaseAdmin
      .from("purchases")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return data || [];
  },

  async getMyPacks(userId: string) {
    const { data } = await supabaseAdmin
      .from("purchases")
      .select("*, product_packs(*)")
      .eq("user_id", userId)
      .eq("type", "pack")
      .order("created_at", { ascending: false });
    return data || [];
  },

  /**
   * Délivre un pack lifetime UNIQUEMENT après vérification serveur d'un
   * PaymentIntent Stripe `succeeded` lié à cet utilisateur, ce produit et ce
   * montant. L'émission de la licence est atomique via la RPC service_role
   * `issue_payment_license` (uid explicite, montant revalidé en SQL, idempotente
   * par payment_intent_id) : plus aucune clé « active » forgée côté client.
   */
  async buyPack(userId: string, packId: string, paymentIntentId: string) {
    if (!userId) throw new UnauthorizedError("Authentification requise");

    const priceEur = PACK_PRICE_EUR[packId];
    if (priceEur === undefined) throw new NotFoundError("Pack", packId);

    const intent = await stripeService.retrievePaymentIntent(paymentIntentId);
    const expectedCents = Math.round(priceEur * 100);
    const paid =
      intent.status === "succeeded" &&
      intent.currency === "eur" &&
      intent.amount === expectedCents &&
      intent.metadata?.user_id === userId &&
      intent.metadata?.flow === "pack" &&
      intent.metadata?.product_id === packId;
    if (!paid) {
      throw new PaymentError("Paiement non vérifié pour ce pack");
    }

    const { data: key, error } = await supabaseAdmin.rpc("issue_payment_license", {
      p_payment_intent_id: paymentIntentId,
      p_user_id: userId,
      p_plan: packId,
      p_plan_label: packId,
      p_amount_cents: expectedCents,
      p_is_lifetime: true,
    });
    if (error || !key) {
      throw new PaymentError(`Émission de licence impossible : ${rpcMessage(error)}`);
    }
    const licenseKey = String(key);

    // Ligne d'affichage « Mes packs » : idempotente car license_key est unique.
    const { data: existing } = await supabaseAdmin
      .from("purchases")
      .select("id")
      .eq("license_key", licenseKey)
      .maybeSingle();
    if (!existing) {
      const { error: purchaseError } = await supabaseAdmin.from("purchases").insert({
        user_id: userId,
        type: "pack",
        item_name: packId,
        item_id: packId,
        amount: priceEur,
        status: "completed",
        license_key: licenseKey,
      });
      if (purchaseError) throw purchaseError;
    }

    logger.info(`Pack ${packId} délivré à ${userId} (paiement ${paymentIntentId})`);
    return { license_key: licenseKey, packId, amount: priceEur };
  },

  /**
   * Active une clé préexistante (générée par l'admin) de façon ATOMIQUE via la
   * RPC dédiée, au lieu de la succession d'UPDATE côté serveur. Les RPC
   * `activate_pack_key` / `activate_license_key` lisent `auth.uid()` : elles
   * sont appelées avec le client authentifié de l'utilisateur (jeton vérifié),
   * pas en service_role — sinon `auth.uid()` est null et la RPC échoue.
   */
  async activateLicenseKey(userId: string, key: string, accessToken: string) {
    if (!userId || !accessToken) throw new UnauthorizedError("Authentification requise");
    const normalized = key.trim().toUpperCase();

    const { data: license } = await supabaseAdmin
      .from("license_keys")
      .select("plan, is_lifetime")
      .eq("key", normalized)
      .maybeSingle();
    if (!license) throw new NotFoundError("License key");

    const row = license as { plan?: string; is_lifetime?: boolean };
    const isPack = Boolean(row.is_lifetime) || String(row.plan || "").startsWith("pack_");
    const rpcName = isPack ? "activate_pack_key" : "activate_license_key";
    const userClient = createUserClient(accessToken);
    const { data, error } = await userClient.rpc(rpcName, { p_key: normalized });
    if (error) {
      const message = rpcMessage(error);
      if (/used|already|active/i.test(message)) throw new ConflictError("Cette licence est déjà activée");
      if (/invalid|introuvable/i.test(message)) throw new NotFoundError("License key");
      throw new ConflictError(message);
    }

    // `activate_pack_key` ne touche pas à la licence principale du profil.
    if (isPack) {
      const { error: profileError } = await supabaseAdmin
        .from("profiles")
        .update({ license_active: true, license_key: normalized })
        .eq("id", userId);
      if (profileError) throw profileError;
    }

    logger.info(`Licence ${normalized} activée pour ${userId} via ${rpcName}`);
    return {
      success: true,
      plan: (data as { plan?: string } | null)?.plan ?? row.plan,
      via: rpcName,
    };
  },

  async listLicenseKeys() {
    const { data } = await supabaseAdmin.from("license_keys").select("*").order("created_at", { ascending: false });
    return data || [];
  },

  async getFavorites(userId: string) {
    const { data } = await supabaseAdmin.from("favorites").select("*").eq("user_id", userId);
    return data || [];
  },

  async addFavorite(userId: string, packId: string, packData: any) {
    // Le corps client est étalé AVANT l'identité : il ne peut pas forger
    // `user_id` / `pack_id` pour attribuer un favori à un autre compte.
    const safeData = { ...(packData || {}) };
    delete safeData.user_id;
    delete safeData.pack_id;
    const { data, error } = await supabaseAdmin.from("favorites").insert({
      ...safeData,
      user_id: userId,
      pack_id: packId,
    }).select().single();
    if (error) throw error;
    return data;
  },

  async removeFavorite(userId: string, packId: string) {
    const { error } = await supabaseAdmin.from("favorites").delete().eq("user_id", userId).eq("pack_id", packId);
    if (error) throw error;
  },
};
