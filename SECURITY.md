# Sécurité — BizFactory.fr

Ce document décrit le modèle de sécurité cible et l'état des remedies de la phase 1.
Il est volontairement explicite sur ce qui reste à faire : un document rassurant mais
faux serait plus dangereux qu'un document incomplet.

Les opérations à exécuter côté serveur (migrations, secrets, RLS, webhook, DNS,
révocation des clés) sont détaillées dans [`docs/DEPLOYMENT_RUNBOOK.md`](docs/DEPLOYMENT_RUNBOOK.md).

## 1. Règle fondamentale

**Le navigateur n'est jamais une source de vérité.** Tout ce qui coûte de l'argent
(IA, email, déploiement, import AliExpress, sandbox) et tout ce qui décide d'un
accès (plan, licence, rôle admin) est validé côté serveur.

Conséquences:

- aucune clé d'API privée dans le bundle Vite (`VITE_*` est public par construction) ;
- les plans et licences sont lus dans la base via un client authentifié, jamais dans
  `localStorage`, un query param ou un état React ;
- un changement de plan ne peut venir que d'un webhook Stripe signé et vérifié ;
- les Edge Functions Supabase vérifient le JWT (`auth.getUser()`) avant tout effet,
  sauf sept exceptions explicitement documentées dans `supabase/config.toml` :
  `storefront` (visiteur anonyme + rate limit), `place-order` (acheteur anonyme,
  preuve de paiement vérifiée côté serveur), `stripe-webhook` et
  `stripe-webhook-secure` (authentifiés par signature), `aliexpress-fetch`,
  `conversion-suggest` et `ressel-vinted-sync` (identité vérifiée en code). Les
  14 autres fonctions sont en `verify_jwt = true`.

## 2. Secrets exposés — action immédiate

Les cinq variables suivantes étaient lues depuis le front et donc présentes dans le
bundle JavaScript. **Elles doivent être considérées comme compromises et révoquées
puis régénérées**, même après le correctif de code :

| Variable exposée | Secret | Action |
|---|---|---|
| `VITE_OPENAI_API_KEY` | Clé OpenAI | Révoquer dans OpenAI → nouvelle clé en `OPENAI_API_KEY` (Edge Function) |
| `VITE_RESEND_API_KEY` | Clé Resend | Révoquer → `RESEND_API_KEY` + `FROM_EMAIL` |
| `VITE_RAPIDAPI_KEY` | Clé RapidAPI | Révoquer → `RAPIDAPI_KEY` (Edge Function AliExpress) |
| `VITE_VERCEL_TOKEN` | Token Vercel | Révoquer → `VERCEL_TOKEN` (Edge Function builder-deploy) |
| `VITE_E2B_API_KEY` | Clé E2B | Révoquer → `E2B_API_KEY` (Edge Function builder-sandbox) |

À définir avec `supabase secrets set <KEY>=<value>` (jamais dans `.env`, jamais dans
un fichier versionné). `.env` est gitignored ; seul `.env.example` est versionné et ne
contient que des noms de variables.

**Audit final (read-only, 4 contrôles) — un blocker supplémentaire :**
- `supabase/.temp/pooler-url` était **versionné** avec un mot de passe Postgres
  intégré. Le fichier a été retiré de l'index (`git rm --cached`) et supprimé
  localement, et `supabase/.temp/` est désormais gitignored. **Le mot de passe
  doit être rotationné côté Supabase, et l'historique git doit être nettoyé**
  (opération destructive : à valider explicitement avant exécution).
- Une clé OpenAI `sk-proj-…` est présente dans deux artefacts de build ignorés
  (`src-tauri/target/release/deps/libbizfactory_lib.rlib`,
  `electron/release/win-unpacked/resources/app.asar`). Les fichiers ont été
  supprimés localement. **La clé doit être révoquée puis régénérée**, et tout
  paquet déjà distribué doit être considéré comme compromis.
- `server/.env` et `telegram-bot/.env` contiennent des secrets de service
  (correctement gitignored et non suivis) : confirmer qu'il s'agit de valeurs
  de développement, sinon les rotationner également.
- Les Edge Functions ne contiennent aucun secret en dur (57 lectures via
  `Deno.env.get`) ; le front ne lit que les variables publiques `VITE_*`.

## 3. Architecture serveur (phase 1)

### Edge Functions ajoutées

