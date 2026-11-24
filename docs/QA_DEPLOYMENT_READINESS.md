# QA - Etat de preparation au deploiement (lecture seule)

> Référentiel des chantiers restants : `docs/PRODUCTION_READINESS_PLAN.md`
> (plan complet des 17 domaines, état corrigé / à faire / externe et ordre de
> réalisation). Ce document-ci reste le relevé daté des contrôles effectués.

Date : 2026-11-23.
Perimetre : dernier passage de controle sur `docs/DEPLOYMENT_RUNBOOK.md`, sans
acces Supabase/Stripe, sans modification de code et sans affichage de valeur
secrete. Les secrets sont toujours designes par leur **nom** et leur
**presence** uniquement.

## 1. Method

Script `audit_deploy.py` + `audit_secrets_refined.py` (hors depot) :

- lecture de `.env` avec masquage des valeurs (nom + longueur seulement) ;
- parsing de `supabase/config.toml` (sections `[functions.*]`, `verify_jwt`) ;
- presence des migrations et du script SQL complet ;
- `git grep -l` sur les noms de variables et les motifs de cles reelles ;
- lecture de la CSP dans `dist/index.html` (build lokal du 2026-11-23) ;
- etat git (remote, branche, arbre suivi).

Les motifs larges (`sk-`, `re_`) donnent 8 et 85 fichiers, mais ce sont des
sous-chaines de mots courants. Les motifs affines (cles d'au moins 16
caracteres apres le prefixe) donnent **0 fichier** pour `sk-`, `re_`,
`sb_secret_`, `pk_live_`/`sk_live_` et `whsec_`.

## 2. Points conformes

| Controle | Etat constate |
|---|---|
| Migrations 09 a 19 | 11 fichiers presents dans `supabase/migrations/` (`09_quota_rpc` ... `19_pack_activation_rpc`) |
| Migrations 18 et 19 dans le script complet | `waitlist_entries`, `early_access_purchases`, `join_waitlist`, `get_early_access_status`, `grant_early_access`, `issue_payment_license` et `activate_pack_key` presents dans `supabase/setup/00_SETUP_ALL.sql` (161 044 octets) |
| `supabase/config.toml` | 21 entrees `verify_jwt` : 14 `true` / 7 `false` ; `confirm-payment = true` ; aucune entree sans valeur |
| Fonctions Edge dans le depot | 21 dossiers, dont les 6 critiques : `confirm-payment`, `stripe-webhook-secure`, `stripe-webhook`, `storefront`, `place-order`, `admin-2fa-secure` |
| 5 secrets exposes cote front | Absents de `.env` et absents de `src/`. Restent uniquement mentionnes dans `SECURITY.md`, `docs/DEPLOYMENT_RUNBOOK.md` et `supabase/setup/README.md` comme actions de suppression |
| Vraies cles dans les fichiers suivis | 0 occurrence sur les 5 motifs affines |
| CSP du build | `script-src 'self' https://challenges.cloudflare.com https://js.stripe.com` : aucun `unsafe-inline` dans `script-src`. Les origines proviennent des variables `VITE_CSP_*` de `.env` (configuration, pas du code en dur). `https://js.stripe.com` est requis dans `VITE_CSP_SCRIPT` **et** `VITE_CSP_FRAME` pour Stripe Elements (voir §7). Aucun secret dans `dist/index.html` |
| `PUBLIC_APP_URL` | Documente dans `supabase/setup/deploy-functions.ps1`, `supabase/functions/place-order/index.ts` et `supabase/functions/stripe-checkout/index.ts` ; script de deploiement present |
| Etat git | **Etat initial du passage** : branche `main`, aucun remote configure, commit `be4c96f`. Etat livre depuis : repo prive `emailiq-web/bizfactory`, branche `main`, **1 seul commit racine** amendé à chaque passe (voir § 6.8 et 6.10) |

## 3. Blocages et actions externes (non realisables ici)

