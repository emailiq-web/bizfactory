# 🗄️ Supabase — BizFactory

**Statut : schéma initial (00/01/02) déployé et vérifié ; l'état exact des migrations 09 à 22 sur le projet live doit être confirmé par les requêtes du § 6.** Le Management API renvoie `403 — account does not have the necessary privileges` : `supabase migration list --linked` ne peut pas servir de preuve. Des RPC ont déjà été observées absentes par le passé (`activate_license_key`, `activate_pack_key`, `consume_quota_credit`, `record_webhook_event`, `sync_stripe_subscription`, `reserve_store_checkout`, `finish_store_checkout`, `admin_generate_license_key`, `consume_admin_proof` ; erreurs `PGRST202`/`PGRST205`) tandis que d'autres éléments (08, 11, 19, 20, 21) ont été signalés comme appliqués : **ne rien déduire d'un relevé ancien**. Les migrations 20/21/22 durcissent les droits (preuve TOTP consommée, RLS owner-scoped, grants `anon` minimaux) et doivent être appliquées dans cet ordre, **22 après 20 et 21** ; les migrations 23 à 28 sont additives et viennent ensuite (voir le § 6 pour l'état attendu). Ce document décrit la procédure, les vérifications à exécuter sur le projet canonique et les points de sécurité restant à revoir.

---

## 1. Projet en place

| Élément | Valeur |
|---|---|
| Projet | `cxjjvedlfalkrtmghiqr` |
| URL | `https://cxjjvedlfalkrtmghiqr.supabase.co` |
| Région | `eu-west-1` |
| Postgres | `17.11.0.011` |
| Statut | `ACTIVE_HEALTHY` |

Les deux fichiers `.env` (racine et `server/`) pointent déjà sur ce projet.

### Edge Functions — posture de sécurité

`supabase/config.toml` (commité, durci dans `b642ec3`) déclare **21 fonctions : 14 en `verify_jwt = true`, 7 en `false`**. La règle est `true` : le JWT est vérifié par la passerelle Supabase, souvent en plus d'un `requireUser()` dans le code. Les sept exceptions `false` sont justifiées une par une :

| `verify_jwt = false` | Raison |
|---|---|
| `storefront` | visiteur anonyme légitime, clé publishable non-JWT |
| `place-order` | acheteur anonyme, preuve de paiement vérifiée côté serveur |
| `stripe-webhook`, `stripe-webhook-secure` | authentifiées par signature `STRIPE_WEBHOOK_SECRET`, pas par JWT (les deux chemins exécutent le même traitement durci) |
| `aliexpress-fetch` | identité vérifiée en code (`requireUser()`) |
| `conversion-suggest` | identité du marchand vérifiée en code (`requireUser()`) |
| `ressel-vinted-sync` | JWT vérifié en code + CORS limité aux origines extension |

Les quatorze autres (`activate-license`, `admin-totp`, `admin-verify`, `create-payment-intent`, `confirm-payment`, `ressel-ai-description`, `send-email`, `stripe-checkout`, `admin-2fa-secure`, `send-email-secure`, `bizia-generate-image`, `bizia-generate-store`, `builder-deploy`, `builder-sandbox`) sont en `verify_jwt = true`.

**Statut de déploiement :** le durcissement de `b642ec3` n'a pas encore été redéployé ; les versions actives sur le projet sont antérieures. Plusieurs fonctions (`admin-2fa-secure`, `stripe-webhook-secure`, `send-email-secure`, `storefront`, `builder-deploy`, `builder-sandbox`, `bizia-generate-store`, `bizia-generate-image`) renvoient encore `404` tant qu'elles ne sont pas déployées. `activate-license` est un endpoint legacy — le front passe par `useActivateLicenseKey()` → RPC atomique `activate_license_key` — et `admin-totp` est désormais status-only.

Pour `ressel-vinted-sync`, l'extension envoie désormais le **JWT de session Supabase** dans `Authorization: Bearer …` (stocké sous la clé `bizfactory_access_token`, récupérable depuis Profil → Token d'extension). La fonction appelle `auth.getUser(jwt)` pour valider le token **et** en déduire `user.id`, qui devient le propriétaire de toutes les lignes écrites. Le bearer Vinted reste strictement local aux appels directs à l'API Vinted : il n'est jamais envoyé à la fonction ni utilisé comme identité.

