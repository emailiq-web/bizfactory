import { supabaseAdmin } from "../config/database.js";
import type { ActorContext } from "../middleware/ownership.js";
import {
  assertProductOwnership,
  assertStoreOwnership,
  ownedStoreIds,
} from "../middleware/ownership.js";
import { NotFoundError, UnauthorizedError } from "../utils/errors.js";
import { mapProduct } from "../utils/helpers.js";
import { deployService } from "./deploy.service.js";

async function triggerRedeployOnStore(actor: ActorContext, storeId: string) {
  try {
    const { data } = await supabaseAdmin.from("stores").select("deploy_status").eq("id", storeId).single();
    if (data && (data as any).deploy_status === "deployed") {
      deployService.deploy(actor, storeId).catch((err) => console.error("Auto-redeploy failed after product change:", err));
    }
  } catch (err) {
    console.error("Failed to check store deploy status:", err);
  }
}

export const productsService = {
  async list(actor: ActorContext, storeId?: string) {
    if (!actor.userId) throw new UnauthorizedError("Authentification requise");
    if (storeId) await assertStoreOwnership(actor, storeId);
    const storeIds = storeId ? [storeId] : await ownedStoreIds(actor.userId);
    const { data } = await supabaseAdmin
      .from("products")
      .select("*")
      .in("store_id", storeIds)
      .order("created_at", { ascending: false });
    return ((data as any[]) || []).map(mapProduct);
  },

  async get(actor: ActorContext, id: string) {
    await assertProductOwnership(actor, id);
    const { data, error } = await supabaseAdmin.from("products").select("*").eq("id", id).single();
    if (error || !data) throw new NotFoundError("Product", id);
    return mapProduct(data as any);
  },

  async create(actor: ActorContext, productData: any) {
    await assertStoreOwnership(actor, productData.store_id);
    const { data, error } = await supabaseAdmin.from("products").insert({
      ...productData,
      store_id: productData.store_id,
    }).select().single();
    if (error) throw error;
    const product = mapProduct(data as any);
    if (product.store_id) triggerRedeployOnStore(actor, product.store_id as string);
    return product;
  },

  async update(actor: ActorContext, id: string, updateData: any) {
    await assertProductOwnership(actor, id);
    const { data: existing } = await supabaseAdmin.from("products").select("store_id").eq("id", id).single();
    // Un produit ne peut pas être déplacé vers la boutique d'un autre compte.
    if (updateData?.store_id && updateData.store_id !== (existing as any)?.store_id) {
      await assertStoreOwnership(actor, updateData.store_id);
    }
    const { data, error } = await supabaseAdmin.from("products").update(updateData).eq("id", id).select().single();
    if (error) throw new NotFoundError("Product", id);
    const product = mapProduct(data as any);
    const storeId = (product.store_id as string) || (existing as any)?.store_id as string;
    if (storeId) triggerRedeployOnStore(actor, storeId);
    return product;
  },

  async delete(actor: ActorContext, id: string) {
    const { data: existing } = await supabaseAdmin.from("products").select("store_id").eq("id", id).single();
    await assertProductOwnership(actor, id);
    const { error } = await supabaseAdmin.from("products").delete().eq("id", id);
    if (error) throw new NotFoundError("Product", id);
    if (existing) triggerRedeployOnStore(actor, (existing as any).store_id as string);
  },
};
