-- Les sandboxes E2B sont détenus par un utilisateur : un tiers ne peut pas
-- reconnecter ou détruire le sandbox d'autrui (vérification dans l'Edge Function).
create table if not exists public.sandbox_instances (
  sandbox_id  text        primary key,
  user_id     uuid        not null references auth.users(id) on delete cascade,
  preview_url text,
  created_at  timestamptz not null default now()
);

alter table public.sandbox_instances enable row level security;
revoke all on public.sandbox_instances from anon, authenticated;

create index if not exists sandbox_instances_user_id_idx
  on public.sandbox_instances (user_id);