Secrets déjà configurés : `RESEND_API_KEY`, `OPENAI_API_KEY`, `FROM_EMAIL=noreply@example.com`.
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` et `SUPABASE_DB_URL` sont injectés automatiquement par la plateforme (le CLI refuse de les définir).

> ✅ **Authentification `ressel-vinted-sync`** : un en-tête `Authorization: Bearer <JWT Supabase>` valide est **obligatoire** (401 si absent, invalide ou expiré). Aucun `user_id` fourni par le client n'est accepté : la fonction dérive toujours le propriétaire du JWT vérifié.
>
> ℹ️ `BF_EXTENSION_ORIGIN` est facultatif : la fonction refuse déjà toute origine web et n'autorise que les origines d'extensions navigateur (`chrome-extension://`, `edge-extension://`, `moz-extension://`). Définir `BF_EXTENSION_ORIGIN=chrome-extension://<id>` (liste séparée par des virgules) restreint l'autorisation à un ID d'extension précis ; une valeur `https://…` est ignorée et restera refusée. `BF_EXTENSION_SECRET` n'est plus utilisé par cette fonction : le laisser défini n'a aucun effet.

Redéployer une fonction :

```powershell
$env:SUPABASE_ACCESS_TOKEN="sbp_xxxxxxxxxxxxxxxxxxxx"
npx supabase functions deploy <nom> --project-ref cxjjvedlfalkrtmghiqr --yes
```

> Le token mémorisé par `supabase login` peut renvoyer `403` sur l'endpoint de déploiement. Passer explicitement le personal access token via `SUPABASE_ACCESS_TOKEN` fonctionne.

---

## 2. Ce qui a été déployé

Trois migrations historiques, appliquées dans cet ordre. Pour les migrations `09` à `22`, le déploiement effectif doit être confirmé par les requêtes du § 6 (accès Management API refusé) :

| Fichier | Rôle | Taille |
|---|---|---|
| `supabase/migrations/00_schema_complete.sql` | Schéma de base consolidé (tables, RLS initiale, triggers, réglages) | ~51 Ko |
| `supabase/migrations/01_app_compat.sql` | Réconciliation avec ce que le code attend réellement | ~31 Ko |
| `supabase/migrations/02_ressel_sync_ownerless.sql` | Synchronisation Ressel en lignes « sans propriétaire » | ~4 Ko |

`01_app_compat.sql` et `02_ressel_sync_ownerless.sql` sont **100 % idempotents** : ils peuvent être rejoués autant de fois que nécessaire (`create table if not exists`, `drop policy if exists` avant chaque `create policy`, etc.).

### Migrations de durcissement (dans le dépôt, pas encore en live)

| Fichier | Rôle |
|---|---|
| `supabase/migrations/20_security_hardening.sql` | Secrets 2FA déplacés dans `admin_2fa_state`, preuve TOTP de 15 min, RPC admin protégées, grants navigateur réduits. |
| `supabase/migrations/21_admin_license_rpc.sql` | `admin_generate_license_key` / `admin_revoke_license_key` : génération et révocation côté base, validations `invalid_plan` / `invalid_price` / `license_not_found`. |
| `supabase/migrations/22_tenant_hardening.sql` | Policies owner-scoped, `consume_admin_proof()` (preuve consommée), rôles et garde-fous de 20 restaurés, `can_access_team_invite(text)` protégé par `CASE`, grants `anon` minimaux réaccordés. |
| `supabase/migrations/23_ressel_admin_settings.sql` | Maintenance Ressel et export admin de la liste d'attente (preuve TOTP obligatoire). |
| `supabase/migrations/24_bank_import_fingerprints.sql` | Dédoublonnage des imports de relevés bancaires (`import_fingerprint`, index unique partiel). |
| `supabase/migrations/25_scraped_products_authenticated_read.sql` | Lecture authentifiée des produits importés. |
| `supabase/migrations/26_newsletter.sql` | Abonnés, campagnes et livraisons de la newsletter. |
| `supabase/migrations/27_payment_receipt_delivery.sql` | Suivi des reçus de paiement par référence (retentatives idempotentes). |
| `supabase/migrations/28_waitlist_email_confirmation.sql` | Confirmation d'adresse obligatoire pour la liste d'attente. |

`supabase/setup/00_SETUP_ALL.sql` contient désormais 21 → 22 → 23 à 28 : toute réapplication de `00_schema_complete.sql` ou `01_app_compat.sql` réintroduit des grants et policies permissifs et doit être suivie de 20 → 21 → 22 (au minimum 22).

### Ce que fait `01_app_compat.sql`

