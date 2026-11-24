-- Existing addresses remain unverified until their owner clicks a new link.
alter table public.waitlist_entries
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmation_hash text,
  add column if not exists confirmation_expires_at timestamptz,
  add column if not exists confirmation_requested_at timestamptz;

create unique index if not exists waitlist_confirmation_hash_unique
  on public.waitlist_entries (confirmation_hash)
  where confirmation_hash is not null;

-- The admin can count and export confirmed addresses under the existing
-- is_admin() SELECT policy. Tokens remain inaccessible to authenticated users.
grant select (confirmed_at) on public.waitlist_entries to authenticated;
