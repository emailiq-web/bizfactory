# Commandes — préparer la vente de test unique

Consignes exactes pour préparer l'environnement de **test** puis exécuter la
vente réelle depuis deux sessions (vendeur connecté, acheteur anonyme).
Aucune valeur secrète n'est reproduite ici : les `<...>` sont à remplacer par
vous, dans votre session ou votre `.env` local (ignoré par Git).

Projet Supabase de test : **un projet dédié, distinct de la production**
(`cxjjvedlfalkrtmghiqr` reste le projet de référence canonique, jamais la cible
d'une vente de test payante — voir `CONVERSION_JOURNEY.md`). Remplacez partout
`<ref-test>` par la référence de votre projet de test.
Aucun domaine n'est fabriqué : `localhost` et l'URL Supabase restent les seules
origines de référence. Aucune opération ci-dessous n'a été exécutée ici.

---

## 1. CLI Supabase et accès

```powershell
supabase --version
$env:SUPABASE_ACCESS_TOKEN = "<votre token Management>"   # session uniquement, jamais commité
supabase link --project-ref <ref-test>
```

## 2. Schéma SQL — une seule fois sur un projet de test vierge

Ce script complet n'est destiné qu'à un **projet de test vierge** : il contient
aussi `01_app_compat.sql`, qu'il ne faut pas rejouer sur une base déjà migrée
(voir `DEPLOYMENT_RUNBOOK.md` §2).

Dashboard Supabase → **SQL Editor** → coller tout
`supabase/setup/00_SETUP_ALL.sql` → **Run**. Ce script concatène dans l'ordre
les migrations, y compris 16 (`save_store_catalog`), 17
(`publish_store_catalog`) et 18 (`18_early_access_waitlist.sql` : liste
d'attente et accès anticipé). Il est idempotent.

> La migration 18 est désormais incluse dans le script consolidé pour un projet
> de test vierge. Elle reste aussi disponible comme fichier séparé
> `supabase/migrations/18_early_access_waitlist.sql` pour une base déjà migrée
> (prod), où elle s'applique via `supabase db push`. Sans elle, la liste
> d'attente et le paiement anticipé échouent en `PGRST202`/`PGRST205`.

Vérification à coller dans le SQL Editor :

```sql
select routine_name from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'save_store_catalog', 'publish_store_catalog', 'pause_store_catalog',
    'update_catalog_product_draft', 'get_public_storefront',
    'reserve_store_checkout', 'finish_store_checkout', 'record_webhook_event',
    'get_early_access_status', 'join_waitlist', 'grant_early_access',
    'issue_payment_license'
  )
order by routine_name;                       -- 12 lignes attendues
select count(*) from public.store_catalog_writes;   -- 0 au départ
select count(*) from public.waitlist_entries;       -- 0 au départ
```

Si une ligne manque, la migration correspondante n'a pas été appliquée : ne pas
lancer le test.

## 3. Realtime

Dashboard → Database → Publications → `supabase_realtime` : cocher `orders` et
`license_keys`.

## 4. Comptes de test

Dashboard → Authentication → **Add user** : créer le compte **vendeur** de test
(e-mail + mot de passe). Le rôle admin n'est nécessaire que si vous testez
aussi la bêta :

```sql
update public.profiles set role = 'admin' where email = '<email vendeur de test>';
```

Le compte **acheteur** reste anonyme : aucun compte à créer.

## 5. Secrets Supabase (noms uniquement)

```powershell
supabase secrets set PUBLIC_APP_URL="<origine réelle de votre environnement de test>"
supabase secrets set STRIPE_SECRET_KEY="<clé de test sk_test_...>"
supabase secrets set STRIPE_WEBHOOK_SECRET="<signing secret du webhook>"
supabase secrets set RESEND_API_KEY="<votre clé>" FROM_EMAIL="BizFactory <noreply@example.com>"
```

`PUBLIC_APP_URL` doit être l'origine **réelle** que le navigateur de l'acheteur
utilise : `place-order` refuse toute valeur absente (`503 app_url_missing`) ou
non http(s) (`503 app_url_invalid`), et ne fabrique jamais d'adresse. Pour un
test depuis un téléphone, utilisez une origine atteignable depuis cet appareil
et fournie par vous.

Pour la vente de boutique, **aucun price ID n'est nécessaire** : `place-order`
crée les lignes avec `price_data` à la volée. Les
`STRIPE_*_PRICE_ID` ne concernent que les abonnements.

## 6. Edge Functions

Le script existant déploie les fonctions et pose les secrets :

```powershell
$env:RESEND_API_KEY = "<votre clé>"          # requis par le script, même pour le test
.\supabase\setup\deploy-functions.ps1
```

Vérification : les fonctions répondent sur
`https://<ref-test>.supabase.co/functions/v1/<nom>`.

> Point d'attention : `supabase/config.toml` est **commité** et durci (20
> entrées : 13 `verify_jwt = true`, 7 en `false`, dont la nouvelle
> `confirm-payment`). Les sept exceptions `false` sont documentées dans
> `DEPLOYMENT_RUNBOOK.md` §4, dont `place-order` (nécessaire à l'acheteur
> anonyme) et les deux webhooks signés. Vérifiez chaque réglage dans le
> Dashboard avant de déployer : le script déploie désormais aussi
> `stripe-webhook` (durci) et pose `PUBLIC_APP_URL`.

La fonction `confirm-payment` doit impérativement être déployée : c'est elle
qui relit le PaymentIntent auprès de Stripe avant toute délivrance. Le client
ne peut plus accorder l'accès ni la licence depuis le navigateur.

## 7. Webhook Stripe signé

Dashboard Stripe → Développeurs → Webhooks → **Add endpoint** :

```text
https://<ref-test>.supabase.co/functions/v1/stripe-webhook-secure
```

Événements **réellement traités** par le code (`_shared/store-payment.ts` et le
`switch` du webhook sécurisé) :

```text
checkout.session.completed
checkout.session.expired
customer.subscription.updated
customer.subscription.deleted
```

Copier le *signing secret* dans `STRIPE_WEBHOOK_SECRET` (étape 5). Supprimer ou
désactiver l'ancien endpoint pointant vers `stripe-webhook`. Pour la vente de
boutique, c'est `checkout.session.completed` avec
`metadata.bizfactory_flow = "store_order"` qui appelle `finish_store_checkout`.

## 8. Variables locales de test

Dans votre `.env` local (**jamais commité**) :

```text
VITE_E2E_BASE_URL=<origine Supabase https, sans slash final>
VITE_E2E_STRIPE_TEST_KEY=<clé sk_test_...>
VITE_E2E_SUPABASE_URL=<URL du projet de TEST>
VITE_E2E_SUPABASE_ANON_KEY=<clé publishable du projet de TEST>
VITE_E2E_TEST_EMAIL=<email du vendeur de test>
VITE_E2E_TEST_PASSWORD=<mot de passe du vendeur de test>
VITE_E2E_PAYMENT_MODE=live
```

`live` signifie « le serveur a un `STRIPE_SECRET_KEY` », **pas** « argent réel » :
la clé `sk_test_` force une session `cs_test_` / `livemode=false`, reverifiée par
le helper.

## 9. Accès anticipé — chaîne de confirmation serveur

Le parcours `35 €` puis `-60 %` ne doit **jamais** être validé depuis le
navigateur. Ordre à respecter sur le projet de test :

1. `create-payment-intent` reçoit uniquement `{ flow, productId }` ; le montant
   (`3500` centimes pour l'accès anticipé) et la devise `eur` sont calculés côté
   serveur. Aucun montant envoyé par le client n'est accepté.
2. Le navigateur confirme avec `redirect: "always"` et
   `return_url = <origine>?payment_intent={PAYMENT_INTENT_ID}`.
3. Au retour, `confirm-payment` relit le PaymentIntent auprès de Stripe, vérifie
   `status = succeeded`, montant, devise et métadonnées (`bizfactory_flow`,
   `product_id`, `user_id`), puis appelle la RPC atomique correspondante.
4. Le webhook signé applique le même contrôle de façon idempotente via
   `record_webhook_event`.

Preuves à lire dans la base de test — aucune ne doit être déduite d'une URL ou
d'un état local :

```sql
select p_amount_cents, p_currency from public.early_access_purchases;  -- 3500 / eur
select count(*) from public.waitlist_entries;       -- 1 après inscription
```

Vérifications attendues :

- une seule ligne d'achat anticipé pour l'utilisateur de test, à `3500` / `eur` ;
- l'abonnement mensuel suivant est facturé `1160` (Starter), `3160` (Pro) ou
  `7960` (Enterprise) centimes — jamais le prix plein ;
- un utilisateur sans achat confirmé se voit refuser le tarif remisé
  (`amount_mismatch`) ;
- les packs lifetime restent à leur prix plein, même pour un utilisateur
  éligible ;
- l'échec d'écriture de la liste d'attente affiche une erreur et **aucune**
  confirmation dans l'UI.

Aucun price ID Stripe n'est nécessaire pour ce parcours : le montant est
transmis directement à Stripe par la fonction serveur.

## 10. Exécuter et lire les preuves

```powershell
npm test -- --run
```

Le test E2E n'est plus ignoré dès que la garde est satisfaite. Il doit
produire, **lus dans la base de test** et non déduits d'une URL :

- `paidOrderId` non vide, `payment_status = paid` ;
- `paidTotal === expectedTotal` (prix lu dans la base + frais calculés par
  `place-order`) et `paidCurrency = EUR` ;
- stock du produit de test `5 → 4` ;
- `replayedWithoutSecondOrder = true` (une seule commande avec la même clé) ;
- session Stripe `cs_test_` / `livemode = false`.

La vente manuelle depuis deux sessions doit retrouver ces mêmes faits : une
seule commande payée au bon montant et un stock diminué d'une unité.

---

## Écarts documentaires — résolus

Les écarts précédemment relevés ont été corrigés dans `bad52f6`, `b642ec3` et
cette passe documentation :

- `supabase/config.toml` est bien commité et durci ; le runbook décrit désormais
  la posture réelle (20 entrées : 13 `true` / 7 `false`, dont `confirm-payment`).
- La liste des événements Stripe traités est alignée sur le code dans
  `DEPLOYMENT_RUNBOOK.md` §5 et `supabase/setup/README.md` §5 ; les événements
  non traités y sont explicitement signalés comme tels.
- `.env.example` n'utilise plus l'ancien domaine : `VITE_SITE_URL` y est vide avec
  `http://localhost:5173` comme exemple d'origine réelle, et `VITE_ROOT_DOMAIN`
  vaut `bizfactory.fr` (domaine canonique).
