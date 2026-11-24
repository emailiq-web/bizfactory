import { supabaseAdmin } from "../config/database.js";
import { UnauthorizedError, ConflictError } from "../utils/errors.js";
import { generateReferralCode } from "../utils/helpers.js";
import { logger } from "../utils/logger.js";

export const authService = {
  async login(email: string, password: string, captchaToken?: string) {
    const { data, error } = await supabaseAdmin.auth.signInWithPassword({
      email, password, options: { captchaToken },
    });
    if (error) throw new UnauthorizedError("Email ou mot de passe incorrect");
    const profile = await this.getProfile(data.user.id);
    return { user: profile, session: data.session };
  },

  async register(email: string, name: string, password: string, captchaToken?: string) {
    const { data, error } = await supabaseAdmin.auth.signUp({
      email, password,
      options: { data: { name }, captchaToken },
    });
    if (error) {
      if (error.message.includes("already")) throw new ConflictError("Cet email est déjà utilisé");
      throw error;
    }
    const userId = data.user!.id;
    const refCode = generateReferralCode(name);
    const { error: profileError } = await supabaseAdmin.from("profiles").insert({
      id: userId, email, name, role: "user", license_active: false, referral_code: refCode,
    });
    if (profileError) logger.error("Profile insert error:", profileError);
    const { error: subError } = await supabaseAdmin.from("subscriptions").insert({
      user_id: userId, plan: "free", status: "inactive",
      current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(),
      current_period_start: new Date().toISOString(),
      ai_credits_limit: 50, stores_limit: 1,
    });
    if (subError) logger.error("Subscription insert error:", subError);
    const profile = await this.getProfile(userId);
    return { user: profile, session: data.session };
  },

  async getProfile(userId: string) {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("*, subscriptions(*)")
      .eq("id", userId)
      .single();
    if (error || !data) throw new UnauthorizedError("Profil introuvable");
    const p = data as any;
    const sub = p.subscriptions?.[0];
    return {
      id: p.id, email: p.email, name: p.name, role: p.role,
      license_active: p.license_active, license_key: p.license_key,
      referral_code: p.referral_code, referred_by: p.referred_by,
      referral_credits: p.referral_credits || 0,
      created_at: p.created_at,
      subscription: sub ? {
        plan: sub.plan, status: sub.status, stripe_subscription_id: sub.stripe_subscription_id,
        stripe_customer_id: sub.stripe_customer_id,
        current_period_start: sub.current_period_start, current_period_end: sub.current_period_end,
        ai_credits_used: sub.ai_credits_used ?? 0, ai_credits_limit: sub.ai_credits_limit ?? 50,
        stores_count: sub.stores_count ?? 0, stores_limit: sub.stores_limit ?? 1,
      } : null,
    };
  },

  async getSession(token: string) {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) return null;
    return this.getProfile(data.user.id);
  },
};
