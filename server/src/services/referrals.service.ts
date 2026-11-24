import { supabaseAdmin } from "../config/database.js";

export const referralsService = {
  async list(userId: string) {
    const { data } = await supabaseAdmin
      .from("referrals")
      .select("*")
      .eq("referrer_id", userId)
      .order("created_at", { ascending: false });
    return data || [];
  },

  async create(referrerId: string, referredEmail: string, referredName?: string) {
    const { data, error } = await supabaseAdmin.from("referrals").insert({
      referrer_id: referrerId, referred_email: referredEmail,
      referred_name: referredName || null, status: "pending",
      reward_amount: 10, reward_credited: false,
    }).select().single();
    if (error) throw error;
    return data;
  },
};
