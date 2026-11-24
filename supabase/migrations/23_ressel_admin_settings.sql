-- Réglage commun au module et journal des modifications confirmées.
-- Idempotent : peut être rejoué sans erreur (IF NOT EXISTS / ON CONFLICT /
-- DROP POLICY IF EXISTS / CREATE OR REPLACE).
-- À appliquer APRÈS 22_tenant_hardening.sql (dépend de public.is_admin()
-- et public.consume_admin_proof()). La migration 24 (dédoublonnage des
-- imports bancaires) est indépendante et peut être appliquée ensuite.

create table if not exists public.ressel_admin_settings (
  id smallint primary key check (id = 1),
  maintenance_enabled boolean not null default false
);

insert into public.ressel_admin_settings (id) values (1)
  on conflict (id) do nothing;

create table if not exists public.ressel_admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  actor_name text not null,
  maintenance_enabled boolean not null,
  created_at timestamptz not null default now()
);

alter table public.ressel_admin_settings enable row level security;
alter table public.ressel_admin_audit enable row level security;
revoke all on public.ressel_admin_settings, public.ressel_admin_audit from public, anon, authenticated;
grant select on public.ressel_admin_settings, public.ressel_admin_audit to authenticated;

drop policy if exists "Ressel members read maintenance" on public.ressel_admin_settings;
create policy "Ressel members read maintenance" on public.ressel_admin_settings
  for select to authenticated
  using (exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'ressel')
  ));

drop policy if exists "Administrators read Ressel audit" on public.ressel_admin_audit;
create policy "Administrators read Ressel audit" on public.ressel_admin_audit
  for select to authenticated using ((select public.is_admin()));

create or replace function public.admin_set_ressel_maintenance(
  p_expected boolean,
  p_enabled boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.is_admin(), false) then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if p_expected is null or p_enabled is null or p_expected = p_enabled then
    raise exception 'invalid_maintenance_status' using errcode = '22023';
  end if;

  perform public.consume_admin_proof();
  update public.ressel_admin_settings set maintenance_enabled = p_enabled
    where id = 1 and maintenance_enabled = p_expected;
  if not found then
    raise exception 'maintenance_status_changed' using errcode = '40001';
  end if;

  insert into public.ressel_admin_audit (actor_id, actor_name, maintenance_enabled)
    select id, coalesce(nullif(name, ''), 'Administrateur'), p_enabled
    from public.profiles where id = auth.uid();
  return p_enabled;
end;
$$;

revoke all on function public.admin_set_ressel_maintenance(boolean, boolean) from public, anon;
grant execute on function public.admin_set_ressel_maintenance(boolean, boolean) to authenticated;

-- L'admin peut suivre les inscriptions. Le formulaire public garde sa RPC d'écriture.
grant select (id, email, created_at) on public.waitlist_entries to authenticated;
drop policy if exists "Administrators read waitlist entries" on public.waitlist_entries;
create policy "Administrators read waitlist entries" on public.waitlist_entries
  for select to authenticated using ((select public.is_admin()));

notify pgrst, 'reload schema';
