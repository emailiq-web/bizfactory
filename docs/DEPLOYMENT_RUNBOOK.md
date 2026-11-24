# Runbook de mise en production — BizFactory (bizfactory.fr)

Ce document décrit **les opérations à réaliser une fois les accès serveur disponibles**.
Le schéma initial (00/01/02), les secrets serveur canoniques et `supabase/config.toml`
sont en place. Restent à exécuter : les migrations manquantes (`09` à `22`, dont
les durcissements 20/21/22 avec **22 en dernier**), le déploiement des functions
durcies, le branchement du webhook Stripe, la CSP, le DNS de `bizfactory.fr` et la
rotation des cinq clés exposées. La check-list opérationnelle est en § 12, les
requêtes SQL de contrôle dans `SUPABASE_SETUP.md` § 6. Aucune valeur sensible ne
doit **jamais** être collée dans le dépôt ni dans un chat.

Référence projet : `cxjjvedlfalkrtmghiqr` (à remplacer par une variable d'environnement
dans tout script ; ne pas coder le ref en dur dans le code applicatif).

---

## 0. Préconditions

| Accès | Utilité |
|---|---|
| Token Supabase Management (ou accès SQL dashboard avec droits Owner) | appliquer les migrations, lire `pg_policies` |
| CLI Supabase installée et authentifiée | `supabase link`, `supabase db push`, `supabase secrets set`, `supabase functions deploy` |
| Secrets serveur OpenAI, Resend, RapidAPI, Vercel, E2B | remplacer les clés exposées dans le bundle |
| Tableau de bord Stripe (mode test puis production) | webhook signé + price IDs |
| Accès DNS O2Switch + hébergement O2Switch | domaine apex, `www`, publication de `dist/` et HTTPS |

**Sauvegarde avant toute chose** : snapshot/dump de la base Supabase. Les migrations
11 (RLS licences) et 04 (RLS commandes) changent des droits : une restauration doit être possible.

---

## 1. Appliquer les migrations Supabase

1. Vérifier l'état réel : `supabase migration list --linked` (ou table `supabase_migrations.schema_migrations`).
2. Appliquer **uniquement les migrations manquantes**, dans l'ordre numérique.
   Celles de la Phase 1 et du durcissement sont :
   - `09_quota_rpc.sql` — `quotas_usage`, `consume_quota_credit` (quota atomique) ;
   - `10_sandbox_instances.sql` — ownership des sandboxes E2B ;
   - `11_rls_licenses.sql` — RLS licences + RPC `activate_license_key` ;
   - `12_admin_2fa_hardening.sql` — secrets TOTP persistés, codes hachés, verrouillage ;
   - `13_webhook_events.sql` — idempotence des événements Stripe ;
   - `14_storefront.sql` — `get_public_storefront`, `consume_public_rate_limit` ;
   - `15_conversion_offers.sql` — offres de conversion ;
   - `16_store_catalog.sql` — `save_store_catalog`, `update_catalog_product_draft` ;
   - `17_store_publication.sql` — `publish_store_catalog`, `pause_store_catalog` ;
   - `18_early_access_waitlist.sql` — `waitlist_entries`, `early_access_purchases`,
     `join_waitlist`, `get_early_access_status`, `grant_early_access`,
     `issue_payment_license`. Idempotente et désormais incluse dans
     `00_SETUP_ALL.sql` pour un projet vierge ; sur une base déjà migrée,
     s'applique via `supabase db push` ;
    - `19_*` — migrations complémentaires présentes dans le dépôt ;
    - `20_security_hardening.sql` — secrets 2FA déplacés dans `admin_2fa_state`,
      preuve TOTP de 15 min, RPC admin protégées ;
    - `21_admin_license_rpc.sql` — génération/révocation des licences côté base
      (`admin_generate_license_key` / `admin_revoke_license_key`), validations
      `invalid_plan` / `invalid_price` / `license_not_found` ;
    - `22_tenant_hardening.sql` — RLS owner-scoped, `consume_admin_proof()`
      (preuve consommée), rôles et garde-fous de 20 restaurés,
      `can_access_team_invite(text)` protégé par `CASE`, grants `anon` minimaux
      réaccordés. **Doit rester la dernière migration appliquée.**
3. `supabase db push` (ou collage SQL dans l'éditeur Supabase avec droits Owner si le CLI n'a pas accès au pooler). La Management API canonique renvoie `403 — account does not have the necessary privileges` : utiliser l'éditeur SQL.
4. **Ne pas rejouer** `00_schema_complete.sql` ni `01_app_compat.sql` sur le live sans
   rejouer ensuite `20` → `21` → `22` : ces fichiers réaccordent des grants `anon`
   larges et des policies permissives (`license_keys`, `orders`, `coupons`,
   `reviews`, `is_admin()`). Le script complet
   `supabase/setup/00_SETUP_ALL.sql` contient désormais 21 puis 22 **en dernier** :
   il est adapté à un **projet vierge**, pas à une base déjà migrée.

---

## 2. Vérifier RLS et les grants

À exécuter dans l'éditeur SQL Supabase après application :

```sql
-- Aucune politique ne doit autoriser anon à lire/écrire license_keys.
select tablename, policyname, permissive, roles, cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('license_keys','profiles','quotas_usage','sandbox_instances','storefront_rate_limit')
order by tablename, policyname;

-- Ces deux valeurs doivent être false.
select
  has_table_privilege('anon', 'public.license_keys', 'SELECT') as anon_reads_licenses,
  has_table_privilege('authenticated', 'public.license_keys', 'UPDATE') as auth_updates_licenses;

-- Les RPC attendues doivent exister et être security definer (prosecdef = true).
select p.proname, p.prosecdef
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'activate_license_key','consume_quota_credit','consume_public_rate_limit',
    'get_public_storefront','is_admin'
  );
```

Attendu : `anon_reads_licenses = false`, `auth_updates_licenses = false`,
toutes les RPC listées présentes avec `prosecdef = true`.
`consume_public_rate_limit` ne doit être exécutable que par `service_role` :
`get_public_storefront` reste publique (repli front de la vitrine).

Contrôles supplémentaires après 20/21/22 (jeu complet et interprétation dans
`SUPABASE_SETUP.md` § 6) :