| Fonction | Rôle | Protection |
|---|---|---|
| `bizia-generate-store` | Génération de boutique via OpenAI | JWT + quota `ai` selon plan + zod |
| `bizia-generate-image` | Génération d'image via OpenAI Images | JWT + quota `ai` + zod |
| `send-email-secure` | Envoi via Resend | JWT + rate limit `email` + zod |
| `builder-deploy` | Déploiement Vercel | JWT + rate limit `vercel` + limite 10 Mo + zod |
| `builder-sandbox` | Cycle de vie E2B | JWT + rate limit `e2b` + ownership en base + zod |
| `aliexpress-fetch` (durcie) | Import produit | JWT vérifié en code (`requireUser()`), passerelle `verify_jwt = false` + rate limit `aliexpress` + validation URL |
| `storefront` | Vitrine publique d'une boutique | Sans JWT (visiteur anonyme) + zod + limite 60 req/min/IP (hash SHA-256, IP brute non persistée) + RPC en allowlist de colonnes |

### Migration SQL ajoutée

- `supabase/migrations/09_quota_rpc.sql` — table `quotas_usage` (RLS activée, aucun
  accès `anon`/`authenticated`) + RPC atomique `consume_quota_credit`.
  Le quota est verrouillé par ligne (`FOR UPDATE`), donc les appels concurrents ne
  peuvent pas dépasser le plafond.
- `supabase/migrations/10_sandbox_instances.sql` — table `sandbox_instances` avec
  `user_id`. Un utilisateur ne peut pas reconnecter ou détruire le sandbox d'un autre.
- `supabase/migrations/11_rls_licenses.sql` — remplace les policies permissives de
  `01_app_compat.sql` : plus de lecture du catalogue de clés disponibles, plus
  d'insertion ni d'activation par un utilisateur standard. L'activation passe par
  le RPC atomique `activate_license_key(p_key)` : `auth.uid()` est la seule identité
  possible, `SELECT … FOR UPDATE` sérialise les courses, et la clé + le profil sont
  mis à jour dans la même transaction. Le statut écrit est `active` (valeur valide
  de la contrainte), pas `activated` écrit par le client. Le helper
  `src/lib/licenses.ts` expose `activateLicenseKey()` sans jamais écrire dans
  `license_keys` ni `profiles` depuis le navigateur.
- `supabase/functions/admin-2fa-secure/index.ts` + migration 12 — 2FA admin côté
  serveur : JWT et rôle admin vérifiés, secrets TOTP persistés en base, codes email
  hachés (jamais renvoyés), verrou après 5 échecs. `src/lib/admin2fa.ts` n'envoie
  ni email ni identifiant utilisateur.
- `supabase/functions/stripe-webhook-secure/index.ts` + migration 13 — webhook signé
  (corps brut + `STRIPE_WEBHOOK_SECRET` obligatoire), idempotent via
  `record_webhook_event`, plan déduit uniquement du price ID Stripe configuré
  serveur (`resolvePlanFromPriceId`) puis écrit par le RPC `sync_stripe_subscription`.
  Aucune métadonnée client ni aucun `nickname` ne peut changer un plan. Les machines
  `stripe-webhook` et `admin-totp` ont été durcies et commitées dans `b642ec3` ; ce
  sont des endpoints legacy conservés pour compatibilité, non utilisés par le front.
- `supabase/migrations/14_storefront.sql` — remplace l'appel au backend custom
  (`VITE_BACKEND_URL`) par la RPC `get_public_storefront(p_subdomain)` : une seule
  requête, `security definer`, colonnes explicitement autorisées. Ne sont exposés
  ni mot de passe de boutique, ni `cost_price`/marge, ni `user_id`, ni métriques
  financières. Seules les boutiques et les produits `active` sont lisibles.
  `consume_public_rate_limit` applique la limite par visiteur via un hash SHA-256
  de l'IP et n'est accessible qu'au `service_role`. La RPC de vitrine reste
  publique pour servir de repli si l'Edge Function n'est pas déployée.
  `src/pages/StoreBySubdomain.tsx` utilise `src/lib/storefront.ts` (Edge Function
  puis repli RPC) et ne contient plus de domaine codé en dur.

> **Important** : `supabase/config.toml` est **commité** et durci dans `b642ec3`.
> Il déclare 19 fonctions : 12 en `verify_jwt = true` (dont `activate-license`,
> `admin-totp`, `admin-verify`, `admin-2fa-secure`, `send-email`, `send-email-secure`,
> `create-payment-intent`, `stripe-checkout`, les fonctions `bizia-generate-*` et
> `builder-*`) et 7 en `false` (`storefront`, `place-order`, `stripe-webhook`,
> `stripe-webhook-secure`, `aliexpress-fetch`, `conversion-suggest`,
> `ressel-vinted-sync`). `storefront` est bien en `false` : visiteurs anonymes,
> clé publishable non-JWT. Vérifier la posture lors du déploiement des fonctions.

