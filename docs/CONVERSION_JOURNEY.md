# Parcours de conversion — configuration, preuves et mesures

Document de référence du parcours **« une boutique prête à vendre en 5 minutes »** :
de la description produit à la première commande. Il rassemble la configuration
attendue, les preuves produites par le test de bout en bout et la lecture des
mesures de durée. Aucune valeur secrète, aucun domaine fabriqué et aucun seuil de
durée n'y sont consignés.

Le code correspondant :

- `src/lib/storeCatalog.ts` + `supabase/migrations/16_store_catalog.sql` — catalogue
  atomique via `save_store_catalog` ;
- `src/lib/storePublication.ts` + `supabase/migrations/17_store_publication.sql` —
  publication vérifiée via `publish_store_catalog` ;
- `supabase/functions/place-order/index.ts` — commande idempotente et origine
  publique configurée ;
- `src/test/liveConversionJourney.ts` — helper réel (base de test + Stripe test) ;
- `src/test/conversionJourney.test.tsx` — test E2E protégé par une garde explicite.

---

## 1. Ce que le test réel prouve — et comment

Le helper n'infère aucun état d'un minuteur : chaque résultat est **lu dans la base
de test** ou **renvoyé par une fonction déployée**. Le rapport
`LiveConversionReport` contient quatre preuves booléennes :

| Preuve | Ce qui est réellement vérifié |
|---|---|
| `storefrontReachable` | après `publish_store_catalog`, une lecture **anon** de `get_public_storefront(p_subdomain)` renvoie bien la boutique. Le lien public n'est affiché qu'à cette condition. |
| `orderConfirmed` | la commande est **lue dans la base de test** par clé d'idempotence (une seule ligne) : `payment_status='paid'`, `total` égal au montant calculé par `place-order` (prix lu dans la base + frais de livraison de la fonction), `order_currency` cohérent. En chemin Stripe, le reçu est en plus lu par `conversion_session_id` via l'action `receipt`, et la session vérifiée `cs_test_` / `livemode=false`. **Une URL de paiement seule n'est jamais une preuve.** |
| `stockDecremented` | le stock du produit est **relu dans la base de test** après la réservation : il a diminué d'une unité (5 → 4 pour le catalogue de test). |
| `replayedWithoutSecondOrder` | un second appel avec la **même clé d'idempotence** laisse une seule commande en base, avec le même identifiant, sans nouvelle session ni second débit de stock. |

Le rapport contient aussi `paidOrderId`, `paidTotal`, `expectedTotal` et
`paidCurrency` : le test vérifie que `paidTotal === expectedTotal` et que la
devise est l'EUR. La logique de ces preuves est isolée dans
`src/lib/conversionProof.ts` (fonctions pures, testées sans secret dans
`src/test/conversionProof.test.ts`).

Le test échoue si l'une de ces preuves est fausse. Les durées sont, elles,
**rapportées sans assertion de seuil** : un seuil dépend de l'environnement et
doit être lu dans le compte rendu, pas codé en dur.

---

## 2. Mesures de durée

Deux chronomètres distincts, démarrés au même instant : **au tout début du
helper, avant la connexion vendeur et avant la description du catalogue**
(le « brief »), pour couvrir réellement la promesse « prêt à vendre en 5 minutes ».

| Mesure | Début | Fin |
|---|---|---|
| `timeToPublicLinkMs` | début du parcours (avant connexion et brief) | lecture **anon** confirmée de la vitrine publique après `publish_store_catalog` |
| `timeToConfirmedOrderMs` | début du parcours (avant connexion et brief) | commande **lue et payée** en base de test (et reçu Stripe vérifié le cas échéant) |

Ils mesurent donc deux choses différentes : **temps jusqu'au lien public** et
**temps jusqu'à la commande confirmée**. Le second inclut le premier. Le test
vérifie uniquement leur cohérence (`timeToConfirmedOrderMs >= timeToPublicLinkMs`)
et non une valeur cible. Aucun chiffre de temps n'est affirmé tant que le test
réel n'a pas été exécuté avec les accès ci-dessous.

---

## 3. Configuration attendue — test E2E réel

Le test est **ignoré** (`it.skipIf`) tant que `VITE_E2E_BASE_URL` et
`VITE_E2E_STRIPE_TEST_KEY` ne sont pas définis. Aucune valeur par défaut n'est
prévue pour éviter qu'un test « vert » ne repose sur un mock silencieux.