```sql
-- is_admin() révoqué à anon ; lectures anonymes légitimes conservées.
select
  has_function_privilege('anon', 'public.is_admin()', 'EXECUTE') as anon_is_admin,
  has_function_privilege('anon', 'public.get_public_storefront(text)', 'EXECUTE') as anon_storefront,
  has_function_privilege('anon', 'public.join_waitlist(text)', 'EXECUTE') as anon_waitlist,
  has_table_privilege('anon', 'public.site_settings', 'SELECT') as anon_settings,
  has_column_privilege('anon', 'public.coupons', 'code', 'SELECT') as anon_coupons;
-- Attendu : false, true, true, true, true.

-- Aucune policy 'anon' ne doit appeler is_admin().
select tablename, policyname
from pg_policies
where schemaname = 'public'
  and 'anon' = any(roles)
  and (qual ilike '%is_admin%' or with_check ilike '%is_admin%');
-- Attendu : 0 ligne.

-- RPC admin : signatures 21 conservées, preuve TOTP consommée.
select p.proname,
       pg_get_function_result(p.oid) as returns,
       p.prosecdef,
       p.prosrc like '%consume_admin_proof%' as consumes_proof
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'admin_set_user_role', 'admin_generate_license_key',
    'admin_revoke_license_key', 'consume_admin_proof'
  )
order by 1;
-- Attendu (ordre alphabétique) : public.license_keys /
-- public.license_keys / void / void ; prosecdef = true pour les quatre,
-- consumes_proof = true pour les trois RPC admin.

-- Preuve 2FA consommée en une seule instruction (pas de lecture préalable).
select p.prosrc like '%update public.admin_2fa_state%' as conditional_update,
       p.prosrc like '%has_recent_admin_proof%' as separate_read,
       p.prosrc like '%if not found%' as found_guard
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'consume_admin_proof';
-- Attendu : true / false / true.

-- Parrainages : le navigateur ne peut que lire ; l'argent est écrit côté serveur.
select has_table_privilege('authenticated', 'public.referrals', 'SELECT') as can_read,
       has_table_privilege('authenticated', 'public.referrals', 'INSERT') as can_insert,
       has_table_privilege('authenticated', 'public.referrals', 'UPDATE') as can_update,
       has_table_privilege('authenticated', 'public.referrals', 'DELETE') as can_delete;
-- Attendu : true / false / false / false.

select cmd, policyname from pg_policies
where schemaname = 'public' and tablename = 'referrals'
  and 'authenticated' = any(roles) order by 1, 2;
-- Attendu : une seule ligne, cmd = SELECT.
```

### 2.1 Contrôle de concurrence de la preuve 2FA (à faire en live)

La consommation atomique est vérifiée avec deux appels RPC simultanés,
authentifiés comme le même admin et après une `verify-totp` récente :

1. appeler `verify-totp` une seule fois via `admin-2fa-secure` ;
2. émettre **deux** appels HTTP concurrents à
   `POST /rest/v1/rpc/consume_admin_proof` avec le même jeton admin (jeton non
   consigné, non partagé) ;
3. résultat attendu : exactement un `200` et un `42501 admin_2fa_required` ;
4. confirmer que `admin_verified_at` est `null` pour cet admin dans
   `public.admin_2fa_state`.

En mode `READ COMMITTED`, le second `UPDATE` attend le verrou de la première
transaction, réévalue `admin_verified_at > now() - interval '15 minutes'`, ne
trouve plus de ligne et échoue. Si les deux appels réussissent, la migration 22
n'est pas appliquée ou a été remplacée par une version antérieure.

---

## 3. Définir les secrets serveur

Aucun de ces secrets ne doit exister côté navigateur (`VITE_*`).

```bash
supabase secrets set \
  OPENAI_API_KEY=... \
  RESEND_API_KEY=... \
  RAPIDAPI_KEY=... \
  VERCEL_TOKEN=... \
  E2B_API_KEY=... \
  STRIPE_SECRET_KEY=... \
  STRIPE_WEBHOOK_SECRET=... \
  STRIPE_STARTER_PRICE_ID=price_... \
  STRIPE_PRO_PRICE_ID=price_... \
  STRIPE_ENTERPRISE_PRICE_ID=price_...
```

Le plan est résolu **côté serveur** depuis les price IDs et la table `subscriptions` :
ni un `nickname`, ni une métadonnée client, ni un champ de formulaire ne peut changer un plan.

---

## 4. Déployer les Edge Functions

Fonctions à déployer : les **21 functions** déclarées dans `supabase/config.toml`.
Cette liste est la source de vérité : elle doit rester identique à celle du disque
(`supabase/functions/`) et à celle de `supabase/setup/deploy-functions.ps1`, qui
déploie l'ensemble en une passe. Les anciennes listes de 9 fonctions sont périmées.

Règle `verify_jwt` (posture durcie) :

| Fonctions | `verify_jwt` | Raison |
|---|---|---|
| 14 fonctions (dont `activate-license`, `admin-*`, `confirm-payment`, `create-payment-intent`, `send-email*`, `stripe-checkout`, `bizia-generate-*`, `builder-*`) | `true` | JWT vérifié par la passerelle Supabase, souvent en plus de `requireUser()` |
| `storefront` | `false` | visiteur anonyme, clé publishable non-JWT |
| `place-order` | `false` | acheteur anonyme, preuve de paiement vérifiée côté serveur |
| `stripe-webhook`, `stripe-webhook-secure` | `false` | signature Stripe vérifiée dans le code |
| `aliexpress-fetch` | `false` | identité vérifiée en code (`requireUser()`) |
| `conversion-suggest` | `false` | identité du marchand vérifiée en code |
| `ressel-vinted-sync` | `false` | JWT vérifié en code + CORS limité aux origines extension |

`supabase/config.toml` est **commité et durci** : les 21 entrées
(14 `true` / 7 `false`, dont `confirm-payment`) sont versionnées explicitement —
plus de « défaut CLI ».
Elles doivent être validées telles quelles lors du déploiement, sans `--no-verify-jwt`
improvisé. Pour les webhooks, la signature prime sur le JWT. Le script
`supabase/setup/deploy-functions.ps1` déploie les deux webhooks et pose
`PUBLIC_APP_URL` (avec avertissement si la valeur manque).

Les fonctions reposent sur les helpers de `supabase/functions/_shared/security.ts` :
zod sur les entrées, `requireUser()`, rate limit par utilisateur (buckets `ai`, `email`,
`aliexpress`, `vercel`, `e2b`), `service_role` réservé aux écritures serveur.

**Observation du 2026-11-25** : `supabase functions deploy place-order --yes`
échoue en `403 — account does not have the necessary privileges` (Management API).
Le déploiement a par conséquent été effectué depuis le dashboard Supabase, avec
confirmation `Successfully updated edge function`; le code déployé contient les
helpers de mode de paiement inlinés (aucun import `_shared/payment_mode.ts`).
Utiliser le dashboard pour les Edge Functions, pas la CLI.

---

## 5. Brancher Stripe

1. Dans Stripe → Développeurs → Webhooks, créer un endpoint :
   `https://cxjjvedlfalkrtmghiqr.supabase.co/functions/v1/stripe-webhook-secure`.
