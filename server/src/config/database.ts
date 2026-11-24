import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

export const supabaseAnon = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/**
 * Client authentifié en tant qu'utilisateur final (jeton JWT vérifié par
 * requireAuth). Les RPC d'activation (activate_license_key / activate_pack_key)
 * lisent `auth.uid()` : appelées avec la clé service_role, `auth.uid()` vaut
 * null et la RPC échoue avec `auth_required`. Elles doivent donc être appelées
 * avec l'identité de l'utilisateur, jamais en service_role.
 */
export function createUserClient(accessToken: string) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