| Variable | Rôle | Exigence |
|---|---|---|
| `VITE_E2E_BASE_URL` | origine du projet Supabase (functions) | http(s), sans slash final |
| `VITE_E2E_STRIPE_TEST_KEY` | lire la session Stripe et vérifier `livemode` | doit commencer par `sk_test_` — jamais une clé réelle |
| `VITE_E2E_SUPABASE_URL` | projet Supabase de **test** | jamais le projet de production |
| `VITE_E2E_SUPABASE_ANON_KEY` | clé publique du projet de test | — |
| `VITE_E2E_TEST_EMAIL` / `VITE_E2E_TEST_PASSWORD` | compte de test qui possède la boutique | compte dédié aux tests |
| `VITE_E2E_PAYMENT_MODE` | **obsolète**, plus utilisé | le helper envoie toujours `mode: "test"` ; une valeur `live` est refusée |
| `VITE_E2E_PAID_TIMEOUT_MS` | attente du statut `paid` en base après finalisation manuelle | optionnel, 180 000 ms par défaut ; doit être ≥ 1000 |

Attention : `mode` dans l'appel à `place-order` signifie **le vrai mode Stripe**,
pas « Stripe activé ». Le front le déduit de la clé publique :
`pk_live_…` → `mode: "live"` (exige `sk_live_…` côté serveur),
`pk_test_…` ou absence de clé → `mode: "test"`. Tout décalage est refusé
(`503 payment_mode`). Le helper E2E utilise une clé `sk_test_` et envoie donc
toujours `mode: "test"` : il ne peut pas y avoir d'argent réel ici. Le choix
entre les deux chemins ci-dessous est fait par le **serveur** selon la présence
de `STRIPE_SECRET_KEY`, révélée par la présence de `checkoutUrl` dans la réponse.

Les deux chemins n'ont pas la même preuve :

- **`local_test`** (défaut, sans secret serveur) : `place-order` crée la commande
  directement `status='confirmed'`, `payment_status='paid'`. Le helper la lit en
  base et la vérifie immédiatement.
- **`stripe_test`** : `place-order` crée une session `cs_test_` et une commande
  `payment_status='pending'`. L'acheteur doit **finaliser le paiement de test**
  dans la session ; le webhook signé appelle alors `finish_store_checkout`, qui
  passe la commande en `paid`. Le helper vérifie `livemode=false`, lit le reçu par
  `conversion_session_id` et exige `paid`. Tant que le paiement n'est pas allé à
  son terme, il échoue explicitement au lieu de déclarer une commande confirmée.
  Le helper **ne soumet pas le formulaire Stripe Checkout à la place de
  l'acheteur** : dans ce chemin, la finalisation est manuelle (navigateur). Il
  **attend alors la preuve en base** (`payment_status='paid'`) jusqu'à
  `VITE_E2E_PAID_TIMEOUT_MS`, en interrogeant la commande toutes les 2 secondes.
  À l'expiration, il échoue avec l'URL de paiement à finaliser et le statut
  observé — jamais par un faux succès déduit de l'URL. C'est ce qui a été fait
  pour le Test 2 (§ 6), où la finalisation a été faite dans le navigateur.

Aucun mouvement d'argent réel n'est possible avec une clé `sk_test_`.

Commande : `npm test -- --run`. Le rapport est produit par le test E2E ; les
deux durées y sont lues directement.

---

## 4. Configuration attendue — environnement cible

Ces éléments ne sont **pas** du code front et conditionnent l'exécution du parcours
réel. Aucun secret n'est reproduit ici.

### Base de données (projet `cxjjvedlfalkrtmghiqr`)

- migrations 09–15 : `quotas_usage`, `conversion_offers`, `webhook_events`,
  `storefront_rate_limit`, `sandbox_instances` et leurs RPC ;
- migration 16 `16_store_catalog.sql` : `save_store_catalog` ;
- migration 17 `17_store_publication.sql` : `publish_store_catalog`,
  `pause_store_catalog` ;
- migration 18 `18_early_access_waitlist.sql` (désormais incluse dans
  `00_SETUP_ALL.sql` pour un projet vierge) : `waitlist_entries`,
  `early_access_purchases`, `join_waitlist`, `get_early_access_status`,
  `grant_early_access`, `issue_payment_license`.