2. Événements à activer : `checkout.session.completed`, `checkout.session.expired`,
   `customer.subscription.updated`, `customer.subscription.deleted`.
   - `checkout.session.completed` / `.expired` sont consommés en priorité par
     `applyStorePayment()` → RPC `finish_store_checkout` (commandes boutique,
     idempotence par session). Le `checkout.session.completed` d'un achat unique
     ne crée **pas** d'abonnement : c'est attendu.
   - `payment_intent.succeeded` n'a **aucune logique métier** dans le webhook.
     S'il est transféré, il est seulement enregistré dans `public.webhook_events`
     par `record_webhook_event()` (c'est ce qui a été observé lors du Test 2 en
     local). Inutile de l'activer pour le bon fonctionnement.
   - `invoice.paid`, `invoice.payment_failed` et `customer.subscription.created`
     ne sont pas traités : ne pas les activer.
3. Copier le *signing secret* dans `STRIPE_WEBHOOK_SECRET` (étape 3).
4. **Supprimer/désactiver l'ancien endpoint** pointant vers `stripe-webhook` :
   les deux machines ont été durcies dans `b642ec3` et résolvent toutes deux le plan
   depuis les price IDs configurés côté serveur (`resolvePlanFromPriceId`, plus de
   repli `nickname`). La redirection vers `stripe-webhook-secure` reste l'étape
   canonique : elle évite de maintenir deux endpoints et garantit l'idempotence via
   la table dédiée.
5. Tester avec « Envoyer un événement de test » puis `stripe trigger checkout.session.completed`.
   Vérifier qu'une seconde livraison du même événement est ignorée (table d'idempotence 13).

**État observé le 2026-11-25** : l'endpoint live a été importé depuis le mode test
(`we_1UfUfzAxbsG4Adf3FWaYNCRA`), URL canonique, **Actif**, 4 événements exacts,
0 % d'erreur. L'ancien endpoint sandbox `we_1Uf2nsAxbsG4Adf3HqY6BUm0` est
**Désactivé**. Le secret Supabase `STRIPE_WEBHOOK_SECRET` a été aligné sur la
clé de signature de la destination live et vérifié par comparaison SHA-256
(`match: true`). Aucune valeur de secret n'est consignée ici. Reste à envoyer un
événement signé en production et à vérifier l'idempotence dans `webhook_events`.

---

## 6. Front, build et en-têtes

Variables publiques autorisées (`.env` local, injectées au build) :

```text
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<clé publishable>
VITE_MOCK_MODE=false
VITE_STRIPE_PUBLISHABLE_KEY=pk_...
VITE_CSP_* (voir scripts/build-csp.mjs)
```

**Stripe.js est obligatoire dans deux directives** : `VITE_CSP_SCRIPT` **et**
`VITE_CSP_FRAME` doivent toutes deux contenir `https://js.stripe.com`. Sinon le
navigateur refuse de charger Stripe.js (« violates the following Content Security
Policy directive ») et le bouton de paiement reste inactif. Aucune origine ne doit
être codée en dur dans `index.html` ni `scripts/build-csp.mjs`.

- Aucune clé secrète ne doit rester sous `VITE_` : les cinq clés exposées
  (`VITE_OPENAI_API_KEY`, `VITE_RESEND_API_KEY`, `VITE_RAPIDAPI_KEY`,
  `VITE_VERCEL_TOKEN`, `VITE_E2B_API_KEY`) doivent être **supprimées** du front.
- `VITE_STRIPE_*_PRICE_ID` servent encore au panier/checkout (`src/lib/stripe.ts`) ;
  ils ne déterminent **pas** le plan enregistré.
- Après chaque changement d'environnement : régénérer puis reconstruire. `vercel.json`,
  `netlify.toml` et `public/_headers` sont des fichiers générés de repli ; O2Switch
  ne les sert pas (voir § 8 et § 12.1).
  `node scripts/generate-security-headers.mjs --write`. Les fichiers générés restent
  versionnés pour une bascule éventuelle, mais ne sont pas une source de vérité
  sur O2Switch.
- Validation : `npm test -- --run` puis `npm run build`. Vérifier dans `dist/index.html`
  que la CSP contient `https://js.stripe.com` dans `script-src` **et** `frame-src`,
  ni origine codée en dur ni `'unsafe-inline'` dans `script-src`.

---

## 7. Révoquer les secrets exposés

À faire **après** avoir vérifié que les nouvelles fonctions utilisent bien les secrets serveur :

1. OpenAI : révoquer la clé `sk-...` et en créer une nouvelle → `OPENAI_API_KEY`.
2. Resend : révoquer le `re_...` → `RESEND_API_KEY`.
3. RapidAPI : régénérer la clé → `RAPIDAPI_KEY`.
4. Vercel : révoquer le token → `VERCEL_TOKEN`.
5. E2B : révoquer la clé → `E2B_API_KEY`.

Les anciennes valeurs sont présentes dans l'historique du dépôt et/ou l'ancien bundle :
une rotation est obligatoire, supprimer la ligne du `.env` ne suffit pas.

---

## 8. Publication du front et DNS (O2Switch)

Le front est hébergé chez **O2Switch**, et le DNS reste également chez O2Switch
(les enregistrements de `rdap.nic.fr` au 23/11/2026 donnent comme registrar
SCALEWAY/BookMyName et comme nameservers `ns1.o2switch.net` /
`ns2.o2switch.net`). Cette section remplace l'ancien schéma « DNS O2Switch +
front Vercel », qui n'est plus d'actualité.

### 8.1 Publier le build

Les variables `VITE_*` sont injectées **au build**, pas au runtime : il n'y a donc
aucune variable à poser dans un dashboard d'hébergement. La procédure est :

1. Vérifier le `.env` local (valeurs publiques uniquement, § 12.1).
2. `npm run build`.
3. Uploader **tout le contenu de `dist/`** dans le dossier web du domaine
   (`public_html` ou le dossier affiché par O2Switch pour `bizfactory.fr`).
4. `public/.htaccess` est copié dans `dist/` : il active le fallback React Router
   (toutes les routes → `index.html`) et pose les en-têtes indépendants de
   l'environnement. **Ne pas y ajouter de CSP** : la meta CSP env-driven de
   `index.html` est la seule source de vérité.

Contrôle après upload : `curl -I https://bizfactory.fr` doit montrer les en-têtes
de sécurité, et `/license-activation` (route profonde) doit retourner l'app, pas
une 404 Apache.

### 8.2 Pointage DNS

À saisir dans le dashboard DNS O2Switch **en recopiant les valeurs exactes
affichées par l'hébergement** (aucune valeur n'est inventée ici) :

