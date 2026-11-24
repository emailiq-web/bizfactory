-- Quotas serveur : une seule source de vérité, non contournable depuis le front.
-- Chaque Edge Function facturée appelle consume_quota_credit AVANT tout service tiers.

create table if not exists public.quotas_usage (
  user_id       uuid        not null references auth.users(id) on delete cascade,
  bucket        text        not null default 'ai',
  minute_bucket timestamptz not null,
  minute_count  integer     not null default 0,
  month_bucket  timestamptz not null,
  month_count   integer     not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (user_id, bucket)
);

alter table public.quotas_usage enable row level security;

-- Aucun accès direct : seules les Edge Functions (service_role) écrivent ici.
revoke all on public.quotas_usage from anon, authenticated;

create or replace function public.consume_quota_credit(
  p_user_id       uuid,
  p_bucket        text    default 'ai',
  p_monthly_limit integer default null,
  p_rate_limit    integer default 20
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_minute        timestamptz := date_trunc('minute', now());
  v_month         timestamptz := date_trunc('month', now());
  v_minute_bucket timestamptz;
  v_minute_count  integer;
  v_month_bucket  timestamptz;
  v_month_count   integer;
begin
  if p_bucket is null or length(p_bucket) > 32 then
    return jsonb_build_object('allowed', false, 'reason', 'invalid_bucket');
  end if;

  insert into public.quotas_usage (user_id, bucket, minute_bucket, minute_count, month_bucket, month_count)
  values (p_user_id, p_bucket, v_minute, 0, v_month, 0)
  on conflict (user_id, bucket) do nothing;

  -- Verrouille la ligne : les appels concurrents sont sérialisés.
  select minute_bucket, minute_count, month_bucket, month_count
    into v_minute_bucket, v_minute_count, v_month_bucket, v_month_count
    from public.quotas_usage
   where user_id = p_user_id and bucket = p_bucket
   for update;

  if v_minute_bucket <> v_minute then
    v_minute_count := 0;
  end if;
  if v_month_bucket <> v_month then
    v_month_count := 0;
  end if;

  if v_minute_count >= p_rate_limit then
    return jsonb_build_object('allowed', false, 'reason', 'rate_limit');
  end if;
  if p_monthly_limit is not null and v_month_count >= p_monthly_limit then
    return jsonb_build_object('allowed', false, 'reason', 'monthly_quota');
  end if;

  update public.quotas_usage
     set minute_bucket = v_minute, minute_count = v_minute_count + 1,
         month_bucket  = v_month,  month_count  = v_month_count + 1,
         updated_at    = now()
   where user_id = p_user_id and bucket = p_bucket;

  return jsonb_build_object('allowed', true, 'remaining_minute', p_rate_limit - v_minute_count - 1);
end;
$$;

revoke all on function public.consume_quota_credit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_quota_credit(uuid, text, integer, integer) to service_role;