### Edge Functions

`storefront`, `place-order` (version corrigée), `builder-deploy`,
`bizia-generate-store`, `bizia-generate-image`, `builder-sandbox`,
`admin-2fa-secure`, `stripe-webhook-secure`, `send-email-secure`.

### Secrets et variables de déploiement

- `STRIPE_SECRET_KEY` (clé de **test** pour le parcours E2E), `STRIPE_WEBHOOK_SECRET` ;
- `PUBLIC_APP_URL` : origine publique configurée pour le retour Stripe. Sans elle,
  `place-order` répond `503 app_url_missing` ; si elle n'est pas en http(s),
  `503 app_url_invalid`. Aucune URL n'est fabriquée par le serveur ;
- webhook Stripe signé, seule source de changement de plan ;
- DNS : domaine canonique retenu `bizfactory.fr`, pas encore branché. Jusqu'à la
  mise en place du DNS et de l'hébergement, `localhost` et l'URL Supabase restent
  les seules origines utilisées.

---

## 5. Opérations de production — action / impact / vérification

À réaliser côté serveur par une personne disposant des accès. Aucune de ces
opérations n'a été exécutée ici.

| Action | Impact | Vérification |
|---|---|---|
| Appliquer les migrations 09–18 | crée tables et RPC manquantes ; sans elles, `PGRST202`/`PGRST205` | `supabase migration list --linked`, puis présence des RPC dans `pg_proc` |
| Déployer les fonctions manquantes et la version corrigée de `place-order` | le parcours réel cesse de répondre `404 NOT_FOUND` / erreur de parsing | appels `functions/v1/<nom>` et retour `ready`/valide de `place-order` |
| Définir `PUBLIC_APP_URL` | permet le retour depuis Stripe sans domaine inventé | `place-order` ne répond plus `app_url_missing` |
| Définir `STRIPE_SECRET_KEY` de test + webhook signé | active le chemin Stripe en mode test et la confirmation côté serveur | session `cs_test_` / `livemode=false` lue par le helper |
| Exécuter le test E2E sur le projet de test | produit les quatre preuves et les deux durées | `npm test -- --run` avec les variables de la section 3 |

---

## 6. État d'exécution connu

### 6.1 Observé en laboratoire (suite automatisée)

La suite automatisée passe ; les preuves sont testées unitairement sans secret
(`src/test/conversionProof.test.ts`), y compris le refus d'une URL de paiement
prise pour une commande payée. Les gardes empêchent un faux succès (insertion
produit, publication, double commande). Le test E2E réel reste protégé par
`VITE_E2E_BASE_URL` + `VITE_E2E_STRIPE_TEST_KEY` (§ 3) : sans ces accès il est
ignoré, jamais remplacé par un mock silencieux.

### 6.2 Observé en réel — Test 2 (commande boutique payée, 2026-11-23)

Exécuté dans un projet Supabase **local Docker distinct**
(`bizfactory-e2e-local`, bootstrap unique `supabase/setup/00_SETUP_ALL.sql`),
jamais dans le projet canonique `cxjjvedlfalkrtmghiqr`. Aucun secret n'est
reproduit ici.

| Preuve | Résultat lu dans la base de test |
|---|---|
| Session Stripe | `cs_test_b0FQOdW6vX9lqz0efCMNbD1Jhq9vMlVPNF8e60oz47IssfIJoVeTMu6NtQ`, `amount_total = 1599` (15,99 EUR), `livemode=false`. `payment_intent` était `null` avant finalisation : `checkoutUrl` seul n'a jamais été une preuve. |
| Commande | **1 ligne** : `e4120218-9fbe-4133-bd83-55a934094ac5`, `subtotal = 10.00`, `shipping = 5.99`, `total = 15.99`, `order_currency = 'EUR'`, `payment_status = 'paid'`, `status = 'confirmed'`, `stripe_payment_id = pi_3Uf4J1AxbsG4Adf325jUdCkB`. |
| Stock | `6a9a2dcb-a616-4f9e-808c-60c5eaf4f4dc` : **5 → 4**, une seule réservation. |
| Webhook | `public.webhook_events` : 1 ligne, `evt_3Uf4J1AxbsG4Adf32j91hgdx` (`payment_intent.succeeded`). Le `checkout.session.completed` est consommé par `applyStorePayment` → `finish_store_checkout` avant l'enregistrement générique. |
| Idempotence | Rejeu `place-order` (même clé `e2e-order-1795467252583`) → `replayed: true`, 1 commande, stock inchangé. Rejeu des webhooks signés → `duplicate: true` / `received: true`, sans seconde commande ni second décrement. |