| Type | Nom | Valeur |
|---|---|---|
| `A` | `@` | IP du serveur O2Switch affichée dans l'hébergement |
| `CNAME` | `www` | cible affichée par O2Switch (ou `@` si l'interface l'accepte) |

Les anciens enregistrements `*` et `NS _acme-challenge` propres à Vercel ne sont
pas nécessaires ici : le certificat est géré par O2Switch. Activer le HTTPS
depuis le dashboard O2Switch une fois le domaine pointé.

**Domaine canonique : `bizfactory.fr`** (avec `www.bizfactory.fr` en alias). Aucun
domaine n'est codé en dur dans l'application : il est lu via `VITE_ROOT_DOMAIN` /
`ROOT_DOMAIN` (source unique). L'ancien domaine `.ai` ne doit plus être utilisé.
Vérifier après propagation que `https://bizfactory.fr` **et**
`https://www.bizfactory.fr` répondent, avec un certificat HTTPS valide.

---

## 9. Contrôles de mise en production

- [ ] Migrations 09-22 appliquées dans l'ordre, **22 en dernier** ; requêtes SQL de
      l'étape 2 et du § 6 de `SUPABASE_SETUP.md` conformes.
- [ ] Preuve TOTP consommée par les trois RPC admin ; rôles `user`/`admin`/`free`/
      `starter`/`pro`/`enterprise` et garde-fous `cannot_downgrade_self`,
      `user_not_found`, `invalid_role`, `invalid_plan`, `invalid_price`,
      `license_not_found` vérifiés.
- [ ] Accès anonymes conservés après 22 : `site_settings`, `packs`,
      `conversion_offers`, coupons actifs, avis approuvés, `tickets` (insert),
      `get_public_storefront`, `join_waitlist`.
- [ ] Limites résiduelles arbitrées (§ 7 de `SUPABASE_SETUP.md`) :
      `stores.password`, `products.cost_price`, `webhook_logs`.
- [ ] Secrets serveur définis ; plus aucun secret dans le bundle (`git grep -E 'sk-|re_|sb_secret_'`).
- [ ] Ancien endpoint Stripe supprimé, webhook signé testé, idempotence vérifiée.
- [ ] `npm run build` et `npm test -- --run` verts.
- [ ] En-têtes régénérés après changement d'environnement.
- [ ] Anciennes clés révoquées chez les 5 fournisseurs.
- [ ] Vitrine publique testée : `POST /functions/v1/storefront` avec un sous-domaine valide
      → `200` (ou `404` si boutique absente), jamais `500` ; 61ᵉ requête/min → `429`.
- [ ] Activation licence invalide → message générique, aucune écriture client.

### Retour arrière

- Fonctions : redéployer la version précédente (`supabase functions deploy <nom>` depuis le commit antérieur).
- Migrations : restaurer le dump de l'étape 0 ; ne pas tenter un `down` manuel partiel sur le RLS.
- Stripe : réactiver l'ancien endpoint uniquement en mode test, jamais en production.

---

## 10. Dette connue hors périmètre Phase 1