| Element | Etat | Action requise |
|---|---|---|
| `VITE_STRIPE_PUBLISHABLE_KEY` | **VIDE** dans `.env` | Renseigner la valeur `pk_...` (cle publique, pas un secret) avant tout checkout navigateur : avec `VITE_MOCK_MODE=false`, le parcours de paiement ne peut pas demarrer |
| Migrations 09-19 sur le projet live | Non appliquees : `supabase migration list --linked` renvoie `403 — account does not have the necessary privileges` | Obtenir des droits Supabase suffisants, sauvegarder, puis appliquer 09 a 19 dans l'ordre (dont `19_pack_activation_rpc.sql`) |
| RLS et grants | Non verifiables sans acces SQL | Executer les requetes `pg_policies` / `has_table_privilege` / `prosecdef` du runbook, section 2 |
| Secrets serveur | Non verifiables | `supabase secrets set` (OpenAI, Resend, RapidAPI, Vercel, E2B, Stripe secret + webhook + 3 price IDs) |
| Rotation des 5 secrets exposes | **Non faite** | Revoquer chez OpenAI, Resend, RapidAPI, Vercel, E2B ; supprimer une ligne de `.env` ne suffit pas (historique + ancien bundle) |
| Webhook Stripe | Non branche | Creer l'endpoint `stripe-webhook-secure`, activer les 4 evenements listes, tester l'idempotence, desactiver l'ancien endpoint |
| Endpoints absents du live | Observes lors du smoke precedent | `rpc/get_early_access_status` (404), `rpc/get_public_storefront` (404), `functions/v1/admin-2fa-secure` (CORS/ERR_FAILED), `functions/v1/storefront` (ERR_FAILED) : coherents avec migrations/functions non deployees |
| Vente E2E reelle | **Faite en local Docker** (voir 6.6) | Projet isole `%LOCALAPPDATA%\Temp\bizfactory-e2e`, jamais le projet canonique ; preuves lues en base, aucun secret affiche |
| DNS / domaine | Domaine choisi, cible d'hebergement manquante | `bizfactory.fr` est le domaine canonique (source unique `VITE_ROOT_DOMAIN` / `ROOT_DOMAIN`). Front **et** DNS chez O2Switch. Nameservers `ns1/ns2.o2switch.net` actifs, mais la zone n'est pas encore publiee (`nslookup` echoue) : fournir l'IP/CNAME O2Switch pour poser `A @` et `CNAME www`, puis verifier HTTPS |

## 4. Ecarts constates (hors perimetre de ce passage)

1. ~~**Ancien domaine encore present dans le code.**~~ **Resolu** : domaine
   canonique `bizfactory.fr`, pilote par `VITE_ROOT_DOMAIN` (front) et `ROOT_DOMAIN`
   (serveur), avec `bizfactory.fr` comme defaut. `getSubdomain()` et la detection
   serveur des wildcards derivent maintenant la racine de cette source unique ;
   emails de licence, textes CNAME, sitemap, templates de boutique et extension
   n'ont plus de domaine en dur.
2. ~~**`ressel-ai-description` sans entree `verify_jwt`.**~~ **Resolu** :
   `config.toml` declare desormais 21 entrees, dont
   `[functions.ressel-ai-description] verify_jwt = true`. Le script
   `deploy-functions.ps1` inclut aussi `confirm-payment` (21 functions).
3. **`VITE_API_URL` / `VITE_BACKEND_URL`** toujours presents dans `.env` : deja
   inscrits en dette connue au paragraphe 10 du runbook.

## 5. Decision (etat du passage initial)

- Aucun secret, aucune valeur d'environnement et aucun domaine modifie.
- Aucun changement de code, de migration, de `config.toml` ou de runbook.
- Ce document sert de point d'arret : la mise en production reste **bloquee**
  sur les actions externes du paragraphe 3, en particulier la cle Stripe
  publishable vide et la rotation des 5 secrets.
- Les controles locaux restent verts : lint 0 erreur / 786 warnings, `tsc` 0
  erreur, 37 fichiers / 277 tests passes, build OK.

> Le paragraphe 3 decrit l'etat au debut de la journee. Plusieurs blocages
> ont leve depuis (cle Stripe publishable renseignee, secrets poses, fonctions
> deployees, webhook cree, test 1 payant valide, test 2 payant valide en local
> Docker) : voir le paragraphe 6 pour l'etat courant. La rotation des 5 secrets
> exposes reste, elle, toujours due.

