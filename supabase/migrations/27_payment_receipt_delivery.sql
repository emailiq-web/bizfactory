-- A Stripe webhook can be retried after the payment was recorded but before
-- its receipt was accepted by Resend. Keep receipt state by payment reference,
-- independently of the webhook event id.
create table if not exists public.payment_receipt_deliveries (
  payment_reference text primary key,
  status text not null check (status in ('sending', 'failed', 'sent', 'needs_review')),
  first_attempt_at timestamptz not null default now(),
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts integer not null default 1 check (attempts > 0)
);

alter table public.payment_receipt_deliveries enable row level security;
revoke all on public.payment_receipt_deliveries from public, anon, authenticated;
grant select, insert, update on public.payment_receipt_deliveries to service_role;

-- Historical paid references may already have received an email before this
-- ledger existed. Do not send them again on an old Stripe event replay.
insert into public.payment_receipt_deliveries (payment_reference, status)
select payment_reference, 'needs_review' from (
  select stripe_payment_id as payment_reference from public.orders
    where payment_status = 'paid' and stripe_payment_id is not null
  union
  select payment_intent_id from public.early_access_purchases
    where payment_intent_id is not null
  union
  select payment_intent_id from public.license_keys
    where payment_intent_id is not null
) historical
on conflict (payment_reference) do nothing;

-- Resend deduplicates an idempotency key for 24 hours. An unresolved send
-- older than that is left for manual review to avoid a possible duplicate.
create or replace function public.claim_payment_receipt(p_reference text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_state text;
begin
  if p_reference is null or length(p_reference) not between 4 and 255 then
    raise exception 'invalid_payment_reference';
  end if;

  insert into public.payment_receipt_deliveries (payment_reference, status)
  values (p_reference, 'sending')
  on conflict (payment_reference) do update
    set status = 'sending', claimed_at = now(), attempts = payment_receipt_deliveries.attempts + 1
    where payment_receipt_deliveries.sent_at is null
      and payment_receipt_deliveries.status in ('failed', 'sending')
      and payment_receipt_deliveries.first_attempt_at > now() - interval '24 hours'
      and (payment_receipt_deliveries.status = 'failed'
        or payment_receipt_deliveries.claimed_at < now() - interval '5 minutes')
  returning 'claimed' into v_state;
  if found then return v_state; end if;

  update public.payment_receipt_deliveries
     set status = 'needs_review'
   where payment_reference = p_reference and sent_at is null
     and first_attempt_at <= now() - interval '24 hours'
     and status <> 'needs_review';

  select case status
    when 'sent' then 'sent'
    when 'needs_review' then 'needs_review'
    else 'busy'
  end into v_state
  from public.payment_receipt_deliveries
  where payment_reference = p_reference;
  return coalesce(v_state, 'busy');
end;
$$;

create or replace function public.finish_payment_receipt(p_reference text, p_accepted boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_updated boolean;
begin
  update public.payment_receipt_deliveries
     set status = case when p_accepted then 'sent' else 'failed' end,
         sent_at = case when p_accepted then now() else null end
   where payment_reference = p_reference and status = 'sending' and sent_at is null
  returning true into v_updated;
  return coalesce(v_updated, false);
end;
$$;

revoke all on function public.claim_payment_receipt(text) from public, anon, authenticated;
revoke all on function public.finish_payment_receipt(text, boolean) from public, anon, authenticated;
grant execute on function public.claim_payment_receipt(text) to service_role;
grant execute on function public.finish_payment_receipt(text, boolean) to service_role;