- `src/lib/api/client.ts`, `src/lib/builder/ai.ts` et `src/lib/data/helpers.ts` utilisent
  encore `VITE_BACKEND_URL`/`VITE_API_URL` : migration à prévoir (la vitrine publique, elle,
  est passée à l'Edge Function `storefront`).
- `useGenerateLicenseKey()` appelait `admin_generate_license_key` : la génération
  `BF-XXXXXX-XXXXXX-XXXXXX` est désormais faite côté base par la migration 21,
  avec hasard serveur et preuve TOTP consommée (22). Aucun `Math.random()` côté
  navigateur ne subsiste dans ce flux.
- Correctif live non appliqué : `orders.seller_fees` n'existe pas en base ; un fallback
  `selectPaidOrders()` évite l'erreur mais la colonne doit être ajoutée ou le champ retiré.
- `config.toml` est validé et durci (21 entrées, 14 `true` / 7 `false`, dont
  `confirm-payment`) ; aucune modification locale n'est à récupérer.

---

## 11. Résumé action / impact / vérification (sans secret)

Table de contrôle pour la mise en production. Aucune valeur secrète n'apparaît ici :
les secrets sont renseignés dans le Dashboard Supabase ou la CLI locale, jamais dans le dépôt.

| Action | Impact | Vérification (sans secret) |
|---|---|---|
| Appliquer les migrations Supabase 09–19 | Crée les RPC atomiques (`activate_license_key`, `activate_pack_key`, `consume_quota_credit`, `record_webhook_event`, `sync_stripe_subscription`, `reserve_store_checkout`, `finish_store_checkout`, `grant_early_access`, `issue_payment_license`, `join_waitlist`) et durcit le RLS licences/commandes | `supabase migration list --linked` ne montre aucun écart ; requêtes `pg_policies` de l'étape 2 conformes ; plus d'erreur `PGRST202`/`PGRST205` |
| Appliquer 20 → 21 → 22, **22 en dernier** | Preuve TOTP consommée par les RPC admin, génération/révocation des licences côté base, RLS owner-scoped, `is_admin()` retiré à `anon` ; lectures publiques conservées | Requêtes de l'étape 2 et du § 6 de `SUPABASE_SETUP.md` conformes : `anon_is_admin = false`, `anon_storefront/waitlist/settings/coupons = true`, 0 policy `anon` appelant `is_admin()`, signatures et garde-fous RPC présents |
| Déployer les Edge Functions durcies, y compris `confirm-payment` et les deux webhooks via `deploy-functions.ps1` | Remplace les versions antérieures ; applique la posture 14 `true` / 7 `false` | Chaque fonction répond (pas de `404`) ; `verify_jwt` lu dans `config.toml` ; `POST /functions/v1/storefront` → `200`/`404`, jamais `500` |
| Définir les price IDs Stripe côté serveur (`STRIPE_*_PRICE_ID`) | Permet la résolution du plan par `resolvePlanFromPriceId()`, sans repli `nickname` | Les IDs de prix correspondent aux plans de `STRIPE_PLANS` ; aucun montant n'est accepté depuis le navigateur |
| Brancher le webhook signé `stripe-webhook-secure` | Plan et abonnement écrits de façon idempotente depuis un événement authentifié | Événement de test → `200`, seconde livraison ignorée (table d'idempotence 13) ; ancien endpoint désactivé |
| Poser `PUBLIC_APP_URL` dans les secrets Supabase | Débloque `place-order` / `stripe-checkout` (sinon `503 app_url_missing`) | Un checkout de test renvoie une URL `https` valide ; aucune origine fabriquée dans le code |

---

## 12. Go-live — check-list opérationnelle (aucun secret ici)

Liste à suivre le jour J. Elle ne contient que des valeurs **publiques** et des
**noms** de variables : aucune clé, aucun mot de passe, aucun code 2FA.

### 12.1 Variables publiques à vérifier dans le `.env` local (injectées au build)

```text
VITE_MOCK_MODE=false
VITE_ROOT_DOMAIN=bizfactory.fr
VITE_SUPABASE_URL=https://cxjjvedlfalkrtmghiqr.supabase.co
VITE_SUPABASE_ANON_KEY=<clé publishable à copier depuis le Dashboard Supabase>
VITE_STRIPE_PUBLISHABLE_KEY=pk_...
VITE_CSP_SCRIPT="https://challenges.cloudflare.com https://js.stripe.com"
VITE_CSP_FRAME="https://challenges.cloudflare.com https://js.stripe.com"
```

`https://js.stripe.com` doit figurer dans **les deux** directives (script **et**
frame), sinon Stripe.js est bloqué et le bouton de paiement reste inactif. Si
Turnstile n'est pas utilisé, `https://challenges.cloudflare.com` peut être omis.
Se référer à `.env.example` pour la liste complète.

**Piège corrigé localement :** `vercel.json`, `netlify.toml` et `public/_headers`
sont des fichiers **générés**. Leurs CSP étaient périmées (sans `js.stripe.com`)
et, si elles sont servies par l'hébergeur, un en-tête CSP périmé *écrase* la meta
CSP de `index.html` et bloque Stripe.js malgré des variables d'environnement
correctes. Ils ont été régénérés avec
`node scripts/generate-security-headers.mjs --write`, et un test de
non-régression (`src/test/csp.test.ts`) vérifie désormais les deux directives
dans les trois fichiers, ainsi que la CSP de `dist/index.html` et l'absence de CSP dans `dist/.htaccess`. **Après tout changement de `VITE_CSP_*`, régénérer puis remettre `dist/` en ligne.**


**O2Switch est l'hébergement retenu** : un seul mécanisme y est actif pour la CSP,
à savoir la meta CSP env-driven de `index.html`. `public/.htaccess` ne pose volontairement aucun en-tête CSP ; deux sources désynchronisées feraient échouer le paiement.


Les variables `VITE_E2E_*` sont **réservées au laboratoire local** : ne jamais
les définir sur l'hébergeur de production.

### 12.2 DNS et HTTPS

État observé le 23/11/2026 via `rdap.nic.fr` : domaine enregistré le jour même,
registrar **SCALEWAY / BookMyName**, contact technique **O2SWITCH**, serveurs de
noms délégués `ns1.o2switch.net` et `ns2.o2switch.net`. Le domaine ne résout
encore nulle part (`nslookup bizfactory.fr 8.8.8.8` → `Server failed`) : la zone
n'est pas encore publiée. Les enregistrements se saisissent donc **dans la zone
DNS O2Switch**, pas chez le registrar, sauf décision de changer de nameservers.

- [ ] `A` `@` et `CNAME` `www` pointent vers l'hébergeur (valeurs lues dans son dashboard).
- [ ] `https://bizfactory.fr` répond.
- [ ] `https://www.bizfactory.fr` répond (même site, pas une page d'erreur).
- [ ] Certificat HTTPS valide sur les deux noms.
- [ ] Aucune occurrence de l'ancien domaine `.ai` dans la configuration.

### 12.3 Rotation des cinq secrets exposés

À faire **en dernier**, une fois les nouvelles clés créées et posées côté serveur.
Les anciennes valeurs restent valables chez le fournisseur tant qu'elles n'ont pas
été révoquées : supprimer une ligne du `.env` ne suffit pas.

| Fournisseur | Où révoquer | Nouvelle variable serveur |
|---|---|---|
| OpenAI | `platform.openai.com/api-keys` | `OPENAI_API_KEY` |
| Resend | `resend.com/api-keys` | `RESEND_API_KEY` (+ `FROM_EMAIL`) |
| RapidAPI | Dashboard → API Keys | `RAPIDAPI_KEY` |
| Vercel | `vercel.com/account/tokens` | `VERCEL_TOKEN` |
| E2B | Dashboard → API Keys | `E2B_API_KEY` |

Pour chacune : révoquer l'ancienne clé → créer la nouvelle → la poser avec
`supabase secrets set NOM=...` **depuis la CLI locale** (jamais dans le chat, jamais
dans un fichier du dépôt) → redéployer les functions concernées → vérifier qu'une
action réelle fonctionne (envoi d'e-mail, génération IA, etc.).

### 12.4 Contrôles après déploiement

Commandes à lancer en local depuis le dépôt :

```bash
npx tsc -b --pretty false
npm run lint
npm test -- --run
npm run build
git grep -n -E 'bizfactory\.ai|sk_live_|sb_secret_|whsec_[A-Za-z0-9]{8,}' -- src supabase scripts .env.example
```

Exécuter ensuite dans l'éditeur SQL **`docs/LIVE_SECURITY_CHECK.sql` en entier**
: c'est le contrôle consolidé des migrations 09 → 22, des grants, des RPC
`security definer`, de la consommation atomique de la preuve 2FA et du régime
lecture seule des parrainages. Chaque ligne doit afficher `ok = true` et
`verdict = PASS`. Le détail et l'interprétation restent dans le § 2 (dont
20/21/22) et le § 6 de `SUPABASE_SETUP.md` : 22 doit être la dernière migration
appliquée, aucune policy `anon` ne doit appeler `is_admin()`, et les lectures
anonymes nécessaires au checkout doivent rester possibles. Le contrôle de
concurrence HTTP de la preuve 2FA (§ 2.1) complète ce script : un SQL correct
ne prouve pas à lui seul le comportement sous deux appels simultanés.

La dernière commande ne doit rien renvoyer de sensible (seuls des noms de
variables ou des placeholders sont tolérés). Les assertions négatives de
`src/test/storeOrder.test.ts` et `src/test/storePublication.test.ts` sont
attendues : elles interdisent justement le retour de l'ancien domaine.

Vérifications HTTP à faire sur le site déployé :

- [ ] La page charge et les en-têtes CSP contiennent `js.stripe.com` dans
      `script-src` **et** `frame-src`.
- [ ] `POST /functions/v1/storefront` avec un sous-domaine valide → `200`,
      ou `404` si boutique absente — jamais `500`.
- [ ] Une activation de licence invalide renvoie un message générique, sans
      aucune écriture côté navigateur.
- [ ] Le bouton de paiement est cliquable (preuve que Stripe.js est chargé).

### 12.5 Premier paiement réel

Le helper `VITE_E2E_*` **ne doit jamais** être lancé contre le projet canonique :
il crée des boutiques et des commandes de test. Le premier paiement réel est une
commande client normale, vérifiée avec les mêmes critères que le Test 2 :
**une seule** commande, bon montant, `payment_status='paid'`, stock −1. Le webhook
signé doit avoir été reçu (`public.webhook_events`) et un second envoi du même
événement doit être ignoré.

Checklist avant d'accepter le premier encaissement live :

- [ ] `PUBLIC_APP_URL=https://bizfactory.fr` dans les secrets Supabase (vérifié
      le 2026-11-25 par empreinte SHA-256 ; l'ancienne valeur pointait vers
      `http://localhost:5173`).
- [x] `STRIPE_SECRET_KEY` commence par `sk_live_…` : clé live renouvelée le
      2026-11-25 et posée dans Supabase. Preuve par sonde `place-order` (`receipt`)
      avec sessions fictives : `cs_live_…` passe le filtre de mode et `cs_test_…`
      est refusé `409 payment_mode`. Aucune valeur de clé n'est consignée ici.
- [x] La clé publique injectée au build commence par `pk_live_…` : le chunk lazy
      `stripe-CPRrDucQ.js` est servi en `200`, contient un `pk_live_` dont
      l'empreinte SHA-256 tronquée (`c0f629de2f5d`) est identique à celle de
      `.env` (vérifié le 2026-11-26). Il n'apparaît pas dans `index.html` parce
      qu'il est chargé via le graphe de modules, pas par une balise `script`
      directe : l'analyse des seuls assets référencés par `index.html` donnait
      un faux négatif.
- [ ] Les trois `STRIPE_*_PRICE_ID` côté serveur correspondent à des prix live :
      ils sont lus par `Deno.env` dans `stripe-checkout` et validés en liste
      blanche par `resolvePlanFromPriceId`. Leur absence du bundle frontend est
      attendue et conforme (aucun price ID n'est envoyé par le navigateur).
      Les empreintes SHA-256 tronquées relevées dans les secrets Supabase
      (`88b2d445af09`, `7616735dc136`, `fc6789d11680`) correspondent exactement
      aux trois IDs live du catalogue (vérifié le 2026-11-26, valeurs non
      consignées). Confirmation visuelle des montants/récurrence dans le dashboard
      Stripe encore en attente d'une session connectée.
- [ ] Le Tableau de bord Stripe affiche le paiement en `livemode=true`, montant
      et devise égaux à la commande. L'architecture actuelle encaisse sur le
      **compte plateforme BizFactory** : aucun compte connecté (`acct_…`), aucun
      `transfer_data` ni `on_behalf_of` n'est câblé dans `place-order` ni dans le
      webhook, et `stores` ne porte pas de colonne de compte Stripe. La preuve
      attendue est donc : (1) le compte bancaire de destination des versements
      du compte plateforme, vérifié dans le dashboard Stripe par nom/empreinte
      sans consigner d'identifiant complet ; (2) le rattachement de la boutique
      à son propriétaire via `stores.user_id` → `profiles.id`. Sans ces deux
      confirmations, aucun encaissement live.
- [ ] `public.orders` contient exactement une ligne `payment_status='paid'`,
      `conversion_session_id` correspondant à la session `cs_live_…`, stock
      décrémenté une seule fois.
- [ ] Le reçu via `action: "receipt"` est renvoyé seulement après relecture de
      la session auprès de Stripe (`payment_status='paid'`, `livemode=true`) ;
      une URL de checkout seule n'est jamais acceptée comme preuve.
- [x] Le webhook `stripe-webhook-secure` est enregistré en mode **live**
      (`we_1UfUfzAxbsG4Adf3FWaYNCRA`, Actif, 4 événements, 0 % d'erreur) et
      l'ancien endpoint sandbox est désactivé (2026-11-25).
- [x] Le bon signing secret de la destination live est posé dans
      `STRIPE_WEBHOOK_SECRET` (comparaison SHA-256 `match: true` le 2026-11-25,
      valeur non consignée).
- [ ] Un `checkout.session.completed` signé a été reçu en production, l'idempotence
      est vérifiée dans `public.webhook_events`, et aucun événement n'est resté
      en erreur.

Tant que ces six points ne sont pas vérifiés sur le projet canonique, aucun
paiement réel ne doit être encaissé : le mode démonstration ou la Stripe Test
restent les seuls parcours autorisés.

### 12.6 Retour arrière

- Functions : redéployer la version du commit précédent.
- Base : restaurer le dump fait en § 0 (ne pas tenter un `down` partiel du RLS).
- Stripe : désactiver le nouveau endpoint webhook ; ne jamais réactiver l'ancien
  endpoint qu'en mode test.

### 12.7 Preuve d'envoi waitlist (2026-11-25)

**Cause du 502** : le secret Supabase `RESEND_API_KEY` contenait une clé
ancienne/inactive. Les journaux `waitlist-welcome` affichaient seulement
`[waitlist-welcome] Resend error 403`, et la fonction répondait
`502 {"error":{"code":"email_unavailable","message":"Envoi indisponible"}}`.
Aucune valeur de clé n'a été lue ni consignée dans le chat ou le dépôt.

**Correction** : une nouvelle clé Resend « Full access » nommée
`BizFactory Production Sending` a été créée et posée dans le secret Supabase
`RESEND_API_KEY` via le tableau de bord (aucune valeur affichée). L'ancienne clé
`Onboarding` a ensuite été supprimée dans Resend, ce qui achève la rotation de
ce secret. Le secret `FROM_EMAIL` était alors `BizFactory <onboarding@resend.dev>`
(expéditeur de test) ; il a depuis été remplacé par un expéditeur `@bizfactory.fr`
une fois le domaine vérifié — voir § 12.10.

**Preuve** :

- Une ligne de test a été insérée dans `public.waitlist_entries` via l'éditeur
  SQL, puis deux appels `POST /functions/v1/waitlist-welcome` ont renvoyé
  `200 {"success":true}`.
- Les journaux de la fonction montrent deux appels `200` après correction,
  sans nouvelle erreur Resend.
- Les journaux Resend montrent **une seule** requête `POST /emails` en statut
  `200` pour ces deux appels : la clé d'idempotence `bf-waitlist-<sha256(email)>`
  a bien évité le second envoi.
- Les sorties de journaux consultées ont été filtrées : aucun destinataire, IP
  ou secret n'apparaît dans la documentation ni dans les comptes rendus.

Ce point est considéré prouvé ; la vérification d'un domaine d'envoi propre
reste un chantier externe distinct.

### 12.8 Redéploiement des functions e-mail et webhook (2026-11-25)

L'éditeur Supabase n'accepte pas les imports relative `../_shared/…`. Les quatre
functions ont donc été regroupées en fichiers `index.ts` autonomes, avec les
helpers nécessaires inlinés (aucun import relatif restant). Contrôle statique :
`shared_imports=0` pour les quatre fichiers, `syntax_errors=0` après transpilation
TypeScript. Aucun Deno local n'est disponible : la validation locale s'arrête à
la syntaxe, la preuve d'exécution est apportée par les sondes HTTP ci-dessous.

Déploiement via le tableau de bord / Management API (la CLI reste refusée en
`403 — account does not have the necessary privileges`) :

| Fonction | Statut | Version | `verify_jwt` | Empreinte `ezbr_sha256` |
|----------|--------|---------|--------------|-------------------------|
| `send-email-secure` | `ACTIVE` | 10 | `true` | `e149c1d87b998b8f7c4e5b40c545172f7323e84e742191cfcc8df92c8bb1a6de` |
| `send-email` | `ACTIVE` | 15 | `true` | `e149c1d87b998b8f7c4e5b40c545172f7323e84e742191cfcc8df92c8bb1a6de` |
| `stripe-webhook-secure` | `ACTIVE` | 10 | `false` | `3559fb7aa8abae5eaf8124a209d84f0319e44cbbb1a0f0dcd0d77fc91cf4fd03` |
| `stripe-webhook` | `ACTIVE` | 15 | `false` | `3559fb7aa8abae5eaf8124a209d84f0319e44cbbb1a0f0dcd0d77fc91cf4fd03` |

Les deux alias partagent la même empreinte parce qu'ils reçoivent le même code
autonome ; seuls le slug et `verify_jwt` diffèrent selon le rôle attendu.

Sondes négatives sur les endpoints publics (sans secret affiché) :

- `POST /functions/v1/send-email-secure` sans JWT → `401` ;
- `POST /functions/v1/send-email` sans JWT → `401` ;
- `POST /functions/v1/send-email-secure` avec `apikey` mais sans JWT → `401
  {"error":{"code":"unauthorized"}}` (même résultat pour `send-email`) ;
- `POST /functions/v1/stripe-webhook-secure` sans `stripe-signature` → `400
  {"error":{"code":"invalid_signature"}}` ;
- `POST /functions/v1/stripe-webhook` sans `stripe-signature` → `400
  {"error":{"code":"invalid_signature"}}`.

Ces sondes prouvent que l'authentification et la vérification de signature sont
actives en production. Elles ne prouvent pas encore la réception d'un événement
Stripe signé ni l'envoi effectif des e-mails applicatifs : ces points restent
ouverts séparément. Aucun jeton de tableau de bord, ni `apikey`, ni destinataire
n'a été consigné.

### 12.9 Confirmation d'e-mail et preuve du guard `email_confirmed` (2026-11-25)

**Configuration Auth vérifiée via Management API** : `disable_signup=false`,
`external_email_enabled=true`, `mailer_autoconfirm=false`. Le sujet de
confirmation reste celui de Supabase par défaut (26 caractères) et
`mailer_templates_custom_contents.MAILER_TEMPLATES_CONFIRMATION_CONTENT=false` :
la confirmation est réellement exigée, sans template personnalisé actif.

Les cinq templates locaux de `docs/SUPABASE_AUTH_EMAIL_TEMPLATES.md` restent la
source de vérité, mais ne peuvent pas être appliqués sur le projet actuel : le
dashboard affiche « Set up custom SMTP to edit templates » (bouton `Source`
désactivé) et le `PATCH /v1/projects/…/config/auth` échoue avec
`400 — Email template modification is not available for free tier projects using
the default email provider. Please upgrade your plan or configure a custom SMTP
provider.` Ce blocage est externe au code ; aucune tentative de contournement
n'a été faite.

**Protection captcha** : un appel direct `POST /auth/v1/signup` sans captcha
renvoie `400 captcha_failed` (`captcha protection: request disallowed (no
captcha_token found)`). Les variantes `captcha_token` à la racine,
`captchaToken`, l'en-tête `x-captcha-token` et la query string échouent
également. La forme acceptée, confirmée par le client `auth-js`, est
`gotrue_meta_security: { captcha_token: <jeton Turnstile> }`. Le widget Turnstile
réel a été rendu sur `https://bizfactory.fr/login` avec une sitekey de production
(ni test ni DOMAIN), et un jeton non vide a été obtenu sans l'afficher.

**Parcours de preuve** :

1. Inscription de test avec l'alias dédié, avec le jeton Turnstile imbriqué :
   `200`, `user:false`, `session:false`, aucun `email_confirmed_at` renvoyé —
   cohérent avec `mailer_autoconfirm=false`.
2. L'e-mail « Confirm your email address » est bien arrivé (expéditeur
   `Supabase Auth`). Le lien de confirmation a été ouvert par programme sans
   affichage de l'URL ni du jeton.
3. Requête SQL sur `auth.users` pour cet alias : `email_confirmed = true`,
   `row_count = 1`. La simple visite de la page `verify-email` n'a jamais été
   comptée comme une preuve.
4. Un JWT a été obtenu par `grant_type=password` avec le même jeton Turnstile :
   `200`, `confirmed: true`. Le mot de passe, le JWT et le jeton n'ont jamais
   été affichés ni stockés dans le dépôt.
5. Premier appel `POST /functions/v1/send-email-secure` avec
   `{ "operation": "email_confirmed" }` et ce JWT : `502
   {"error":{"code":"email_unavailable","message":"Envoi indisponible"}}`.
   Les journaux Resend montrent deux `403 POST /emails` : sans domaine vérifié,
   l'expéditeur de test n'accepte que l'adresse exacte du propriétaire du compte.
   La cause est donc l'adresse de destination, pas le guard ni le template.
6. Un JWT confirmé a été obtenu pour le compte propriétaire via un lien magique
   (`200 {}`), le jeton de session étant lu dans le fragment de redirection puis
   temporairement placé dans `localStorage` du même origine, effacé immédiatement
   après l'appel. Nouvel appel avec `operation: "email_confirmed"` : **200**,
   `ok: true`, `mock: false`, sans code d'erreur.
7. Les journaux Resend montrent **exactement une** nouvelle requête `POST
   /emails` en statut `200`, et la liste des e-mails un envoi `Delivered` portant
   le sujet « BizFactory — adresse e-mail confirmée ». Les deux `403` précédents
   restent datés et distincts.

**Portée de la preuve** : `requireUser()` lit bien `email_confirmed_at` depuis
`supabase.auth.getUser(token)`, `send-email-secure` transmet
`emailConfirmed: Boolean(emailConfirmedAt)`, et `selectEmailTemplate()` refuse
`sign_up_welcome` / `email_confirmed` sans preuve positive (`403
email_not_verified`). Le chemin positif est donc prouvé en production. Ces deux
opérations restent définies dans `src/lib/email.ts` ; leur câblage applicatif est
désormais réalisé et prouvé au § 12.11.

### 12.10 Domaine d'envoi propre vérifié et expiration de l'expéditeur de test (2026-11-25)

**DNS (aucune valeur secrète consignée)** : les trois enregistrements demandés
par Resend ont été posés dans l'éditeur de zone cPanel/o2switch de
`bizfactory.fr` : `resend._domainkey` (TXT DKIM), `rsend` →
`rsend-euw1.forge.rmta.net` (CNAME) et `send` → `send.forge.rmta.net` (CNAME),
tous en TTL `14400`. Le serveur autoritatif `ns1.o2switch.net` répond `3/3`, et
la valeur DKIM interrogée sur l'autorité a le **même SHA-256** que celle
attendue par le dashboard Resend (préfixe d'empreinte `3a35c2165192…`, longueur
218), sans jamais afficher la clé. Les enregistrements SPF racine, MX
`mail.bizfactory.fr` et `_dmarc` existants n'ont pas été modifiés. Le quatrième
enregistrement MX proposé par Resend (réception) n'a volontairement pas été
ajouté : il entrerait en conflit avec le MX existant et n'est pas nécessaire à
l'envoi.

**Vérification Resend** : `STATUS Verified`, `RESEND FORGE Ready`, avec les
événements `DNS verified` puis `Domain verified` dans le dashboard du domaine
`1738c114-dacd-4a45-a57e-28fbb8fbc3ed` (région Ireland / eu-west-1).

**Rotation de l'expéditeur** : le secret Supabase `FROM_EMAIL` a été remplacé
par `BizFactory <onboarding@bizfactory.fr>` via la Management API (réponse `201`).
Le dashboard n'expose que l'empreinte : le digest SHA-256 affiché correspond
exactement à la valeur attendue (préfixe `5ffbc0524f5b…`), et non plus à celui
de l'ancien expéditeur `onboarding@resend.dev` (préfixe `86a99fe1ccf7…`).
Aucune valeur ni jeton n'a été affiché ni stocké dans le dépôt.

**Preuve d'envoi réel** : un appel `POST
/functions/v1/waitlist-welcome` pour une adresse réellement présente dans
`waitlist_entries` a renvoyé `200 {"success":true}` (destinataire validé côté
serveur, jamais un champ libre accepté). Les journaux Resend montrent une
nouvelle requête `POST /emails` en statut `200` datée « just now ». Le détail de
l'e-mail confirme `FROM BizFactory <onboarding@bizfactory.fr>`, le sujet
« Bienvenue dans la liste d'attente BizFactory », et les événements `Sent` puis
`Delivered`. Les anciens `403` liés à l'expéditeur de test restent datés et
distincts.

Ce point est clos avec preuve. Le câblage des e-mails applicatifs et le premier
paiement réel restent des points distincts, non clos par cette vérification.

### 12.11 Câblage des e-mails applicatifs (2026-11-25)

**Principe inchangé** : le navigateur n'envoie toujours qu'une `operation` de la
liste blanche à `send-email-secure`. Destinataire, objet et HTML restent résolus
côté serveur depuis le JWT vérifié (`requireUser()`), jamais depuis un champ de
formulaire. Le reçu de paiement (`payment_receipt`) reste une opération interne
réservée au webhook Stripe signé et n'est pas exposée au client.

**Ce qui a été câblé** :

- `requestTransactionalEmail()` dans `src/lib/email.ts` : déclenchement
  fire-and-forget, non bloquant, dont les erreurs ne sont jamais exposées à
  l'interface.
- `license_activated` dans `src/pages/LicenseActivation.tsx` : déclenché **après**
  le RPC atomique `activateLicenseKey()` réussi, dans les deux parcours
  (activation d'un compte existant et création de compte + activation). Sans
  session authentifiée, l'activation échoue et aucun e-mail n'est demandé.
- `email_confirmed` dans `src/context/AuthContext.tsx` : déclenché uniquement sur
  la **transition observée** vers `email_confirmed_at` (mémoire `confirmedUsersRef`
  par identifiant). Une session restaurée au chargement amorce cette mémoire
  **sans** envoyer d'e-mail ; il n'existe aucune route `/verify-email` et aucun
  changement de `location.pathname` ne déclenche d'envoi. Supabase est la seule
  source de `email_confirmed_at`, et `send-email-secure` revérifie
  `emailConfirmed === true` depuis le JWT avant tout appel Resend.

**Hors périmètre volontaire** : le mot de passe oublié continue d'utiliser
`supabase.auth.resetPasswordForEmail()` (e-mail natif Supabase). Aucun JWT n'est
disponible sur ce parcours public : le relais applicatif authentifié ne peut pas
être utilisé sans affaiblir le modèle de destinataire dérivé du JWT.

**Preuve locale** : `src/test/emailClientWiring.test.ts` vérifie la présence et
l'ordre des appelants (chaque assertion échouait avant ce point, où
`sendTransactionalEmail` n'avait aucun appelant), l'absence de champ libre client
et l'absence de déclencheur sur route ou sur mot de passe oublié. Résultats :
`53 fichiers, 454 passés | 1 ignoré`, `npx tsc -b` → `0`, ESLint → `0 erreur`,
build Vite → OK, `git diff --check` → OK.

**Preuve live (2026-11-26)** : après déploiement du bundle contenant les deux
déclencheurs (`email_confirmed=true`, `license_activated=true` dans les bundles
servis), un utilisateur de test auto-confirmé a été créé dans Supabase Auth et
une clé `BF-WIRING-…` a été insérée en SQL au statut `available`. La connexion
live sur `bizfactory.fr`, puis l'activation de cette clé, ont affiché
« Licence activée ! ». Le réseau du navigateur montre deux `POST
/functions/v1/send-email-secure` aboutis (`200 {"success":true}`), l'un avec
`{"operation":"email_confirmed"}`, l'autre avec
`{"operation":"license_activated"}` ; les `OPTIONS` de prévol correspondants
sont également `200`. Aucun montant, destinataire ou secret n'a été envoyé par
le navigateur : seulement l'opération de la liste blanche, le JWT Supabase
étant joint par le client officiel.

Dans Resend, les deux nouveaux messages (destinataire masqué ici) ont affiché
`FROM BizFactory <onboarding@bizfactory.fr>`, un `LOG POST /emails`, puis les
événements `Sent` et `Delivered` à « Nov 26, 12:03 AM » :

- `BizFactory — adresse e-mail confirmée` ;
- `BizFactory — licence activée`.

Les adresses de test antérieures en statut `Bounced`/`Suppressed` restent datées
et distinctes ; elles ne concernent pas cette preuve. Le point « Câblage des
e-mails applicatifs » est donc clos avec preuve. Le premier paiement réel reste
un point distinct, non clos par ce câblage.