## 6. Mise a jour de fin de journee (2026-11-23)

### 6.1 CSP Stripe — correctif local, a reporter en production

Le premier essai du test 1 a ete bloque par le navigateur :

```
Loading the script 'https://js.stripe.com/dahlia/stripe.js' violates the
following Content Security Policy directive: "script-src 'self' https://challenges.cloudflare.com"
Error: Failed to load Stripe.js
```

Cause : `https://js.stripe.com` n'etait pas autorise. Correction appliquee
**uniquement dans `.env`** (fichier gitignore, jamais commite) :

```
VITE_CSP_SCRIPT=https://challenges.cloudflare.com https://js.stripe.com
VITE_CSP_FRAME=https://challenges.cloudflare.com https://js.stripe.com
```

Aucune origine n'a ete codee en dur dans `index.html` ni dans
`scripts/build-csp.mjs`. **Action de deploiement :** le build de production
doit definir ces deux variables chez l'hebergeur, sinon Stripe.js sera bloque
et le bouton de paiement restera inactif. Documente aussi dans `.env.example`.

### 6.2 Deux bugs d'interface corriges a la source (`src/pages/PlanCheckout.tsx`)

1. **Montant affiche** : le serveur renvoyait `amount: 3500` (centimes) et
   l'UI l'affichait comme `3 500,00 EUR`. Le serveur etait correct ; seul
   l'affichage etait faux. `paidAmountEur = serverAmount === null ? amount :
   serverAmount / 100` est desormais passe aux deux call sites, libelle
   « Payer 35,00 EUR ».
2. **Confirmation bloquee en dev** : le garde `confirmingRef` et le drapeau
   `cancelled` du nettoyage StrictMode empechaient d'appliquer le resultat et
   de reinitialiser `processing` (« Traitement du paiement » infini). Le
   drapeau `cancelled` a ete retire : `confirmingRef` reste l'unique garde
   anti-doublon, la confirmation serveur etant idempotente.

### 6.3 Test 1 — acces anticipé 35 EUR : VALIDE

- Parcours : offre -> `/plan-checkout/early_access` -> carte `4242...4242` ->
  `redirect: "always"` -> retour `?payment_intent=...&redirect_status=succeeded`.
- Reponse `confirm-payment` : `status: succeeded`, `earlyAccess: true`,
  `reference: BF-EARLY-18A0F63C`, `amount: 3500`.
- Base canonique `public.early_access_purchases` : **1 ligne**,
  `amount_cents = 3500`, `currency = 'eur'`, compte de test
  `53d39064-f89b-4ecf-ba2c-0780c2b6bbc1`. Aucun montant n'a ete envoye par le
  navigateur (uniquement `flow` + `productId`).
- Idempotence : apres rechargement de l'URL de retour, toujours 1 seule ligne.
  `public.webhook_events` est vide : coherent avec ce flux, qui passe par
  PaymentIntent + `confirm-payment` et non par Checkout Session.
- Aucune valeur secrete n'a ete affichee ni mise dans le chat.

### 6.4 Controles apres correctifs

`npx tsc -b --pretty false` : 0 erreur. `npm run lint` : 0 erreur /
786 warnings (dette historique). `npm test -- --run --maxWorkers=2` : 37 fichiers,
277 passes / 1 ignore. `npm run build` : OK, chunk max 430,85 kB.

### 6.5 Test 2 — commande boutique payee : VALIDE (projet local Docker)

Projet Supabase **isole** `$env:LOCALAPPDATA\Temp\bizfactory-e2e`, pile
`bizfactory-e2e-local` (API `127.0.0.1:54321`, DB `54322`, Studio `54323`,
Mailpit `54324`), demarre avec `supabase/setup/00_SETUP_ALL.sql` comme unique
bootstrap SQL. Le projet canonique `cxjjvedlfalkrtmghiqr` n'a **jamais** ete
la cible d'une vente payante.

- Parcours : vitrine publique -> `place-order` (`mode='live'` avec une cle
  Stripe de **test**) -> session `cs_test_` -> paiement finalise dans la page
  Checkout Stripe avec la carte test `4242...4242` -> webhook signe ->
  `finish_store_checkout`. La session avait initialement `payment_intent: null`
  et `amount_total: 1599` (`eur`, `livemode=false`) : le paiement devait donc
  etre finalise dans la page Checkout avant toute lecture DB. **`checkoutUrl`
  n'a jamais ete considere comme une preuve.**
- Commande lue dans la base locale : **1 seule ligne**,
  `id = e4120218-9fbe-4133-bd83-55a934094ac5`, `subtotal = 10.00`,
  `shipping = 5.99`, `total = 15.99`, `order_currency = 'EUR'`,
  `payment_status = 'paid'`, `status = 'confirmed'`, `payment_mode = 'test'`,
  `stripe_payment_id = pi_3Uf4J1AxbsG4Adf325jUdCkB`,
  `conversion_session_id = cs_test_b0FQOdW...`.
- Stock du produit `6a9a2dcb-a616-4f9e-808c-60c5eaf4f4dc` : **5 -> 4** (une
  seule reservation).
- `public.webhook_events` : **1 ligne**,
  `evt_3Uf4J1AxbsG4Adf32j91hgdx` de type `payment_intent.succeeded`. La session
  `checkout.session.completed` est consommee plus tot par `applyStorePayment`
  (avant l'enregistrement generique) : son idempotence est assuree par
  `finish_store_checkout`, qui reconnait la session deja traitee.
- Idempotence verifiee sur deux voies :
  - rejeu de `place-order` avec la **meme cle** (`e2e-order-1795467252583`) :
    `replayed: true`, toujours 1 commande (meme id) et stock toujours a 4 ;
  - rejeu des deux webhooks signes : `payment_intent.succeeded` ->
    `duplicate: true`, `checkout.session.completed` -> `received: true`, sans
    seconde commande ni second decrement de stock.
- Deux `Failed to POST ... context deadline exceeded` du cote de `stripe listen`
  ont ete reconciles : les logs du runtime Edge local montrent un
  `CPU time soft limit reached` puis un `early termination` sur les deux
  isolates du webhook au moment du traitement (demarrage a froid + import
  `npm:stripe`). Les ecritures DB ont neanmoins abouti a `20:58:19 UTC`
  (commande `paid`, evenement enregistre) et le rejeu a confirme l'idempotence.
  C'est un artefact de performance du runtime local, pas un defaut de
  correction ; le code deploye est le meme.
- Aucune valeur secrete (cle Stripe, secret webhook, mot de passe du compte de
  test) n'a ete affichee ni mise dans le chat.

### 6.6 Reste a faire

- Reporter les valeurs CSP chez l'hebergeur (`VITE_CSP_SCRIPT` et
  `VITE_CSP_FRAME` doivent toutes deux contenir `https://js.stripe.com`) avant
  le build de production : voir `docs/DEPLOYMENT_RUNBOOK.md` § 12.
