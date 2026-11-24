-- =============================================================================
-- 06 — Valeurs de marge inconnues = NULL (et non 0)
--
-- Le schéma initial imposait `not null default 0` sur les champs de coût/gain.
-- Un import (Vinted, CSV, marketplace) qui ne connaît pas le coût d'achat
-- devait donc écrire 0, ce qui était ensuite affiché comme un vrai gain de 0 €
-- dans les KPI — un chiffre inventé.
--
-- Cette migration rend ces colonnes nullable afin de distinguer :
--   NULL → coût/gain non renseigné (KPI « gain inconnu », jamais 0 €)
--   0    → valeur réellement saisie par le marchand
--
-- Aucune policy RLS n'est modifiée : ces tables restent protégées par la
-- migration 05 (`auth.uid() = user_id`, TO authenticated, REVOKE anon/PUBLIC).
-- =============================================================================

alter table public.ressel_orders
  alter column profit drop not null;

alter table public.ressel_products
  alter column cost_price drop not null,
  alter column margin drop not null;

alter table public.ressel_revenue_monthly
  alter column profit drop not null;

alter table public.ressel_platform_revenue
  alter column profit drop not null;

-- Les lignes historiques éventuelles écrites avec le sentinel 0 deviennent
-- inconnues : on ne peut pas prouver qu'un 0 était un vrai gain saisi.
update public.ressel_orders set profit = null where profit = 0;
update public.ressel_products set cost_price = null where cost_price = 0;
update public.ressel_products set margin = null where margin = 0;
update public.ressel_revenue_monthly set profit = null where profit = 0;
update public.ressel_platform_revenue set profit = null where profit = 0;
