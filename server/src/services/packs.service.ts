import { supabaseAdmin } from "../config/database.js";
import { NotFoundError } from "../utils/errors.js";
import { mapPack } from "../utils/helpers.js";

export const packsService = {
  async list() {
    const { data } = await supabaseAdmin.from("product_packs").select("*").order("created_at", { ascending: false });
    return ((data as any[]) || []).map(mapPack);
  },

  async get(id: string) {
    const { data, error } = await supabaseAdmin.from("product_packs").select("*").eq("id", id).single();
    if (error || !data) throw new NotFoundError("Pack", id);
    return mapPack(data as any);
  },

  async create(packData: any) {
    const { suppliers, resources, ...pack } = packData;
    const insertData: any = { ...pack };
    if (suppliers) insertData.suppliers = suppliers;
    if (resources) insertData.resources = resources;
    const { data, error } = await supabaseAdmin.from("product_packs").insert(insertData).select().single();
    if (error) throw error;
    return mapPack(data as any);
  },

  async update(id: string, updateData: any) {
    const { data, error } = await supabaseAdmin.from("product_packs").update(updateData).eq("id", id).select().single();
    if (error) throw new NotFoundError("Pack", id);
    return mapPack(data as any);
  },

  async delete(id: string) {
    const { error } = await supabaseAdmin.from("product_packs").delete().eq("id", id);
    if (error) throw new NotFoundError("Pack", id);
  },
};