- Confirmer le branchement DNS / HTTPS de `bizfactory.fr` et
  `www.bizfactory.fr`.
- Rotation des 5 secrets exposes toujours due (§ 12.3 du runbook).
- Le helper E2E n'attend plus l'URL de paiement comme preuve : en chemin Stripe
  il attend desormais `payment_status='paid'` en base (polling 2 s,
  `VITE_E2E_PAID_TIMEOUT_MS` = 180 s par defaut) et echoue explicitement au
  timeout. Non rejoue depuis cette modification : la pile Docker isolee est
  arretee.
- Etat git : commit local `be4c96f` (checkout EUR, preuves Test 2, CSP), puis
  **21 changements locaux non committees** : correctifs applicatifs (RPC
  `activate_pack_key`, prix en EUR sur la landing/blog/profil), migration 19,
  regles `.gitignore` (retrait de la credential `supabase/.temp/pooler-url` et
  des artefacts secrets), `.htaccess` O2Switch, tests CSP/E2E et mise a jour des
  documents. Aucun push, aucun remote configure ; un commit supplementaire
  n'est fait que sur demande explicite.

### 6.7 Passe utilisateur finale (2026-11-24)

Derniers ecarts trouves en navigation reelle et corriges a la source :

- **Conservation de `next`** : « Mot de passe oublié ? » sur
  `/login?next=...` garde desormais la destination (`LoginPage.tsx`),
  `ForgotPassword.tsx` la stocke via `setPostResetRedirect()` et les liens
  retour la propagent. `ResetPassword.tsx` consomme cette valeur une seule fois
  (`consumePostResetRedirect()`) et affiche « Continuer » au lieu de renvoyer
  systematiquement vers `/dashboard`. Verifie dans le navigateur :
  `/forgot-password?next=%2Fplan-checkout%2Fearly_access` conserve le `next`
  sur ses liens de retour.
