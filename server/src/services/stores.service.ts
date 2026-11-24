import { supabaseAdmin } from "../config/database.js";
import type { ActorContext } from "../middleware/ownership.js";
import { assertStoreOwnership } from "../middleware/ownership.js";
import { NotFoundError, UnauthorizedError } from "../utils/errors.js";
import { mapStore } from "../utils/helpers.js";
import { deployService } from "./deploy.service.js";

export const storesService = {
  async list(actor: ActorContext) {
    if (!actor.userId) throw new UnauthorizedError("Authentification requise");
    const { data } = await supabaseAdmin
      .from("stores")
      .select("*")
      .eq("user_id", actor.userId)
      .order("created_at", { ascending: false });
    return ((data as any[]) || []).map(mapStore);
  },

  async get(actor: ActorContext, id: string) {
    await assertStoreOwnership(actor, id);
    const { data, error } = await supabaseAdmin.from("stores").select("*").eq("id", id).single();
    if (error || !data) throw new NotFoundError("Store", id);
    return mapStore(data as any);
  },

  async getBySubdomain(actor: ActorContext, subdomain: string) {
    if (!actor.userId) throw new UnauthorizedError("Authentification requise");
    const { data } = await supabaseAdmin
      .from("stores")
      .select("*")
      .eq("subdomain", subdomain)
      .eq("user_id", actor.userId)
      .single();
    return data ? mapStore(data as any) : null;
  },

  async create(userId: string, storeData: any) {
    const { data, error } = await supabaseAdmin.from("stores").insert({
      // Le corps client est étalé AVANT user_id : il ne peut pas s'approprier
      // ou transférer la boutique en forgéant ce champ.
      ...storeData,
      user_id: userId,
      status: "draft",
      ai_generated: true,
    }).select().single();
    if (error) throw error;
    return mapStore(data as any);
  },

  async update(actor: ActorContext, id: string, updateData: any) {
    await assertStoreOwnership(actor, id);
    const safeUpdate = { ...(updateData || {}) };
    delete safeUpdate.user_id;
    const { data, error } = await supabaseAdmin
      .from("stores")
      .update(safeUpdate)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new NotFoundError("Store", id);
    const store = mapStore(data as any);
    if (store.deploy_status === "deployed") {
      deployService.deploy(actor, id).catch((err) => console.error("Auto-redeploy failed after store update:", err));
    }
    return store;
  },

  async delete(actor: ActorContext, id: string) {
    await assertStoreOwnership(actor, id);
    const { error } = await supabaseAdmin.from("stores").delete().eq("id", id);
    if (error) throw new NotFoundError("Store", id);
  },
};
