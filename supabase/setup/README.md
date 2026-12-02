# Configuration Supabase — à faire de votre côté

Je n'ai pas accès au projet Supabase distant (pas de token Management, pas de
mot de passe Postgres, CLI absente). Ces fichiers contiennent tout ce que vous
devez exécuter vous-même.

Projet : `cxjjvedlfalkrtmghiqr`

## Étape 1 — Clés d'API (déjà fait localement)

`.env` local contient :

```
VITE_SUPABASE_URL=https://cxjjvedlfalkrtmghiqr.supabase.co
VITE_SUPABASE_ANON_KEY=<clé publishable sb_publishable_...>
VITE_MOCK_MODE=false
```

Redémarrer `npm run dev` après modification. Ne jamais mettre la clé
`service_role` / `sb_secret_...` dans le front.

## Étape 2 — Schéma SQL

Dashboard Supabase → **SQL Editor** → coller tout le contenu de
`00_SETUP_ALL.sql` → **Run**.

Ce fichier concatène les migrations dans le bon ordre, jusqu'à la section `29` :

- `00_schema_complete.sql` (base consolidée, idempotente)
- `01_app_compat.sql` … `15_conversion_offers.sql`
- `16_store_catalog.sql` — `save_store_catalog`, `update_catalog_product_draft`
  et le journal d'idempotence `store_catalog_writes` ;
- `17_store_publication.sql` — `publish_store_catalog`, `pause_store_catalog`.
  La publication n'active **que** les produits non archivés : un produit
  `archived` reste archivé et n'apparaît pas dans la vitrine ;
- `18_early_access_waitlist.sql` — `waitlist_entries`, `early_access_purchases` et
  les RPC `join_waitlist`, `get_early_access_status`, `grant_early_access`,
  `issue_payment_license`. La liste d'attente et l'éligibilité à la remise sont
  des sources de vérité côté serveur : aucune écriture depuis le navigateur ;
- `20260519_bot_channels.sql`, `20260519_scraped_products.sql`, `20260525_store_deploy.sql`
- `19_pack_activation_rpc.sql` … `28_waitlist_email_confirmation.sql` —
  durcissements RLS, preuve 2FA admin, réglages Ressel, newsletter, suivi des
  reçus de paiement et confirmation de la liste d'attente.

Les anciennes `00001_*` … `00007_*` ne sont **pas** rejouées : elles sont déjà
fusionnées dans `00_schema_complete.sql` et déplacées dans
[`migrations/archive/`](../migrations/archive/) — deux d'entre elles portaient
le même numéro `00001`, ce qui rendait tout `supabase db push` ambigu. Le bundle
reste la seule source de vérité.

Les migrations 23 à 28 sont **incluses dans le bundle** : une installation neuve
n'a rien d'autre à exécuter. Les paragraphes suivants détaillent leur rôle et
servent de procédure de rattrapage si votre base a été créée avec une version
antérieure du bundle (appliquez alors uniquement celles qui manquent, dans
cet ordre).

[La migration 23](../migrations/23_ressel_admin_settings.sql) ajoute la
maintenance Ressel et l’export admin de la liste d’attente. La modification du
mode maintenance exige une preuve TOTP administrateur et alimente le journal
Ressel. La migration initialise la maintenance à l’arrêt.

[La migration 24](../migrations/24_bank_import_fingerprints.sql) ajoute le
dédoublonnage des imports de relevés bancaires (colonne `import_fingerprint` +
index unique partiel par propriétaire). Les migrations `23` et `24` sont
idempotentes et peuvent être rejouées sans risque.

[La migration 25](../migrations/25_scraped_products_authenticated_read.sql)
ouvre la lecture authentifiée des produits importés, et
[la migration 26](../migrations/26_newsletter.sql) crée la newsletter
(abonnés, campagnes, livraisons). Déployer ensuite les Edge Functions
`newsletter-optin` (JWT désactivé) et `newsletter-campaign` (JWT activé). Les
secrets `RESEND_API_KEY` et `FROM_EMAIL` doivent être configurés côté Supabase.
Les adresses déjà inscrites à la waitlist ne sont pas ajoutées à la newsletter :
chaque personne doit cocher la nouvelle case et confirmer son adresse par
e-mail.

[La migration 27](../migrations/27_payment_receipt_delivery.sql) suit l'état
des reçus par référence de paiement pour permettre une nouvelle tentative après
un échec d'envoi sans doubler un reçu déjà accepté. Un envoi incertain de plus
de 24 h passe en vérification manuelle ; il ne repart pas automatiquement après
la fenêtre d'idempotence de Resend. Les références de paiements antérieurs sont
aussi placées en vérification manuelle pour éviter qu'un ancien webhook renvoie
un reçu déjà reçu.

[La migration 28](../migrations/28_waitlist_email_confirmation.sql) exige la
confirmation de l'adresse sur la liste d'attente. Déployer ensuite
`waitlist-welcome` mis à jour et `waitlist-confirm` (JWT désactivé). Les
adresses déjà enregistrées ne sont pas marquées confirmées automatiquement :
leurs propriétaires peuvent saisir à nouveau leur adresse pour recevoir un
lien. L'export administrateur ne contient alors que les adresses confirmées.

