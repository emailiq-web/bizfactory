# Migrations archivées — ne pas exécuter

Ces fichiers sont l'historique de la toute première version du schéma. Ils sont
**fusionnés dans** [`../00_schema_complete.sql`](../00_schema_complete.sql), qui
reste rejoué par le bundle [`../../setup/00_SETUP_ALL.sql`](../../setup/00_SETUP_ALL.sql).

Ils ne sont plus à la racine de `supabase/migrations/` pour deux raisons :

- `00001_full_schema.sql` et `00001_initial_schema.sql` portaient **le même
  numéro de version**. Tout outil qui trie ou suit les migrations par préfixe
  (`supabase db push`, `supabase migration list`) échoue sur ce doublon, et
  l'ordre d'application devient ambigu.
- `00002_*` à `00007_*` sont antérieurs au schéma consolidé et ne doivent plus
  être rejoués : leurs tables (`builder_projects`, `ressel_*`, `purchases`,
  `coupons`, `referrals`, `tickets`, `site_settings`, …) existent déjà dans
  `00_schema_complete.sql`.

## Règle

Ne rien déplacer à nouveau vers la racine et ne pas ajouter de fichier ici sans
raison documentée. La chaîne réellement appliquée est `00` → `28`, plus les
trois fichiers datés `20260519_bot_channels.sql`, `20260519_scraped_products.sql`
et `20260525_store_deploy.sql` (placés entre `15_` et `16_` dans le bundle).

`src/test/migrationHardening.test.ts` vérifie que le dossier de premier niveau
ne contient ni préfixe dupliqué, ni fichier absent du bundle, ni fichier daté
hors de la position prévue.
