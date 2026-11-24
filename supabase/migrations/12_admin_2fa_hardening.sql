-- =============================================================
-- 12_admin_2fa_hardening.sql
-- Support serveur de la 2FA admin : plus de secret en mémoire ni de
-- code de vérification en clair, et plus d'activation possible depuis
-- le navigateur. Idempotent.
-- =============================================================

alter table public.profiles
  add column if not exists totp_pending_secret text,
  add column if not exists totp_failed_attempts integer not null default 0,
  add column if not exists totp_locked_until timestamptz,
  add column if not exists verify_code_hash text,
  add column if not exists verify_attempts integer not null default 0,
  add column if not exists email_verified_at timestamptz;

-- Ces colonnes ne peuvent être écrites que par la Edge Function
-- (service_role). Les autres colonnes du profil restent modifiables
-- par l'utilisateur selon les policies RLS existantes.
revoke update (totp_secret, totp_enabled, totp_pending_secret, totp_failed_attempts, totp_locked_until) on public.profiles from authenticated;
revoke update (verify_code, verify_code_hash, verify_code_expires, verify_attempts, last_verify_sent_at, email_verified_at) on public.profiles from authenticated;

-- Les codes en clair historiques ne doivent plus être utilisés.
update public.profiles
   set verify_code = null
 where verify_code is not null;
