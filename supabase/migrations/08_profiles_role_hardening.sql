-- =============================================================
-- 08 — Durcissement du rôle profiles (anti élévation de privilèges)
-- =============================================================
-- Contexte : la policy "Users can update own profile" autorise un
-- utilisateur authentifié à écrire toutes les colonnes de sa ligne,
-- y compris `role`. Un PATCH REST avec un JWT normal a permis de
-- passer un compte de 'user' à 'ressel' (200 OK), puis potentiellement
-- à 'admin'. Le champ `role` pilote l'accès à /admin, /ressel et aux
-- policies SQL `is_admin()` : c'est donc un contrôle de sécurité.
--
-- Correctif : un trigger BEFORE verrouille l'écriture de `role` pour
-- tout appelant JWT `authenticated` ou `anon`. Les changements de rôle
-- légitimes restent possibles via `service_role` (Edge Functions,
-- scripts d'admin) ou via SQL direct (Studio / Management API /
-- psql), où aucun claim JWT n'est positionné.
--
-- Note : `src/components/PlanSelectModal.tsx` faisait un
-- `update({ role: plan.id })` côté navigateur. Ce composant n'est
-- plus utilisé (aucun import) ; ce chemin restera bloqué, ce qui est
-- souhaitable : l'octroi d'un plan doit être validé côté serveur.
-- =============================================================

create or replace function public.enforce_profiles_role_server_side()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller text := nullif(current_setting('request.jwt.claim.role', true), '');
begin
  -- SQL direct / service_role : aucun claim ou rôle privilégié -> laisser passer.
  if v_caller not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    raise exception 'Le rôle du profil ne peut pas être modifié depuis le client.'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' and new.role is distinct from 'user' then
    raise exception 'Le rôle du profil ne peut pas être défini depuis le client.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.enforce_profiles_role_server_side() is
  'Bloque toute écriture client de profiles.role (élévation de privilèges).';

drop trigger if exists trg_enforce_profiles_role on public.profiles;
create trigger trg_enforce_profiles_role
  before insert or update of role on public.profiles
  for each row execute function public.enforce_profiles_role_server_side();
