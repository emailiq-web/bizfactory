import { supabaseAdmin } from "../config/database.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export const couponsService = {
  async list() {
    const { data } = await supabaseAdmin.from("coupons").select("*").order("created_at", { ascending: false });
    return data || [];
  },

  async getByCode(code: string) {
    const { data, error } = await supabaseAdmin.from("coupons").select("*").eq("code", code.toUpperCase()).single();
    if (error || !data) throw new NotFoundError("Coupon", code);
    const c = data as any;
    if (!c.active) throw new ValidationError("Ce coupon est désactivé");
    if (c.expires_at && new Date(c.expires_at) < new Date()) throw new ValidationError("Ce coupon a expiré");
    if (c.max_uses > 0 && c.used_count >= c.max_uses) throw new ValidationError("Ce coupon a atteint sa limite d'utilisations");
    return c;
  },

  async create(couponData: any) {
    const { data, error } = await supabaseAdmin.from("coupons").insert({
      ...couponData, code: couponData.code.toUpperCase(), used_count: 0,
    }).select().single();
    if (error) throw error;
    return data;
  },

  async update(id: string, updateData: any) {
    const { data, error } = await supabaseAdmin.from("coupons").update(updateData).eq("id", id).select().single();
    if (error) throw new NotFoundError("Coupon", id);
    return data;
  },

  async delete(id: string) {
    const { error } = await supabaseAdmin.from("coupons").delete().eq("id", id);
    if (error) throw new NotFoundError("Coupon", id);
  },

  async useCoupon(code: string) {
    const coupon = await this.getByCode(code);
    await supabaseAdmin.from("coupons").update({
      used_count: (coupon as any).used_count + 1,
    }).eq("id", (coupon as any).id);
    return coupon;
  },
};
