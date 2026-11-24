-- A provider acknowledgement can be lost after the message was accepted.
-- Keep retries within the provider's 24-hour idempotency window; older
-- unresolved deliveries require manual review instead of another send.
alter table public.newsletter_deliveries
  add column if not exists first_attempt_at timestamptz;

alter table public.newsletter_deliveries
  drop constraint if exists newsletter_deliveries_status_check;
alter table public.newsletter_deliveries
  add constraint newsletter_deliveries_status_check
  check (status in ('queued', 'sending', 'sent', 'failed', 'skipped', 'needs_review'));

-- The first attempt of historical unresolved deliveries is unknown.
update public.newsletter_deliveries
   set status = 'needs_review'
 where status in ('sending', 'failed') and first_attempt_at is null;

create or replace function public.claim_newsletter_delivery(p_campaign_id uuid, p_email text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_claimed boolean;
begin
  update public.newsletter_deliveries
     set status = 'needs_review'
   where campaign_id = p_campaign_id and email = p_email
     and status in ('failed', 'sending')
     and first_attempt_at <= now() - interval '24 hours';

  update public.newsletter_deliveries
     set status = 'sending', attempted_at = now(),
         first_attempt_at = coalesce(first_attempt_at, now())
   where campaign_id = p_campaign_id and email = p_email
     and (status = 'queued'
       or (status = 'failed' and first_attempt_at > now() - interval '24 hours')
       or (status = 'sending' and first_attempt_at > now() - interval '24 hours'
           and attempted_at < now() - interval '5 minutes'))
  returning true into v_claimed;
  return coalesce(v_claimed, false);
end;
$$;

revoke all on function public.claim_newsletter_delivery(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_newsletter_delivery(uuid, text) to service_role;
