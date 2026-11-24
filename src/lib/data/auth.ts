import { supabase } from "../supabase";
import { generateId } from "../utils";
import { sb, fetchUser, persistUser, generateReferralCode } from "./helpers";
import { mockUsers, mockReferrals, saveMockUsers, saveMockReferrals } from "./mock-data";
import { addLog } from "./admin";
import type { User } from "../types";
import { api } from "../api/client";

export function getCurrentUser(): User | null {
  // loadPersistedUser() est asynchrone : le retourner tel quel exposait une
  // Promise comme si c'était un User. Le cache de persistUser() est la source
  // synchrone de vérité pour cette API publique.
  const loaded = (globalThis as any).__currentUser as User | null | undefined;
  if (!loaded) return null;
  if (!loaded.license_key) {
    loaded.license_active = false;
    if (loaded.subscription) loaded.subscription.status = "inactive";
  }
  return loaded;
}

export const auth = {
  async login(email: string, password: string, captchaToken?: string): Promise<User> {
    if (sb()) {
      const data: any = await api.post("/auth/login", { email, password, captchaToken });
      const user = data.user;
      user.access_token = data.session?.access_token;
      persistUser(user);
      try { addLog("user.login", `Connexion : ${user.email} (${user.role})`); } catch {
        // La journalisation d'audit ne doit jamais bloquer la connexion.
      }
      return user;
    }
    const user = mockUsers.find((u) => u.email === email && u.password === password);
    if (!user) return Promise.reject("Email ou mot de passe incorrect (mock)");
    if (!user.license_key) {
      user.license_active = false;
      if (user.subscription) user.subscription.status = "inactive";
    }
    persistUser(user);
    try { addLog("user.login", `Connexion : ${user.email} (${user.role})`); } catch {
      // La journalisation d'audit ne doit jamais bloquer la connexion.
    }
    return user;
  },

  async register(email: string, name: string, password: string, captchaToken?: string): Promise<User> {
    if (sb()) {
      const data: any = await api.post("/auth/register", { email, name, password, captchaToken });
      const user = data.user;
      user.access_token = data.session?.access_token;
      persistUser(user);
      try { addLog("user.register", `Nouvel inscrit : ${email}`); } catch {
        // La journalisation d'audit ne doit jamais bloquer l'inscription.
      }
      return user;
    }
    const referral_code = generateReferralCode(name);
    const user: User = {
      id: `user_${generateId()}`, email, name, password,
      license_active: false, role: "user", referral_code,
      subscription: { plan: "free", status: "inactive", current_period_start: new Date().toISOString(), current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(), ai_credits_used: 0, ai_credits_limit: 3, stores_count: 0, stores_limit: 0 },
    };
    mockUsers.push(user);
    const ref = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("ref") : null;
    if (ref) {
      const referrer = mockUsers.find((u) => u.referral_code === ref);
      if (referrer) {
        user.referred_by = referrer.id;
        mockReferrals.push({ id: `ref_${generateId()}`, referrer_id: referrer.id, referred_email: email, referred_name: name, status: "pending", reward_credited: false, created_at: new Date().toISOString(), reward_amount: 10 });
        saveMockReferrals();
      }
    }
    saveMockUsers();
    persistUser(user);
    try { addLog("user.register", `Nouvel inscrit : ${email}`); } catch {
      // La journalisation d'audit ne doit jamais bloquer l'inscription.
    }
    return user;
  },

  getCurrentUser() {
    return getCurrentUser();
  },

  async getSession(): Promise<User | null> {
    if (sb()) {
      try {
        const user: any = await api.get("/auth/session");
        if (!user) { persistUser(null); return null; }
        persistUser(user);
        return user;
      } catch {
        persistUser(null);
        return null;
      }
    }
    return getCurrentUser();
  },

  async loginWithGoogle(): Promise<User> {
    if (sb()) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error.message;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw "OAuth redirect initiated, please wait";
      const user = await fetchUser(session.user.id);
      if (!user) throw "User not found after OAuth";
      persistUser(user);
      return user;
    }
    const existing = mockUsers.find((u) => u.email === "google_user@example.com");
    if (existing) { persistUser(existing); return existing; }
    const user: User = { id: `user_${generateId()}`, email: "google_user@example.com", name: "Utilisateur Google", license_active: false, role: "user", subscription: { plan: "free", status: "inactive", current_period_start: new Date().toISOString(), current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(), ai_credits_used: 0, ai_credits_limit: 3, stores_count: 0, stores_limit: 0 } };
    mockUsers.push(user); saveMockUsers(); persistUser(user); return user;
  },

  async loginWithApple(): Promise<User> {
    if (sb()) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "apple",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error.message;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw "OAuth redirect initiated, please wait";
      const user = await fetchUser(session.user.id);
      if (!user) throw "User not found after OAuth";
      persistUser(user);
      return user;
    }
    const existing = mockUsers.find((u) => u.email === "apple_user@example.com");
    if (existing) { persistUser(existing); return existing; }
    const user: User = { id: `user_${generateId()}`, email: "apple_user@example.com", name: "Utilisateur Apple", license_active: false, role: "user", subscription: { plan: "free", status: "inactive", current_period_start: new Date().toISOString(), current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(), ai_credits_used: 0, ai_credits_limit: 3, stores_count: 0, stores_limit: 0 } };
    mockUsers.push(user); saveMockUsers(); persistUser(user); return user;
  },

  async logout(): Promise<void> {
    const user = getCurrentUser();
    if (user) try { addLog("user.logout", `Déconnexion : ${user.email} (${user.role})`); } catch {
      // La journalisation d'audit ne doit jamais bloquer la déconnexion.
    }
    persistUser(null);
  },
};