### Quotas

| Plan | Crédits IA / mois | Plafond absolu |
|---|---|---|
| Free | 3 | 20 req/min/utilisateur/bucket |
| Starter | 10 | idem |
| Pro | 50 | idem |
| Enterprise | illimité | idem (le plafond minute reste) |

Buckets isolés : `ai`, `email`, `aliexpress`, `vercel`, `e2b`. Le plan est résolu
côté serveur depuis la table `subscriptions`.

### Front

`src/lib/edge.ts` fournit `invokeEdge()` : il utilise `supabase.functions.invoke`,
qui ajoute automatiquement le JWT et la clé publishable. Les modules `openai.ts`,
`email.ts`, `aliexpress.ts`, `deploy/vercel.ts` et `sandbox/e2b.ts` conservent leurs
signatures publiques et leur repli démonstration, mais ne contiennent plus de secret.

### Authentification (lot livré)

Le parcours de connexion a été durci côté front (voir [`AUTH_SETUP.md`](./AUTH_SETUP.md)
pour la configuration Supabase correspondante) :

- le token Cloudflare Turnstile est réellement transmis à Supabase
  (`signInWithPassword`, `signUp`, `resetPasswordForEmail`). La clé de test
  `1x0000000000000000000000000000000AA` a été supprimée : sans
  `VITE_TURNSTILE_SITE_KEY`, le widget n'est pas rendu et aucune vérification n'est
  exigée — la clé secrète reste dans le dashboard Supabase ;
- les redirections OAuth, de confirmation d'email et de reset sont dérivées de
  `VITE_SITE_URL` (`src/lib/authConfig.ts`) : aucune origine codée en dur. Les routes
  `/auth/callback` et `/reset-password` ont été ajoutées ;
- le « mot de passe oublié » n'envoie plus d'email simulé via `base44` mais appelle
  `resetPassword()` (toujours avec le même message, qu'un compte existe ou non, pour
  éviter l'énumération d'utilisateurs) ;
- les règles de mot de passe sont partagées entre inscription et réinitialisation.

La configuration serveur (providers, redirect URLs, Confirm email, Captcha secret,
templates d'email, RLS) reste à appliquer dans le dashboard Supabase — voir
`AUTH_SETUP.md`. Tant que `VITE_MOCK_MODE=true`, ces parcours utilisent le client de
démonstration et ne contactent pas Supabase.

### Vue admin temps réel (lot livré)

L'onglet « Temps réel » du dashboard admin (`src/pages/dashboard/admin/tabs/LiveTab.tsx`)
affiche les utilisateurs connectés, les inscriptions, les activations de licence, les
commandes et le journal d'activité en direct.

- `src/lib/realtime.ts` gère un **canal de présence unique** (`bf-presence`) partagé
  entre le suivi (`AuthProvider`) et la lecture (vue admin). Les données diffusées se
  limitent à `id`, `name`, `role` et à un horodatage : **aucun email, aucun token ni
  donnée sensible n'est exposé aux autres clients abonnés**. Un heartbeat de 30 s
  rafraîchit l'horodatage, et le canal est retiré à la déconnexion. La présence est
  volatile (aucune table, aucun `last_seen` persistant) : elle dépend de la connexion
  Realtime et disparaît si le client est fermé sans `signOut()`.
- le flux d'événements s'abonne aux `postgres_changes` sur `profiles`, `license_keys`,
  `orders` et `activity_logs`. Aucune écriture côté client : les événements reflètent
  uniquement des changements réellement persistés en base, et sont soumis aux policies
  RLS (un administrateur connecté peut lire ces tables ; un utilisateur standard non).
- les tables doivent être ajoutées à la publication `supabase_realtime` et la RLS
  permettre la lecture à l'administrateur, sinon le flux reste vide. La procédure
  dashboard est documentée dans [`AUTH_SETUP.md`](./AUTH_SETUP.md) : aucune migration
  n'a été appliquée automatiquement.

## 4. Reste à faire dans la phase 1

Ces points restants sont identifiés ; ils feront l'objet de commits isolés
supplémentaires, validés build + tests :

1. **`supabase/config.toml`** est désormais commité et durci (`b642ec3`) : 12
   fonctions en `verify_jwt = true`, 7 en `false` (liste en §1 et §3). Les sept
   exceptions sont justifiées une par une — vitrine/commande anonymes, webhooks
   signés, et identité vérifiée en code (`requireUser()`, CORS extension). Reste
   à faire : **redéployer** les functions durcies, le projet live exécutant encore
   les versions antérieures.
2. **Brancher le front sur le RPC licence** : les envois d'email côté client
   (`data.sendEmail` / `base44.sendEmail`) ont été remplacés par les 3 appels à
   `send-email-secure` dans `CheckoutPage.tsx` et `PlanSelectModal.tsx` (lot livré,
   validé build + tests). Ces fichiers étaient prémodifiés avant la Phase 1 ;
   leur refactorisation complète a été validée séparément par l'utilisateur avant
   d'être commitée, aucun autre changement préexistant n'ayant été inclus.
   `useActivateLicenseKey()` dans `queries.ts` délègue désormais à
   `activateLicenseKey()` de `src/lib/licenses.ts` : plus d'écriture client dans
   `license_keys`/`profiles`, plus de `status: "activated"` invalide, et le hook
   inutilisé `useValidateLicenseKey()` (qui énumérait les clés disponibles, rendu
   inopérant par la migration 11) a été supprimé. Lot livré et validé build + tests.
   La génération admin de clés reste côté client (`useGenerateLicenseKey`, avec
   `Math.random()`) : à déplacer dans une Edge Function dans un lot ultérieur.
   `AccessModal.tsx` (lot livré) ne écrit plus dans `license_keys` : il redirige vers
   `/license-activation?key=...` et délègue l'activation à `activateLicenseKey()`
   (RPC atomique). Auparavant, un écrit direct `status: "active"` était effectué
   après inscription ; la migration 11 le bloque désormais côté base.
   
   
3. **Admin 2FA (lot livré)** : `admin-2fa-secure` vérifie le JWT et le rôle admin
   côté serveur, persiste les secrets TOTP en base, hache les codes email avec
   `SHA-256` salé par l'`user_id`, ne renvoie jamais de code au client et verrouille
   après 5 échecs (migration 12 + `src/lib/admin2fa.ts`). `AdminVerifyModal.tsx` est
   rebranché sur ce helper : plus de `fetch` direct, plus de `localStorage`, plus de
   mode mock acceptant n'importe quel code, et aucun email transmis (identité prise
   depuis le JWT). Échec fermé si le serveur ne répond pas.