1. **Fonctions utilitaires**
   - `public.is_admin()` — test de rôle admin, utilisable dans les policies RLS.
   - `public.handle_license_key_activation()` — trigger `BEFORE INSERT OR UPDATE` sur `license_keys` qui remplit `activated_by` / `activated_at` automatiquement.
2. **Contraintes assouplies / colonnes ajoutées**
   - `profiles.role` accepte `user`, `admin`, `free`, `starter`, `pro`, `enterprise`, `ressel`.
   - `purchases.status` accepte `trialing` et `refunded`.
   - `license_keys.status` accepte `available` et `activated`.
   - `orders.items` (jsonb) — panier du checkout public.
   - Valeurs par défaut sur `activity_logs`, `team_invites`, `purchases.user_id`.
   - Génération automatique de `license_keys.key` au format `BF-XXXXXX-XXXXXX-XXXXXX`.
   - **FK manquante** `profiles.id → auth.users(id) ON DELETE CASCADE` (sinon un compte supprimé laissait un profil orphelin).
3. **Policies RLS** pour les 13 tables qui n'en avaient aucune, plus les tables applicatives.
4. **19 nouvelles tables** : `favorites` + 18 tables Ressel (affiliation, IA, banque, chatbot, coupons, connecteurs, newsletter, avis, bons de commande, repricing, livraison, TVA, entrepôts).
5. **3 vues de compatibilité** : `packs`, `ressel_monthly_revenue`, `ressel_margins` (avec les noms de colonnes camelCase attendus par le front).
6. Triggers `updated_at`, index sur `user_id`, grants et `notify pgrst, 'reload schema'`.

### Ce que fait `02_ressel_sync_ownerless.sql`

La synchronisation Vinted tourne en `service_role` : `auth.uid()` y vaut `NULL`. Les colonnes `user_id uuid NOT NULL DEFAULT auth.uid()` des 8 tables alimentées par la synchro rejetaient donc chaque insertion.

