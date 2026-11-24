-- =============================================================================
-- 07 — Lien entre un article Ressel et sa fiche publique
--
-- `ressel_products` reste strictement privé (RLS 05, authenticated uniquement).
-- Pour qu'un article « publié » soit réellement visible et commandable par un
-- visiteur, on le duplication volontairement dans `public.products` (catalogue
-- public de la boutique, déjà lisible en anon sur les lignes `status='active'`).
--
-- Cette colonne mémorise l'uuid de la fiche publique afin que :
--   • republier mette à jour la même fiche (pas de doublon) ;
--   • archiver retire l'article du catalogue public ;
--   • le lien copié `/store/:id/products/:publicId` résolve vraiment.
--
-- Aucune policy n'est assouplie : aucun accès anon n'est ajouté à Ressel.
-- =============================================================================

alter table public.ressel_products
  add column if not exists public_product_id uuid references public.products(id) on delete set null;

create index if not exists ressel_products_public_product_id_idx
  on public.ressel_products (public_product_id)
  where public_product_id is not null;