- **Adresse de contact canonique** : dernières adresses visibles en production
  remplacées par `contact@bizfactory.fr` dans `LegalNotice.tsx` et `export.ts`
  (pied de PDF). Les `example.com` restants sont uniquement des placeholders de
  champs, des mocks de test ou des données de démonstration.
- **i18n** : `/pricing` traduit maintenant les descriptions, listes de
  fonctionnalites et badges via les clés `pricing.*` (avec repli sur la copie
  source), `Ressel Elite` s'affiche `29,99 €` via `formatPrice()`, et le
  `Footer` est désormais entièrement traduit en six langues via `footer.*`.
  Vérifié en navigateur en langue `fr` : aucune chaîne anglaise résiduelle,
  0 erreur console.
- **Cles Stripe publiques** : le sandbox reste la seule configuration validee
  (Test 1 et Test 2) ; la production attend toujours les cles live et le
  webhook signe (§ 3).

Controles rejoues apres ces correctifs : `npm run lint` 0 erreur / 786 warnings,
`npx tsc -b --pretty false` 0 erreur, `npm test -- --run --maxWorkers=2`
37 fichiers / 277 passes / 1 ignore, `npm run build` OK (chunk max 430,85 kB).
Une overture OOM/stack overflow de ESLint est restee isolee a un lancement en
parallele avec `tsc` ; le rejeu seul est vert. Analyse de secret sur les 713
fichiers suivis/non ignores : aucun motif de cle reelle, uniquement des noms de
variables dans la documentation.

### 6.8 Livraison GitHub (2026-11-24)

Un repo **privé** `emailiq-web/bizfactory` a été créé et alimenté depuis un
arbre de travail neuf : https://github.com/emailiq-web/bizfactory

- aucun `remote` n'a été ajouté au dépôt local compromis ;
- l'historique local (contenant une credential DB dans d'anciens commits) n'a
  **pas** été poussé ;
- arbre source reconstruit à partir des 713 fichiers suivis/non ignorés, sans
  `.git`, `.env`, `supabase/.temp/`, `node_modules/` ni `dist/` ;
- `secret_gate.py` : 637 fichiers texte, 122 881 lignes ajoutées analysées,
  **0 blocage, 0 avertissement** ;
- `git log` du repo publié : **1 seul commit**
  (`Initial import of BizFactory (sanitized snapshot)`), branche `main`,
  aucun parent ; le hash évolue à chaque `commit --amend`, verifying par
  `git rev-list --count HEAD` = 1 et `git rev-list --parents -n 1 HEAD` sans parent ;
- miroir local propre :
  `C:\Users\thoma\AppData\Local\Temp\bizfactory-clean-repo`.

Les secrets `VITE_*` exposés et la credential DB restent à rotationner avant
toute mise en production (§ 2 de `SECURITY.md`). Le repo privé ne remplace pas
cette rotation.

### 6.9 Sweep Lighthouse final et vérification (2026-11-24)

Dernier passage Lighthouse sur `http://localhost:5173` (dev) après les
correctifs d'accessibilité appliqués à la source :

- pages auditées : `/`, `/pricing`,
  `/checkout/00000000-0000-4000-8000-000000000010`, `/forgot-password`,
  `/forgot-password?next=%2Fplan-checkout%2Fearly_access`,
  `/register?next=%2Fplan-checkout%2Fearly_access`, `/login`,
  `/acces-anticipe`, `/license-activation` ;