1. `user_id` devient **nullable** sur `ressel_products`, `ressel_orders`, `ressel_clients`, `ressel_shipments`, `ressel_returns`, `ressel_alerts`, `ressel_revenue_monthly`, `ressel_platform_revenue`.
2. Historiquement, les lignes issues de la synchro étaient **sans propriétaire** (`user_id IS NULL`) et partagées. Ce comportement n'est plus utilisé : `ressel-vinted-sync` écrit désormais le `user_id` vérifié du JWT et préfixe tous ses ids déterministes par cet UUID pour éviter les collisions entre comptes. Si `05_ressel_ownership_hardening.sql` est appliquée, `user_id` redevient `NOT NULL` et les policies passent en `auth.uid() = user_id` ; la fonction gère les deux schémas.
3. Contrainte `ressel_wishlist_deals.wishlist_item_id → ressel_wishlist_items(id)` supprimée : les deals « marque » y stockent un id de marque (`vint_brand_*`), pas un id d'article.
4. Index unique partiel `ressel_revenue_monthly_ownerless_month_key` (un seul agrégat mensuel sans propriétaire par mois).
5. Policies recréées **`to authenticated`** (elles étaient `{public}`) :
   - `select` / `update` : `user_id is null or user_id = auth.uid()`
   - `insert` : `user_id = auth.uid()` (les lignes de l'app restent privées)
   - `delete` : `user_id = auth.uid()` (la suppression des lignes partagées reste réservée à la synchro en `service_role`)
6. `anon` est révoqué sur ces 11 tables (les policies étaient `{public}` + `auth.role()`, l'anon était bloqué par RLS mais gardait les `GRANT`).

### État vérifié après déploiement

| Métrique | Valeur |
|---|---|
| Tables (`BASE TABLE`) | 69 |
| Vues | 3 |
| Policies RLS | 221 |
| Index | 142 |
| Clés étrangères | 57 |
| Tables sans RLS | **0** |
| Tables sans policy | **0** |
| Lignes dans `site_settings` | 1 (`BizFactory`) |

Aucune donnée de démo n'est insérée : `product_packs` et les tables Ressel sont volontairement vides.

---

## 3. Rejouer / mettre à jour le schéma

### Option A — Management API (aucune CLI requise)

C'est la méthode utilisée pour le déploiement initial. Elle nécessite un **personal access token** (`sbp_…`) créé sur https://supabase.com/dashboard/account/tokens.

```powershell
$env:SBP_TOKEN="sbp_xxxxxxxxxxxxxxxxxxxx"
node run-schema.mjs supabase/migrations/01_app_compat.sql
```

Le script `run-schema.mjs` fait un `POST https://api.supabase.com/v1/projects/<ref>/database/query` avec le contenu SQL. Un succès renvoie **HTTP 201** avec le corps `[]`.

> ⚠️ La clé `sb_secret_…` (service role) est **refusée** par cette API : seul le token `sbp_…` fonctionne.

### Option B — SQL Editor du dashboard

1. **SQL Editor** → **+ New Query**.
2. Colle le contenu de `supabase/migrations/00_schema_complete.sql`, puis **Run**.
3. Recommence avec `01_app_compat.sql`, puis `02_ressel_sync_ownerless.sql`.

### Option C — CLI Supabase

```bash
supabase login
supabase link --project-ref cxjjvedlfalkrtmghiqr
supabase db push
```

### Procédure live (projet déjà déployé)

1. Confirmer l'état : `supabase migration list --linked` ou
   `select version from supabase_migrations.schema_migrations order by version;`.
2. Appliquer dans l'ordre : `09` → `10` → `11` → `12` → `13` → `14` → `15` →
   `16` → `17` → `18` → `19` → `20` → `21` → `22`. La migration **22 doit rester
   la dernière**.
3. Si `00_schema_complete.sql` ou `01_app_compat.sql` est rejoué sur le live,
   rejouer ensuite `20_security_hardening.sql`, `21_admin_license_rpc.sql` puis
   `22_tenant_hardening.sql` : 22 annule les grants `anon` larges, révoque
   `is_admin()` à `anon` et rétablit les lectures publiques nécessaires.
4. Pour un projet vierge, utiliser `supabase/setup/00_SETUP_ALL.sql` en une seule
   fois ; il se termine par `22_tenant_hardening.sql`.
5. Exécuter les requêtes de vérification du §6. Le `notify pgrst, 'reload schema';`
   est inclus en fin de 22.

---

## 4. Variables d'environnement

### `.env` (frontend, racine)

```env
VITE_SUPABASE_URL=https://cxjjvedlfalkrtmghiqr.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

### `server/.env` (backend)

```env
SUPABASE_URL=https://cxjjvedlfalkrtmghiqr.supabase.co
SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```

`SUPABASE_SERVICE_ROLE_KEY` contourne toute la RLS : elle ne doit **jamais** être exposée au frontend ni committée.

> ✅ La clé `sb_secret_…` a été testée avec `@supabase/supabase-js ^2.105.4` : REST (`select`, `upsert`) **et** Storage (`listBuckets`, `createBucket`, `upload`) fonctionnent. Aucun JWT `service_role` legacy n'est nécessaire.

### `telegram-bot/.env`

```env
SUPABASE_URL=https://cxjjvedlfalkrtmghiqr.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```

Le bot utilise cette clé pour `scraped_products`, `bot_channels` et le bucket Storage `ressel-images` (créé automatiquement au premier upload).

---

## 5. Authentification

Configuration appliquée via `PATCH /v1/projects/cxjjvedlfalkrtmghiqr/config/auth` :

- **Site URL** : origine réelle de l'environnement (`http://localhost:5173` en développement, ou l'URL Supabase du projet pour un environnement hébergé). Aucun domaine de production n'est figé dans le dépôt.
- **Redirect URLs** : les origines réellement utilisées (`http://localhost:5173`, `http://localhost:4173`, `http://localhost:3000`, et l'URL du projet déployé). Le domaine canonique retenu est `bizfactory.fr` ; l'ajouter aux redirect URLs une fois le DNS et l'hébergement en place.

Le trigger `handle_new_user` est déjà en place : à chaque inscription, il crée automatiquement une ligne `profiles` (`role = 'user'`) et une ligne `subscriptions` (plan `free`, `ai_credits_limit = 3`, `stores_limit = 0`, statut `inactive`). Vérifié sur un compte réel.

---

## 6. Vérifier que tout fonctionne

Test rapide en SQL (dashboard ou Management API) :

```sql
-- doit renvoyer 0
select c.relname
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity = false;

-- doit renvoyer 0
select c.relname
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and not exists (
    select 1 from pg_policies p
    where p.schemaname = 'public' and p.tablename = c.relname
  );
```

Après 20/21/22, vérifier les grants, policies et signatures attendues :

```sql
-- Permissions : false partout sauf les lectures publiques et RPC autorisées.
select
  has_schema_privilege('anon', 'public', 'USAGE') as anon_usage,
  has_table_privilege('anon', 'public.license_keys', 'SELECT') as anon_reads_licenses,
  has_table_privilege('anon', 'public.profiles', 'SELECT') as anon_reads_profiles,
  has_table_privilege('authenticated', 'public.license_keys', 'UPDATE') as auth_updates_licenses,
  has_table_privilege('authenticated', 'public.orders', 'UPDATE') as auth_updates_orders,
  has_table_privilege('anon', 'public.site_settings', 'SELECT') as anon_reads_settings,
  has_column_privilege('anon', 'public.coupons', 'code', 'SELECT') as anon_reads_coupons,
  has_table_privilege('anon', 'public.packs', 'SELECT') as anon_reads_packs,
  has_function_privilege('anon', 'public.get_public_storefront(text)', 'EXECUTE') as anon_storefront,
  has_function_privilege('anon', 'public.join_waitlist(text)', 'EXECUTE') as anon_waitlist,
  has_function_privilege('anon', 'public.is_admin()', 'EXECUTE') as anon_is_admin;
-- Attendu : true, false, false, false, false, true, true, true, true, true, false.

-- La mise à jour de commande reste colonnaire (table-level false ci-dessus).
select has_column_privilege('authenticated', 'public.orders', 'status', 'UPDATE')
  as auth_updates_order_status;
-- Attendu : true.

-- Aucune policy publique ne doit appeler is_admin() (révoqué à anon).
select tablename, policyname
from pg_policies
where schemaname = 'public'
  and 'anon' = any(roles)
  and (qual ilike '%is_admin%' or with_check ilike '%is_admin%');
-- Attendu : 0 ligne.

-- Lectures publiques conservées, écritures publiques supprimées.
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
  and (
    (tablename = 'coupons'      and policyname like '%active coupons%') or
    (tablename = 'reviews'      and policyname like '%approved reviews%') or
    (tablename = 'activity_logs' and policyname = 'Admins can delete activity logs') or
    (tablename in ('stores', 'products') and policyname like 'Public can read active%')
  )
order by 1, 2;
-- Attendu : coupons (anon + authenticated), reviews (anon + authenticated),
-- activity_logs (authenticated, DELETE), stores et products (anon, SELECT).

-- Signatures et retours des RPC admin (le CREATE OR REPLACE de 22 doit rester valide).
select p.proname,
       pg_get_function_identity_arguments(p.oid) as args,
       pg_get_function_result(p.oid) as returns,
       p.prosecdef
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'admin_set_user_role', 'admin_generate_license_key',
    'admin_revoke_license_key', 'consume_admin_proof', 'has_recent_admin_proof'
  )
order by 1, 2;
-- Attendu (ordre alphabétique) : public.license_keys / public.license_keys /
-- void / void / boolean ; prosecdef = true pour les cinq.

-- Rôles et garde-fous de 20/21 conservés ; preuve consommée par les trois RPC.
select p.proname,
       p.prosrc like '%consume_admin_proof%' as consumes_proof,
       p.prosrc like '%invalid_role%' as has_invalid_role,
       p.prosrc like '%cannot_downgrade_self%' as has_self_guard,
       p.prosrc like '%user_not_found%' as has_user_guard,
       p.prosrc like '%invalid_plan%' as has_plan_guard,
       p.prosrc like '%invalid_price%' as has_price_guard,
       p.prosrc like '%license_not_found%' as has_license_guard
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'admin_set_user_role', 'admin_generate_license_key', 'admin_revoke_license_key'
  )
order by 1;
-- Attendu : consumes_proof = true pour les trois ; chaque garde-fou est présent
-- dans la fonction concernée (rôles : user/admin/free/starter/pro/enterprise).

-- consume_admin_proof() vérifie puis efface la preuve.
select p.prosrc
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'consume_admin_proof';
-- Attendu : appel à has_recent_admin_proof() + `admin_verified_at = null`.

-- can_access_team_invite filtre le regex AVANT le cast UUID.
select p.prosrc
from pg_proc p
where p.oid = 'public.can_access_team_invite(text)'::regprocedure;
-- Attendu : `case when ... ~ '^[0-9a-fA-F]{8}-...' then ...::uuid = auth.uid()`.
```

Test REST (remplace `<KEY>` par la clé publishable ou secret) :

```bash
curl "https://cxjjvedlfalkrtmghiqr.supabase.co/rest/v1/site_settings?select=site_name" \
  -H "apikey: <KEY>" -H "Authorization: Bearer <KEY>"
# → [{"site_name":"BizFactory"}]
```

---

## 7. Points de sécurité à revoir

Sur le projet live (00/01/02 seulement), ces policies sont **fonctionnelles mais permissives**. Le tableau ci-dessous décrit cet état *avant* durcissement. Les migrations **20/21/22** corrigent l'essentiel ; la mise en production exige leur application puis les vérifications du §6.

| Table | Policy actuelle | Risque |
|---|---|---|
| `orders` | `select` / `update` ouverts à `anon` | N'importe qui peut lire toutes les commandes et modifier celles encore `pending`. |
| `team_members`, `team_invites` | `all` pour tout utilisateur authentifié | Un utilisateur connecté peut lire/modifier/supprimer l'équipe de n'importe qui. |
| `license_keys` | `insert` autorisé à tout utilisateur authentifié | Un utilisateur peut créer ses propres clés de licence. |
| `license_keys` | `select` des clés `available` ouvert à `anon` | Les clés non utilisées sont énumérables. |
| `reviews`, `tickets` | `insert` ouvert à `anon` | Spam possible. |
| `coupons` | `update` ouvert (incrément de `used_count`) | N'importe qui peut modifier n'importe quel coupon actif. |
| `ressel_*` (8 tables de synchro) | `update` autorisé sur les lignes sans propriétaire | Tout utilisateur connecté peut modifier les données partagées issues de la synchro Vinted (ex. montant d'une commande). La synchro les réécrit au passage suivant. |
| `ressel_*` (8 tables de synchro) | données partagées entre tous les comptes | Les données Vinted synchronisées sont visibles par **tous** les utilisateurs connectés, pas seulement par leur propriétaire. |
| Edge Functions | 12 fonctions en `verify_jwt = true`, 7 en `false` (voir §1) | Les sept exceptions valident elles-mêmes l'identité en code ou reposent sur la signature Stripe / l'anonymat légitime de la vitrine. La posture est versionnée dans `config.toml`. |
| `admin-totp` (legacy) | fonction status-only, secrets TOTP persistés en base par `admin-2fa-secure` (migration 12) | Endpoint conservé pour compatibilité, non utilisé par le front ; aucune opération 2FA sensible ne dépend de lui. |

### Après application de 20/21/22

Corrigés par 22 (à confirmer avec les requêtes du §6) :

- `orders` : plus d'accès `anon` ; lecture et mise à jour limitées au propriétaire via
  `store_id → stores.user_id` (pas de colonne `user_id` sur `orders`). Le checkout
  anonyme historique n'est donc plus couvert : le paiement doit passer par l'Edge
  Function en `service_role`.
- `team_members` / `team_invites` : policies `Tenant …` owner-scoped, dont
  `can_access_team_invite(text)` protégé par un `CASE` qui teste le regex avant le
  cast UUID.
- `license_keys` : `revoke all … from anon, authenticated` puis `grant select … to
  authenticated` seulement ; génération/révocation par RPC serveur (`consume_admin_proof()`).
- `coupons` : écriture admin seulement ; lecture active publique conservée (la table
  n'a pas de `store_id`, donc pas d'ownership marchand possible).
- `reviews` : lecture publique limitée aux avis approuvés ; `tickets` : insertion
  anonyme conservée pour le formulaire de contact.

Limites restantes à documenter / arbitrer avant production :

- `stores.password` et `products.cost_price` restent exposés aux lecteurs autorisés
  de `stores` / `products` : le front utilise `select('*')`, donc un `revoke` de
  colonne seul ne suffit pas. Il faut remplacer ces `select('*')` par des listes de
  colonnes explicites avant de révoquer au niveau table.
- `webhook_logs` : aucune relation d'ownership sûre ; la policy permissive de 01
  reste en place (accès restreint aux rôles autorisés à vérifier en §6).
- `reviews` / `tickets` : insertion `anon` conservée (spam possible) ; ajouter un
  rate limit ou un CAPTCHA côté Edge Function.
- Ressel synchro sans propriétaire : si `05_ressel_ownership_hardening.sql` n'est
  pas appliquée, les lignes `user_id IS NULL` restent mutables par tout utilisateur
  authentifié.
- ~~Ajouter une colonne `owner_id` (ou une table de mapping compte ↔ token Vinted) pour que la synchro écrive des lignes rattachées à un utilisateur précis~~ → **appliqué autrement** : la synchro dérive désormais le propriétaire du JWT Supabase vérifié (`auth.getUser(jwt)`), sans table de mapping ni `owner_id`.

---

## 8. Tables

| Catégorie | Tables |
|---|---|
| Utilisateurs | `profiles`, `subscriptions`, `favorites` |
| Boutiques | `stores`, `products`, `carts`, `order_items`, `orders` |
| Offres & paiements | `product_packs`, `packs` *(vue)*, `license_keys`, `purchases`, `coupons` |
| Marketing | `referrals`, `reviews` |
| Support | `tickets`, `ticket_replies` |
| Équipe | `team_members`, `team_invites` |
| Calendrier | `calendar_events`, `call_bookings` |
| Réglages & admin | `site_settings`, `activity_logs`, `api_keys`, `webhook_logs` |
| Builder IA | `builder_projects`, `builder_files`, `builder_messages`, `builder_deployments` |
| Ressel — cœur | `ressel_orders`, `ressel_products`, `ressel_suppliers`, `ressel_shipments`, `ressel_returns`, `ressel_clients`, `ressel_alerts`, `ressel_notification_rules`, `ressel_platform_connections`, `ressel_platform_revenue`, `ressel_subscription_plans` |
| Ressel — analytique | `ressel_revenue_monthly`, `ressel_monthly_revenue` *(vue)*, `ressel_margin_by_platform`, `ressel_margins` *(vue)*, `ressel_tax_reports`, `ressel_pricing_suggestions`, `ressel_competitors`, `ressel_stock_forecasts` |
| Ressel — ops | `ressel_affiliates`, `ressel_affiliate_referrals`, `ressel_ai_descriptions`, `ressel_bank_transactions`, `ressel_payment_transactions`, `ressel_support_chatbots`, `ressel_chatbot_messages`, `ressel_coupons`, `ressel_ecommerce_connectors`, `ressel_newsletter_campaigns`, `ressel_product_reviews`, `ressel_purchase_orders`, `ressel_purchase_order_items`, `ressel_repricing_rules`, `ressel_shipping_zones`, `ressel_vat_rates`, `ressel_warehouses`, `ressel_warehouse_stock` |
| Ressel — wishlist | `ressel_wishlist_items`, `ressel_wishlist_searches`, `ressel_wishlist_deals`, `ressel_wishlist_brands` |
| Telegram bot | `bot_channels`, `scraped_products` |

---

## 9. Dépannage

| Symptôme | Cause / solution |
|---|---|
| `relation "profiles" n'existe pas` | Le schéma n'a pas été appliqué : rejoue `00_schema_complete.sql` puis `01_app_compat.sql`. |
| `Invalid API key` | Vérifie `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` dans `.env`. |
| `42501 new row violates row-level security policy` | Comportement normal sur `activity_logs` pour un non-admin. Sinon, vérifie que l'utilisateur est bien authentifié (`auth.uid()` non nul). |
| `column ... does not exist` sur une requête du front | Une migration n'a pas été rejouée : relance `01_app_compat.sql`. |
| Une insertion renvoie la ligne mais elle n'apparaît pas ensuite | Transaction non validée. Via la Management API, un script multi-instructions doit se terminer par `commit;`. |
| `uuid_generate_v4() does not exist` | L'extension `uuid-ossp` est incluse dans `00_schema_complete.sql` ; rejoue-le. |
| L'app charge mais tous les appels réseau échouent en production (`Refused to connect`) | La CSP ne contient pas le bon hôte. Elle est dupliquée dans **`public/_headers`**, `netlify.toml` et `vercel.json` : les trois doivent contenir `https://cxjjvedlfalkrtmghiqr.supabase.co` **et** `wss://cxjjvedlfalkrtmghiqr.supabase.co` (Realtime) **et** `https://js.stripe.com` dans `script-src` et `frame-src`. Sur O2Switch/Apache, `public/.htaccess` ne pose pas d'en-tête CSP : c'est la meta CSP générée dans `index.html` qui fait foi — vérifie donc `dist/index.html` après le build. |
| `404` sur `/functions/v1/...` | L'Edge Function n'est pas déployée. Vérifie `npx supabase functions list --project-ref cxjjvedlfalkrtmghiqr`. |
| `500` sur `send-email` / `admin-verify` | Resend refuse l'envoi : le domaine d'envoi (`FROM_EMAIL`) n'est pas vérifié. Ajoute et vérifie ton domaine sur https://resend.com/domains. |
| `503 Stripe not configured` | `STRIPE_SECRET_KEY` est vide ou factice. Renseigne une clé `sk_live_…` / `sk_test_…` valide puis `npx supabase secrets set STRIPE_SECRET_KEY=...`. |
| `403` au `functions deploy` | Le token de `supabase login` n'a pas les droits. Relance avec `$env:SUPABASE_ACCESS_TOKEN="sbp_..."`. |
| `401 Missing/Invalid Supabase token` sur `ressel-vinted-sync` | L'extension n'envoie pas un JWT Supabase valide. Dans les réglages de l'extension, cliquez sur « Récupérer depuis l'onglet BizFactory ouvert » ou collez le token depuis Profil → Token d'extension (clé `bizfactory_access_token`). Un bearer Vinted ou un token expiré renvoie également 401. |
| `supabase db push` vise le mauvais projet | Le cache CLI `supabase/.temp/` est versionné : il a été repointé sur `cxjjvedlfalkrtmghiqr` (pooler `aws-0-eu-west-1`). |

---

## 10. Checklist

- [x] Projet Supabase créé et actif
- [x] `00_schema_complete.sql` déployé
- [x] `01_app_compat.sql` déployé (idempotent, rejoué 5×)
- [x] `02_ressel_sync_ownerless.sql` déployé (historique : synchro sans propriétaire ; remplacée par la propriété JWT explicite)
- [x] 0 table sans RLS, 0 table sans policy
- [x] Trigger `handle_new_user` vérifié sur un compte réel
- [x] Trigger d'activation des clés de licence vérifié
- [x] Checkout anon (`orders` insert → update `paid`) vérifié
- [x] Cascade `auth.users` → `profiles` → `subscriptions`/`stores`/… vérifiée
- [x] `.env` et `server/.env` pointés sur le bon projet
- [x] Aucune référence à l'ancien projet `hldnoxzbtzcrbujsxevt` (CSP, extension, bot, cache CLI)
- [x] Clé `sb_secret_…` validée avec `@supabase/supabase-js` (REST + Storage)
- [x] Posture `verify_jwt` durcie et versionnée dans `supabase/config.toml` (21 entrées : 14 `true` / 7 `false`, dont `confirm-payment`, voir §1)
- [ ] Redéployer les Edge Functions durcies (`b642ec3`) — versions actives encore antérieures, plusieurs `404`
- [x] Secrets `RESEND_API_KEY`, `OPENAI_API_KEY`, `FROM_EMAIL` configurés
- [x] `aliexpress-fetch` et `ressel-vinted-sync` testées (identité vérifiée en code) ; `activate-license` et `admin-totp` sont des endpoints legacy, hors parcours canonique
- [x] Synchro Ressel testée : 11 types d'entités, rejeu idempotent, alertes de baisse de prix
- [x] RLS vérifiée : anon bloqué, lignes perso privées, forge d'`user_id` refusée par `ressel-vinted-sync` (401 sans JWT Supabase valide, identité ignorée du corps)
- [x] Site URL + Redirect URLs configurés sur les origines réelles (localhost + URL du projet ; aucun domaine figé)
- [ ] Vérifier le domaine d'envoi sur Resend (débloque `send-email` / `admin-verify`)
- [ ] Fournir des clés Stripe réelles et les price IDs (débloque les fonctions de paiement)
- [ ] Migrations 20 → 21 → 22 appliquées dans l'ordre (**22 en dernier**) ; signatures
      RPC, preuve TOTP consommée, grants `anon` et policies owner-scoped vérifiés (§6)
- [ ] Accès anonymes légitimes revérifiés après 22 : `site_settings`, `product_packs`/
      `packs`, `conversion_offers`, vitrine (`get_public_storefront`), waitlist
      (`join_waitlist`), insertion `tickets`, avis approuvés, coupons actifs
- [ ] Limites résiduelles arbitrées : `stores.password`, `products.cost_price`,
      `webhook_logs` (voir §7)
- [ ] Token `sbp_…` révoqué après usage

## Studio de conversion des boutiques

Appliquer `supabase/migrations/15_conversion_offers.sql` après les migrations de commandes et de vitrine (jusqu’à `14_storefront.sql`). Déployer `conversion-suggest`, `place-order` et la fonction webhook Stripe utilisée par cet environnement avant de publier le frontend. Le module apparaît dans la navigation marchande à `/conversion`.

Pour Stripe Checkout, faire livrer `checkout.session.completed` et `checkout.session.expired` au webhook configuré et signé. Le premier confirme le montant payé, le second libère la réservation de stock. Définir `PUBLIC_APP_URL` sur l’origine publique de BizFactory dans cet environnement pour le retour depuis Stripe. La devise vient de chaque boutique. Le paiement utilise le compte associé à la clé Stripe du serveur. Les virements vers des comptes marchands distincts nécessitent une intégration de répartition des fonds.

Les suggestions de Bizia utilisent la clé OpenAI et le quota IA existants. Une suggestion reste dans le formulaire jusqu’à son enregistrement et à sa publication par le marchand.

