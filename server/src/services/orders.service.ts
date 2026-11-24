import { supabaseAdmin } from "../config/database.js";
import type { ActorContext } from "../middleware/ownership.js";
import {
  assertOrderOwnership,
  assertStoreOwnership,
  ownedStoreIds,
} from "../middleware/ownership.js";
import { NotFoundError, UnauthorizedError } from "../utils/errors.js";
import { mapOrder } from "../utils/helpers.js";

export const ordersService = {
  async list(actor: ActorContext, storeId?: string) {
    if (!actor.userId) throw new UnauthorizedError("Authentification requise");
    if (storeId) await assertStoreOwnership(actor, storeId);
    const storeIds = storeId ? [storeId] : await ownedStoreIds(actor.userId);
    const { data } = await supabaseAdmin
      .from("orders")
      .select("*, order_items(*)")
      .in("store_id", storeIds)
      .order("created_at", { ascending: false });
    return ((data as any[]) || []).map(mapOrder);
  },

  async get(actor: ActorContext, id: string) {
    await assertOrderOwnership(actor, id);
    const { data, error } = await supabaseAdmin.from("orders").select("*, order_items(*)").eq("id", id).single();
    if (error || !data) throw new NotFoundError("Order", id);
    return mapOrder(data as any);
  },

  async create(actor: ActorContext, orderData: any) {
    await assertStoreOwnership(actor, orderData.store_id);
    const { items, ...order } = orderData;
    const { data, error } = await supabaseAdmin.from("orders").insert({
      ...order,
      store_id: orderData.store_id,
      // Le statut de paiement est une vérité serveur : aucun champ client.
      payment_status: "pending",
    }).select().single();
    if (error) throw error;
    if (items?.length) {
      await supabaseAdmin.from("order_items").insert(
        items.map((i: any) => ({ ...i, order_id: data.id }))
      );
    }
    const { data: full } = await supabaseAdmin.from("orders").select("*, order_items(*)").eq("id", data.id).single();
    return mapOrder(full as any);
  },

  async update(actor: ActorContext, id: string, updateData: any) {
    await assertOrderOwnership(actor, id);
    // Défense en profondeur : même si un autre validateur laisse passer le champ,
    // le statut de paiement n'est jamais écrit depuis une requête client.
    const safeUpdate = { ...(updateData || {}) };
    delete safeUpdate.payment_status;
    const { data, error } = await supabaseAdmin
      .from("orders")
      .update(safeUpdate)
      .eq("id", id)
      .select("*, order_items(*)")
      .single();
    if (error) throw new NotFoundError("Order", id);
    return mapOrder(data as any);
  },

  async delete(actor: ActorContext, id: string) {
    await assertOrderOwnership(actor, id);
    await supabaseAdmin.from("order_items").delete().eq("order_id", id);
    const { error } = await supabaseAdmin.from("orders").delete().eq("id", id);
    if (error) throw new NotFoundError("Order", id);
  },
};
