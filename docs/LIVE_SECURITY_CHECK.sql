-- BizFactory — contrôle live des migrations 09 → 22. Aucune écriture.
-- Coller en entier dans le SQL Editor puis Run. Toutes les lignes doivent être PASS.
-- Version courte volontairement : réduit le risque de copier-coller tronqué.
with c(check_name, ok) as (
  select 'TABLE quotas_usage (09)', to_regclass('public.quotas_usage') is not null
  union all select 'TABLE sandbox_instances (10)', to_regclass('public.sandbox_instances') is not null
  union all select 'TABLE webhook_events (13)', to_regclass('public.webhook_events') is not null
  union all select 'TABLE storefront_rate_limit (14)', to_regclass('public.storefront_rate_limit') is not null
  union all select 'TABLE conversion_offers (15)', to_regclass('public.conversion_offers') is not null
  union all select 'COLUMN orders.conversion_session_id (15)', to_regclass('public.orders') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'conversion_session_id')
  union all select 'TABLE waitlist_entries (18)', to_regclass('public.waitlist_entries') is not null
  union all select 'TABLE early_access_purchases (18)', to_regclass('public.early_access_purchases') is not null
  union all select 'COLUMN license_keys.payment_intent_id (18)', to_regclass('public.license_keys') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'license_keys' and column_name = 'payment_intent_id')
  union all select 'TABLE admin_2fa_state (20)', to_regclass('public.admin_2fa_state') is not null
  union all select 'RPC activate_license_key security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'activate_license_key' and p.prosecdef)
  union all select 'RPC consume_quota_credit security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'consume_quota_credit' and p.prosecdef)
  union all select 'RPC consume_public_rate_limit security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'consume_public_rate_limit' and p.prosecdef)
  union all select 'RPC get_public_storefront security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_public_storefront' and p.prosecdef)
  union all select 'RPC is_admin security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'is_admin' and p.prosecdef)
  union all select 'RPC admin_set_user_role security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_set_user_role' and p.prosecdef)
  union all select 'RPC admin_generate_license_key security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_generate_license_key' and p.prosecdef)
  union all select 'RPC admin_revoke_license_key security definer', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_revoke_license_key' and p.prosecdef)
  union all select 'RPC consume_admin_proof présent', to_regprocedure('public.consume_admin_proof()') is not null
  union all select 'anon ne peut pas appeler is_admin()', case when to_regprocedure('public.is_admin()') is null then true else not has_function_privilege('anon', 'public.is_admin()', 'EXECUTE') end
  union all select 'anon ne lit pas license_keys', not has_table_privilege('anon', 'public.license_keys', 'SELECT')
  union all select 'authenticated ne modifie pas license_keys', not (has_table_privilege('authenticated', 'public.license_keys', 'INSERT') or has_table_privilege('authenticated', 'public.license_keys', 'UPDATE') or has_table_privilege('authenticated', 'public.license_keys', 'DELETE'))
  union all select 'referrals : lecture seule', to_regclass('public.referrals') is not null and has_table_privilege('authenticated', 'public.referrals', 'SELECT') and not (has_table_privilege('authenticated', 'public.referrals', 'INSERT') or has_table_privilege('authenticated', 'public.referrals', 'UPDATE') or has_table_privilege('authenticated', 'public.referrals', 'DELETE'))
  union all select '2FA : UPDATE conditionnel unique', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'consume_admin_proof' and p.prosrc like '%update public.admin_2fa_state%' and p.prosrc like '%if not found%' and p.prosrc not like '%has_recent_admin_proof%')
  union all select 'aucune policy anon appelant is_admin()', not exists (select 1 from pg_policies where schemaname = 'public' and 'anon' = any(roles) and (qual ilike '%is_admin%' or with_check ilike '%is_admin%'))
)
select
  check_name,
  ok,
  case when count(*) filter (where not ok) over () = 0 then 'PASS' else 'FAIL' end as verdict
from c
order by ok, check_name;