4. **Stripe (rebranchement runtime)** : le webhook signé et idempotent est prêt.
   Les deux machines `stripe-webhook` et `stripe-webhook-secure` résolvent désormais
   le plan depuis les price IDs configurés côté serveur (`resolvePlanFromPriceId`,
   plus de repli `nickname`), et ont été durcies/committées dans `b642ec3`. Reste à
   faire : **pointer l'endpoint Stripe vers `stripe-webhook-secure`**, définir
   `STRIPE_STARTER_PRICE_ID`, `STRIPE_PRO_PRICE_ID`, `STRIPE_ENTERPRISE_PRICE_ID`
   côté serveur, puis vérifier qu'aucun chemin client ne peut écrire dans
   `subscriptions`.
5. **CSP / environnement (lot livré)** : `index.html` est env-driven (tokens
   `VITE_CSP_*` remplacés au build), n'a plus de script inline — le nettoyage des
   service workers est dans `public/unregister-sw.js` — et n'a plus `localhost`,
   `api.openai.com` ni `'unsafe-inline'` dans `script-src`. `scripts/build-csp.mjs`
   (validé par `src/test/csp.test.ts`) filtre les sources : une variable
   d'environnement ne peut injecter ni directive supplémentaire ni
   `'unsafe-inline'`/`'unsafe-eval'`. `scripts/generate-security-headers.mjs` lit
   `.env`/`.env.local` et produit les en-têtes pour Vercel, Netlify et
   `public/_headers` (dry-run par défaut). `vercel.json`, `netlify.toml` et
   `public/_headers` ont été régénérés et commités : **ils contiennent la CSP
   résolue de l'environnement courant et doivent être régénérés à chaque
   changement d'environnement** (`node scripts/generate-security-headers.mjs
   --write`). Les variables `VITE_CSP_*` doivent être définies dans l'env de build,
   sinon Vite laisse les tokens littéraux (échec fermé). Sur l'hébergement retenu (O2Switch/Apache), `public/.htaccess` ne définit **aucune** CSP : la meta CSP de `index.html` est donc la seule source active. Les fichiers d'en-têtes générés ne s'appliquent qu'en cas de bascule vers Netlify/Vercel — un seul mécanisme doit être actif à la fois.
6. **Dette dépendances (lot appliqué)** : `npm audit fix` (sans `--force`) a fait
   passer le total de 50 à 20 vulnérabilités (2 low, 4 moderate, 13 high, 1 critical),
   dont la montée de `@supabase/supabase-js` vers 2.119.0. Build et tests validés
   après mise à jour. **Restent 20 vulnérabilités** : la chaîne `electron-builder`
   (10 paquets, correction uniquement en version majeure 26.x, à traiter hors phase 1)
   et `xlsx` / SheetJS (aucun correctif disponible — à remplacer par une alternative
   maintenue). `package.json` et `package-lock.json` sont commités avec leur état
   préexistant (dépendances three.js, @supabase/ssr) conformément à l'accord donné.
7. **Supabase live** : les migrations 09 à 19 n'ont pas encore été appliquées au projet
   `cxjjvedlfalkrtmghiqr` (accès Management API refusé : `403 — account does not
   have the necessary privileges`). Tant qu'elles ne sont pas appliquées,
   les Edge Functions renverront `quota_exceeded`/`server_config` et les RPC
   `activate_license_key`, `activate_pack_key`, `consume_quota_credit`,
   `record_webhook_event`, `sync_stripe_subscription`, `reserve_store_checkout`,
   `finish_store_checkout` et `get_public_storefront` n'existeront pas (erreurs
   `PGRST202`/`PGRST205`).
   La vitrine `StoreBySubdomain` retombe sur la RPC Supabase existante tant que
   l'Edge Function `storefront` n'est pas déployée, mais cette RPC fait partie de
   la migration 14. **Bloquant avant mise en production.**

## 5. Vérification

```bash
npm run lint                       # 0 erreur, 786 avertissements historiques
npx tsc -b --pretty false          # 0 erreur
npm test -- --run --maxWorkers=2   # 37 fichiers, 277 passés, 1 ignoré
npm run build                      # OK, chunk max 430,85 kB
```

La suite couvre également :

- la vitrine internationalisée (`landingPremiumI18n.test.tsx`) : les six langues
  sont renseignées pour chaque clé `lp.*`, les placeholders sont identiques d'une
  langue à l'autre, `t()` ne renvoie jamais la clé brute, et le HTML injecté via
  `dangerouslySetInnerHTML` est limité à `<strong>` et `<br>` ;
- la conservation de la destination après authentification (`authFlows.test.ts`) :
  `safeNextPath` refuse les URL open-redirect, `setPostAuthRedirect` et
  `consumePostAuthRedirect` fonctionnent avec `sessionStorage` ;
- les headers CSP générés (`csp.test.ts`) : 8 tests, aucune origine codée en dur
  dans `index.html` ou `scripts/build-csp.mjs`, Stripe présent dans les deux
  directives script/frame ;
- l'activation de pack (`licenseRpc.test.ts`) : la RPC dédiée ne touche jamais
  `profiles.license_key`.

Le sweep Lighthouse final couvre neuf pages (§ 6.9 de
`docs/QA_DEPLOYMENT_READINESS.md`) : accessibilité / best-practices / SEO à 1
sur chaque page, sans échec. Les correctifs (nom accessible de la marque,
`main` unique, `robots.txt`, contrastes, ordre des titres) n'introduisent
aucune origine codée en dur ni assouplissement de CSP ; `public/.htaccess`
reste sans CSP et la meta CSP de `index.html` demeure la seule source active.

Les functions Deno n'ont pas encore été lintées en runtime ; à valider avec les
droits Management API ou dans l'environnement Docker isolé.

### Audit de secret final (2026-11-24)

Analyse des 713 fichiers suivis ou non ignorés : aucun motif de clé réelle
(`postgresql://`, `sk-`, `sk_live_`, `sb_secret_`, `re_`, `rapidapi`,
`VITE_*_KEY/TOKEN=`) dans l'arbre de travail. Les seules correspondances sont
des noms de variables ou des chaînes tronquées dans la documentation, les
`.env.example` et le README du setup Docker. `.env`, `server/.env` et
`telegram-bot/.env` restent ignorés et ne doivent jamais entrer dans le repo
propre. Les rotations de l'ancienne credential DB, de la clé OpenAI et des cinq
secrets `VITE_*` restent dues avant production (§ 2).c
`supabase functions serve` puis `supabase db push` dès que l'accès Supabase sera
rétabli. La compatibilité de `npm:zod@4.4.3` et de `npm:@e2b/code-interpreter@2.4.2`
en runtime Deno doit être confirmée à ce moment-là.

Signaler un problème de sécurité : contacter l'équipe via le canal privé du dépôt,
pas une issue publique.
