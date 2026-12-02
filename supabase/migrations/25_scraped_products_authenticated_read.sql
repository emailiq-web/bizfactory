-- La recherche Ressel utilise un JWT. L'ancienne policy anon ne s'applique
-- pas à authenticated, et la migration 22 a retiré le grant anon global.
alter table public.scraped_products enable row level security;

drop policy if exists "Allow anon read" on public.scraped_products;
drop policy if exists "Allow anon read scraped_products" on public.scraped_products;
drop policy if exists "Authenticated read scraped_products" on public.scraped_products;

revoke all on public.scraped_products from anon, authenticated;
grant select (
  id, brand, model, category, price, currency, best_offer, source_channel,
  source_message_id, source_url, scraped_at, condition, description, raw_text,
  images, tags, authenticity, size, location
) on public.scraped_products to authenticated;

create policy "Authenticated read scraped_products"
  on public.scraped_products for select to authenticated using (true);