Le paiement a été finalisé dans la page Checkout Stripe (carte test `4242…4242`) ;
les événements `payment_intent.succeeded` et `checkout.session.completed` ont été
reçus par le forwarder puis vérifiés en base. Deux timeouts HTTP du forwarder
(`context deadline exceeded`) ont été expliqués par un `CPU time soft limit`
du runtime Edge local au démarrage à froid : les écritures DB avaient abouti et
le rejeu a confirmé l'idempotence — artefact de performance local, non un défaut
de correction. Voir aussi `docs/QA_DEPLOYMENT_READINESS.md` § 6.5.

### 6.3 Passe utilisateur finale (2026-11-24)

Parcours revisité en navigateur réel sur `http://localhost:5173` (dev, sans
compte créé ni paiement réel) : landing → waitlist → `/acces-anticipe` →
`/login` → `/register` → `/pricing` → boutique publique `Atelier Vintage` →
panier → `/checkout/...` → tentative `/dashboard` (redirection login) →
activation de licence pré-remplie. Aucune erreur console.

Points vérifiés en plus :

- Waitlist : e-mail invalide refusé côté navigateur ;
  `qa.bizfactory.20261124@example.test` → 2× HTTP 200 sur la RPC `join_waitlist`
  avec message UI (échec d'écriture = erreur, pas de `localStorage`).
- Offre anticipée : `35,00 €`, `-60 %`, Starter `11,60 €`, Pro `31,60 €`,
  Enterprise `79,60 €`. `NumberFlow` rend les chiffres dans le shadow DOM,
  `innerText` vide attendu.
- Conservation de `next` : `/login?next=%2Fplan-checkout%2Fearly_access` →
  « Mot de passe oublié ? » garde le `next` ; `/forgot-password?next=...` garde
  le lien retour `/login?next=...` ; après reset, `bf_reset_next` redirige vers
  la destination initiale.
- `/pricing` en `fr` : descriptions, fonctionnalités et badges traduits,
  `Ressel Elite` `29,99 €`, footer entièrement traduit, aucune chaîne anglaise
  résiduelle, 0 erreur console. Toggle mensuel/annuel contrôlé (libellé
  « Annuel -17 % » et valeurs animées via `NumberFlow`).
- Dernières adresses production-facing remplacées par `contact@bizfactory.fr`
  (`LegalNotice.tsx`, pied de PDF dans `export.ts`).

Contrôles rejoués : lint 0 erreur / 786 warnings, `tsc` 0 erreur, 277 tests
passés, build OK. Voir `docs/QA_DEPLOYMENT_READINESS.md` § 6.7.

### 6.4 Non observé en production

Le parcours E2E n'a pas été exécuté contre le projet canonique : DNS et
hébergement de `bizfactory.fr` ne sont pas encore branchés, et la rotation des
5 secrets exposés reste due. Aucune durée de production n'est donc affirmée.
Les deux chronomètres du helper (§ 2) ne portent que sur le laboratoire et
restent des mesures à lire dans un compte rendu, pas des seuils.

### 6.5 Sweep d'accessibilité final (2026-11-24)

Passage Lighthouse sur neuf pages du parcours (landing, tarifs, checkout,
login, register, mot de passe oublié avec et sans `next`, accès anticipé,
activation de licence) : **accessibilité / best-practices / SEO = 1/1/1 sur
chaque page**, `failures = []`. Corrections à l'origine : nom accessible de la
marque, `main` unique sur les pages d'authentification et tarifs,
`public/robots.txt`, contrastes sur l'accès anticipé et le login, titres de
pied de page réordonnés. Aucun correctif ne touche au parcours de paiement ;
les preuves des Tests 1 et 2 (§ 6.2) restent inchangées. Voir
`docs/QA_DEPLOYMENT_READINESS.md` § 6.9.