[La migration 29](../migrations/29_newsletter_delivery_retry_window.sql) limite
la relance d'un envoi newsletter incertain à la fenêtre d'idempotence de 24 h.
Les anciens échecs dont l'heure du premier envoi est inconnue passent en
vérification manuelle pour éviter un doublon. L'appliquer avant de déployer
`newsletter-campaign` mis à jour.

Vérification après exécution :

```sql
select count(*) from public.site_settings;          -- >= 1
select column_name from information_schema.columns
  where table_name = 'site_settings' and column_name = 'global_feature_flags';

-- Catalogue et publication (migrations 16 et 17)
select routine_name from information_schema.routines
  where routine_schema = 'public'
    and routine_name in ('save_store_catalog', 'publish_store_catalog',
                         'pause_store_catalog', 'update_catalog_product_draft')
  order by routine_name;                             -- 4 lignes attendues
select count(*) from public.store_catalog_writes;    -- 0 au départ
```

Activer le Realtime (Dashboard → Database → Publications → `supabase_realtime`)
sur `orders` et `license_keys`.

## Étape 2bis — Activer la page bloquante liste d'attente

La configuration est stockée dans `site_settings.global_feature_flags`, sans
migration supplémentaire. Pour que la page bloque **vraiment** en production,
coller ceci dans le SQL Editor (l'interface admin permet ensuite de la régler) :

```sql
update public.site_settings
set global_feature_flags = coalesce(global_feature_flags, '{}'::jsonb) || '{
  "waitlist": {
    "featureKey": "waitlist",
    "status": "active",
    "label": "Liste d''attente",
    "description": "Page bloquante liste d''attente (accès bêta administrateur)",
    "config": {
      "enabled": true,
      "title": "BizFactory ouvre bientôt.",
      "description": "Laissez votre e-mail pour être prévenu à l''ouverture. Un accès anticipé payant est aussi disponible.",
      "targetDate": "2027-01-01T00:00",
      "betaLabel": "Accès bêta admin"
    }
  }
}'::jsonb
where id = 1;
```

Remplacer `targetDate` par la date d'ouverture souhaitée au format
`AAAA-MM-JJTHH:mm`, identique au champ de l'interface admin.
La valeur ci-dessus ouvre la bêta le **1er janvier 2027 à 00h**.
Pour désactiver sans perdre le reste de la configuration :

```sql
update public.site_settings
set global_feature_flags = jsonb_set(
  coalesce(global_feature_flags, '{}'::jsonb),
  '{waitlist,config,enabled}', 'false'::jsonb
)
where id = 1;
```

Sans cette étape, `global_feature_flags` reste `{}` et la waitlist ne s'affiche
que si elle a été activée localement dans le navigateur (cache de test).

## Étape 3 — Compte admin

Authentication → **Users → Add user** (e-mail + mot de passe de votre choix),
puis dans le SQL Editor :

```sql
update public.profiles set role = 'admin' where email = 'admin@example.com';
```

Si la ligne profil n'existe pas :

```sql
insert into public.profiles (id, email, name, role)
select id, email, 'Admin', 'admin'
from auth.users
where email = 'admin@example.com'
on conflict (id) do update set role = 'admin';
```

## Étape 4 — Edge Functions

Installer la CLI Supabase, puis :

```powershell
$env:SUPABASE_ACCESS_TOKEN = "sbp_..."
$env:RESEND_API_KEY        = "re_..."
.\supabase\setup\deploy-functions.ps1
```

Le script déploie les functions dont l'application a besoin et pose les secrets.
Le secret `RESEND_API_KEY` est indispensable : sans lui, le code de vérification
du bouton « Accès bêta admin » n'est jamais envoyé.

## Étape 5 — Stripe (quand vous voulez vendre)

- Configurer Stripe en mode test pour les essais, puis en mode production avec
  `STRIPE_SECRET_KEY`. Les tarifs récurrents sont créés côté serveur depuis le
  catalogue contrôlé ; aucun ID de prix Stripe n'est fourni par le navigateur.
- Dashboard Stripe → Webhooks → ajouter :
  `https://cxjjvedlfalkrtmghiqr.supabase.co/functions/v1/stripe-webhook-secure`
  avec `checkout.session.completed`, `checkout.session.expired`,
  `customer.subscription.updated`, `customer.subscription.deleted`.
  Ce sont les seuls événements traités par la fonction : `payment_intent.succeeded`,
  `invoice.paid`, `invoice.payment_failed` et `customer.subscription.created`
  ne sont pas gérés (ne pas les activer).
- Copier le *signing secret* dans `STRIPE_WEBHOOK_SECRET`.

## Étape 6 — Auth & redirections

- Site URL : `https://cxjjvedlfalkrtmghiqr.supabase.co`
- Redirect URLs : `https://cxjjvedlfalkrtmghiqr.supabase.co/**`, `http://localhost:5173/**`
- Providers Google / Apple / Microsoft / Téléphone (client IDs + secrets)
- Cloudflare Turnstile : site key dans `VITE_TURNSTILE_SITE_KEY`, secret côté serveur

## Sécurité

Révoquer les clés actuellement exposées dans le front et les déplacer côté
Edge Functions : `VITE_OPENAI_API_KEY`, `VITE_RESEND_API_KEY`,
`VITE_RAPIDAPI_KEY`, `VITE_VERCEL_TOKEN`, `VITE_E2B_API_KEY`.