- **accessibilité / best-practices / SEO = 1 sur 1 sur chaque page**,
  `failures = []` (aucun audit en échec).

Corrections appliquées : nom accessible de la marque dans `Navbar.tsx` /
`Navbar.css` (`label-content-name-mismatch`), `main` unique sur `/pricing`,
`/login` et `/forgot-password` (`landmark-one-main`), `public/robots.txt`
(`robots-txt`), contrastes du texte et des prix sur `EarlyAccess.tsx` /
`EarlyAccessShell.tsx` / `LoginPage.tsx` / `Login.css` (y compris variantes
`dark:`), et titre de pied de page `h4` → `h2` dans `Footer.tsx`
(`heading-order`).

Contrôles rejoués après ces correctifs (séparément, jamais en parallèle) :
`npx tsc -b --pretty false` 0 erreur, `npm run lint` 0 erreur / 786 warnings
historiques, `npm test -- --run --maxWorkers=2` 37 fichiers / 277 passés /
1 ignoré, `npm run build` OK. Le repo GitHub reste limité à **1 seul commit**
(amendé avec ces correctifs) ; `secret_gate.py` reste à 0 blocage après
recopie dans le miroir propre.

### 6.10 Passe de finition et garde-fous CI (2026-11-24)

Dernière passe local, avant amend du commit racine unique :

- **Sécurité** : `LicenseGuard.tsx` ne lit plus le rôle dans
  `user_metadata` (modifiable par l'utilisateur via `updateUser`) mais dans
  `user.role`, chargé depuis `profiles` par `AuthContext` et durci côté
  serveur (migration 08). La lecture d'expiration dans `license_keys` est
  conservée avec nettoyage de l'effet et maintien du fail-open RLS.
- **Tests** : nouveau `src/test/licenseGuard.test.tsx` (12 cas : session en
  chargement, redirection `/login?next=`, date future, statuts `expired` /
  `revoked`, date dépassée, licence inactive, admin selon le profil, tentative
  d'escalade via `user_metadata`, fail-open RLS, plan Free) et
  `src/test/postPaymentAndPacks.test.ts` (7 cas : délivrance après
  vérification serveur, `return_url` avec `payment_intent` sans montant, CTA
  `/dashboard` après licence active, e-mail et liens légaux, achat pack via
  `/plan-checkout/{id}`, prix et volume depuis `LIFETIME_PACKS`, euros).
- **CI** : `scripts/secret_gate.py` est désormais vendored et exécuté dans
  `.github/workflows/ci.yml` avant lint/test/build. Le dépôt n'ayant qu'un
  commit, le gate analyse tout l'arbre (`git diff <arbre vide> HEAD`) et non
  le seul dernier diff.
- **Dead code** : `useBuyPack()` retiré de `src/lib/queries.ts` (plus aucun
  appel : l'achat d'un pack passe par Stripe).
- **Dette lint** : `eslint.config.js` ignore désormais `**/dist`, `**/build`,
  `**/target`, `**/node_modules` au lieu de seulement les dossiers racines :
  les `.d.ts` générés de `server/dist` ne polluent plus le rapport.
  787 → **547 avertissements**, **0 erreur**, sans `eslint-disable`.
  Les `any` restants (479) sont des signatures de mutations Supabase et
  sont réduits progressivement, sans regression de typage.
- **Contrôles rejoués** : `npx tsc -b --pretty false` 0 erreur ;
  `npm test -- --run --maxWorkers=2` **39 fichiers / 296 passés / 1 ignoré** ;
  `npm run build` OK ; `npm run lint` 0 erreur / 547 avertissements.

Ces changements entrent dans le même commit racine via `commit --amend` et
force-push : `git rev-list --count HEAD` reste à 1 et le commit reste sans
parent.

## 7. Reproduction

```bash
python <temp>/audit_deploy.py
python <temp>/audit_secrets_refined.py
git grep -l -- VITE_OPENAI_API_KEY
git remote -v
git status --short --untracked-files=no
```
