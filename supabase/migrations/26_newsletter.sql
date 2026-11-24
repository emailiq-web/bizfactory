-- Marketing requires a separate, verified opt-in. Existing waitlist entries
-- are deliberately not imported into this table.
create table if not exists public.newsletter_subscribers (
  email text primary key,
  status text not null check (status in ('pending', 'confirmed', 'unsubscribed')),
  confirmation_hash text,
  confirmation_expires_at timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid(),
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);

create table if not exists public.newsletter_campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (char_length(subject) between 1 and 150),
  body text not null check (char_length(body) between 1 and 10000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_deliveries (
  campaign_id uuid not null references public.newsletter_campaigns(id),
  email text not null,
  status text not null check (status in ('queued', 'sending', 'sent', 'failed', 'skipped')),
  attempted_at timestamptz not null default now(),
  primary key (campaign_id, email)
);

alter table public.newsletter_subscribers enable row level security;
alter table public.newsletter_campaigns enable row level security;
alter table public.newsletter_deliveries enable row level security;

revoke all on public.newsletter_subscribers from public, anon, authenticated;
revoke all on public.newsletter_campaigns from public, anon, authenticated;
revoke all on public.newsletter_deliveries from public, anon, authenticated;
-- Access is service_role only, inside authenticated/admin-checked Edge Functions.
grant select, insert, update, delete on public.newsletter_subscribers to service_role;
grant select, insert, update, delete on public.newsletter_campaigns to service_role;
grant select, insert, update, delete on public.newsletter_deliveries to service_role;

-- Atomic claim prevents two admin requests from sending the same campaign
-- to the same subscriber at the same time. Resend also gets a stable key.
create or replace function public.create_newsletter_campaign(
  p_subject text, p_body text, p_created_by uuid
)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if nullif(btrim(p_subject), '') is null or char_length(p_subject) > 150
     or nullif(btrim(p_body), '') is null or char_length(p_body) > 10000 then
    raise exception 'invalid_campaign';
  end if;
  insert into public.newsletter_campaigns (subject, body, created_by)
  values (p_subject, p_body, p_created_by) returning id into v_id;
  insert into public.newsletter_deliveries (campaign_id, email, status)
  select v_id, email, 'queued' from public.newsletter_subscribers
  where status = 'confirmed';
  return v_id;
end;
$$;
revoke all on function public.create_newsletter_campaign(text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_newsletter_campaign(text, text, uuid) to service_role;

create or replace function public.claim_newsletter_delivery(p_campaign_id uuid, p_email text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_claimed boolean;
begin
  update public.newsletter_deliveries
     set status = 'sending', attempted_at = now()
   where campaign_id = p_campaign_id and email = p_email
     and (status in ('queued', 'failed')
          or (status = 'sending' and attempted_at < now() - interval '5 minutes'))
  returning true into v_claimed;
  return coalesce(v_claimed, false);
end;
$$;
revoke all on function public.claim_newsletter_delivery(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_newsletter_delivery(uuid, text) to service_role;
