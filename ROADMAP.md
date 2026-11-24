# Roadmap — BizFactory.ai

Ordre de priorité : **sécuriser → focaliser → rendre vendable → différencier.**
Aucune phase suivante ne démarre sans validation explicite (`npm run build` +
`npm test -- --run` verts) de la phase en cours.

## Phase 1 — Sécurité (code livré ; actions serveur en attente)

Objectif : plus aucun secret dans le front, plus aucune décision de droits ou de
plan prise côté client.

Tous les lots de code ont été validés (`npm test -- --run` + `npm run build`) et
commités isolément, sans inclure les changements préexistants de l'arbre de
travail :

| # | Lot | Commit | État |
|---|-----|--------|------|
| 1 | Helpers partagés + migrations quotas/sandbox + Edge Functions proxy IA / email / Vercel | `5fdf909` | livré |
| 2 | Licence : RPC atomique serveur + suppression de l'énumération des clés | `47df21b` | livré |
| 3 | Admin 2FA vérifiée côté serveur | `34fa2dc` | livré |
| 4 | Stripe : webhook signé et idempotent | `8bcd15d` | livré |
| 5 | CSP env-driven + suppression du script inline | `8e7ebf8` | livré |
| 6 | Activation licence via RPC serveur (front) | `f6bf731` | livré |
| 7 | Durcissement 2FA admin + régénération des en-têtes | `4a29e4f` | livré |
| 8 | Correctifs npm audit non cassants | `ee53993` | livré |
| 9 | Vitrine publique hors backend custom | `94bafd0` | livré |
| 10 | Emails checkout via la fonction sécurisée | `fecc62f` | livré |
| 11 | Hook d'activation licence via RPC serveur | `ccda4b5` | livré |
| 12 | Runbook de déploiement production | `9e8a16a` | livré |
| 13 | Sélecteur de langue de la landing réellement servie (`LandingPremium`) | `c5b07e4` | livré |
| 14 | Connexion : captcha transmis, OAuth/reset env-driven, vraie réinitialisation | `f82fa04` | livré |
| 15 | Page bloquante waitlist configurable + accès bêta admin protégé | `71ff377` | livré |
| 16 | Ouverture de la bêta fixée au 1er janvier 2027 à 00h | `259cd70` | livré |
| 17 | Refonte waitlist sobre : preuves inventées supprimées, palette resserrée | `3331d32` | livré |

### Cadrage waitlist (validé)

- Raison : attendre le lancement. Audience : curieux du projet.
- Actions retenues : laisser son e-mail **et** payer un accès anticipé. Le bouton
  payant mène à `/pricing` ; aucun prix ni offre n'est inventé sur la waitlist.
- Présentation actuelle conservée et améliorée, ambiance actuelle conservée,
  violet gardé avec palette resserrée. Aucune preuve affichée (ni chiffre, ni
  témoignage, ni logo) tant que rien n'est vérifiable.
- Direction visuelle figée dans [`DESIGN.md`](./DESIGN.md) (périmètre waitlist
  uniquement).
- Pas de domaine à ce jour : localhost et URL Supabase conservés, aucun domaine
  codé en dur.

La configuration Supabase correspondante (providers, redirect URLs, templates,
Captcha secret, RLS) est documentée dans [`AUTH_SETUP.md`](./AUTH_SETUP.md) et reste
à appliquer côté dashboard.

### Reste à faire (actions serveur, bloquées)

Ces points ne sont pas du code front et nécessitent un accès ou une décision
externe. Voir `SECURITY.md` et `docs/DEPLOYMENT_RUNBOOK.md`.

- [ ] appliquer les migrations Supabase 09 à 17 (accès Management/Postgres absent),
  dont `16_store_catalog.sql` et `17_store_publication.sql` ;
- [ ] déployer les Edge Functions manquantes et la version corrigée de
      `place-order` (voir `docs/CONVERSION_JOURNEY.md`) ;
- [ ] définir `PUBLIC_APP_URL` : sans elle, `place-order` répond `503 app_url_missing` ;
- [ ] vérifier le RLS des tables `profiles`, `license_keys`, `subscriptions` ;
- [ ] révoquer les 5 clés anciennement exposées dans le front ;
- [ ] définir les secrets serveur Stripe, réorienter l'endpoint vers
      `stripe-webhook-secure` et confirmer qu'aucun chemin client n'écrit dans
      `subscriptions` ;
- [ ] valider `supabase/config.toml` (`verify_jwt`, fonction `storefront`) ;
- [ ] linter/tester les Edge Functions Deno en runtime ;
- [ ] DNS : aucun domaine en place à ce jour. Le jour où il sera acheté :
      O2Switch pour le nom, apex `A`, `www` et `*` `CNAME`, délégation
      `_acme-challenge` vers les nameservers Vercel — valeurs exactes copiées
      depuis l'UI Vercel, aucun domaine codé en dur.

## Lot vitrine / langue (en attente de validation)

Correctif du sélecteur de langue : la page réellement servie à `/`
(`src/pages/LandingPremium.tsx`) bascule désormais entièrement en `fr`, `en`,
`es`, `de`, `it` et `pt`.

- dictionnaire dédié `src/lib/landingPremiumI18n.ts` (258 clés `lp.*`, six
  langues), fusionné dans `src/lib/i18n.tsx` ;
- `t()` ne renvoie jamais une clé brute (repli final `""`) ;
- `it`/`pt` traduisent la landing et replient vers `fr` pour le reste de l'app ;
- meta SEO canonique env-driven (`VITE_SITE_URL`, repli `window.location.origin`) ;
- tests `src/test/landingPremiumI18n.test.tsx` : six langues, présence des clés,
  placeholders, HTML limité à `<strong>`/`<br>`.

`npm test -- --run` (état à ce commit) : 33 fichiers / 237 tests verts,
1 ignoré (238). `npm run build` : vert.

## Phase 2 — Focalisation (en cours — lots 1 à 4 livrés)

Avancement :

- [x] flags serveurs dans `site_settings.global_feature_flags`, avec cache local
  et repli hors Supabase (lot 1) ;
- [x] navigation en parcours numéroté de cinq étapes, outils secondaires repliés
  et barre mobile alignée (lot 2) ;
- [x] panneau admin « Feature Flags » branché sur les vrais flags, avec toast
  d'erreur et préservation de la clé `waitlist` (lot 3) ;
- [x] positionnement « une boutique prête à vendre en 5 minutes » dans les
  métadonnées, le SEO, les signatures d'email et le README (lot 4) ;
- [x] persistance réelle des flags en production : SQL waitlist appliqué et
  vérifié sur le projet Supabase (flag `waitlist` actif et lu via l'API REST).

Objectif : un message clair, une promesse, un parcours.

- Choisir et verrouiller le positionnement : **« une boutique prête à vendre en
  5 minutes »**. Tout ce qui ne sert pas cette promesse est masqué, pas supprimé.
- Masquer les modules secondaires (Ressel étendu, AliExpress, extensions, admin
  profond) derrière des feature flags serveur, activables par plan.
- Nettoyer la navigation du dashboard pour faire émerger le parcours principal :
  idée → boutique générée → produits → paiement → mise en ligne.
- Remplacer les textes génériques du template Vite dans `README.md`, les titres
  de pages et les métadonnées.

## Corrections du parcours de conversion (chantiers 1 à 6)

Objectif : rendre vérifiable la promesse « une boutique prête à vendre en 5 minutes »
sur le parcours description produit → première commande. Chaque lot a été commité
isolément via index temporaire, sans push et sans inclure les changements
préexistants de l'arbre de travail.

| # | Correction | Commit | État |
|---|---|---|---|
| 1 | Catalogue enregistré par la RPC atomique `save_store_catalog` ; plus aucune écriture navigateur dans `stores`/`products` ; idempotence stable par brief | `9501a47` | livré et validé |
| 2 | Publication vérifiée : `publish_store_catalog` puis lecture publique confirmée avant affichage du lien ; déploiement Vercel au statut réel `ready`, sans repli mock ni URL fabriquée | `c44a452` | livré et validé |
| 3 | Une seule commande par clé d'idempotence ; `place-order` exige `PUBLIC_APP_URL` valide en http(s) (`app_url_missing` / `app_url_invalid`) au lieu d'inventer une origine | `6a64c30` | livré et validé |
| 4 | Barre mobile du parcours vendeur pilotée par la route ; `-1` = aucune étape active hors parcours ; espacement adapté aux écrans étroits | `1572297` | livré et validé |
| 5 | Configuration E2E, preuves et mesures de durée rassemblées dans `docs/CONVERSION_JOURNEY.md` ; variables de test documentées | `0487245` | livré et validé |
| 6 | Scénario final en cinq lignes pour trois vendeurs illustratifs, README/roadmap alignés sur les résultats | ce lot | en cours |

Les deux durées sont mesurées séparément par le helper E2E : `timeToPublicLinkMs`
(jusqu'à la lecture publique confirmée) et `timeToConfirmedOrderMs` (jusqu'à la
commande confirmée). Aucun seuil n'est codé en dur et aucun chiffre n'est affirmé
tant que le test réel n'a pas été exécuté avec les accès de test. Détails, preuves
et opérations de production : [`docs/CONVERSION_JOURNEY.md`](./docs/CONVERSION_JOURNEY.md).

## Phase 3 — différenciateur : boutique prête à vendre en 5 minutes

Objectif : tenir littéralement la promesse, de la landing au déploiement.

Parcours cible :

1. **0:00 — Brief** : une phrase (niche + produit + ton). Aucun formulaire long.
2. **0:30 — Génération** : Bizia produit nom, identité, 5-8 produits, prix en EUR,
   textes et visuels. Quota IA vérifié serveur.
3. **1:30 — Aperçu live** : sandbox E2B avec la vraie boutique, modifiable par
   dialogue. Le client voit le résultat avant de payer.
4. **3:00 — Paiement** : choix du plan, checkout Stripe, clé de licence envoyée.
5. **4:00 — Activation** : la licence active le profil, la boutique est persistée
   dans Supabase.
6. **5:00 — Mise en ligne** : déploiement via Edge Function + sous-domaine
   `*.<domaine client>` configuré par variables d'environnement.

Conditions techniques à réunir avant livraison :

- [ ] migrations 09 à 17 appliquées en production (dont `16_store_catalog.sql`
      et `17_store_publication.sql`) ;
- [ ] Edge Functions déployées, y compris `storefront` et la version corrigée
      de `place-order` ;
- [ ] `PUBLIC_APP_URL` configurée pour le retour Stripe (aucune URL fabriquée) ;
- [ ] secrets serveur positionnés dans Supabase et anciennes clés révoquées ;
- [ ] arbitrage **Express vs Supabase/Edge Function** pour `StoreBySubdomain.tsx`
  (dépendance actuelle à `VITE_BACKEND_URL`, absent sur Vercel) ;
- [ ] webhook Stripe signé comme seule source de changement de plan ;
- [ ] DNS : pas encore de domaine. Cible : O2Switch pour le nom, apex `A`, `www`
  et `*` `CNAME`, délégation `_acme-challenge` vers les nameservers Vercel —
  valeurs exactes copiées depuis l'UI Vercel, aucun domaine codé en dur ;
- [ ] feature flags serveur pour masquer le reste sans casser les données.

## Phase 4 — Rendable

Objectif : pouvoir vendre sans honte ni promesse fausse.

- [x] README, SECURITY.md et ce ROADMAP alignés sur l'état livré (passe documentation `b642ec3`+) ;
- [ ] captures du parcours réel en 5 minutes (aucune capture inventée à ce jour) ;
- [ ] page tarifs cohérente avec les quotas réellement appliqués ;
- [x] test e2e du parcours complet écrit (`src/test/liveConversionJourney.ts`) :
      catalogue → publication vérifiée → commande → stock → rejeu, avec deux
      durées mesurées séparément ;
- [ ] exécution du test e2e réel (base de test + Stripe test) : garde inactive
      faute d'accès, voir `docs/CONVERSION_JOURNEY.md` ;
- [ ] tableau de bord des quotas et coûts par utilisateur pour éviter les
  mauvaises surprises financières.

## Décisions d'architecture déjà prises

- Hébergement production cible : **Vercel**. DNS cible : **O2Switch** (domaine
  seul, gestion DNS conservée là-bas ; repli nameservers Vercel si les `NS` sont
  refusés). Aucun domaine acheté à ce jour : configuration à appliquer plus tard.
- Backend : **Supabase Edge Functions (Deno)**. `service_role` réservé aux écritures
  serveur. JWT vérifié via `auth.getUser()` / `auth.uid()`.
- Quotas : Free 3, Starter 10, Pro 50, Enterprise illimité + plafond absolu
  20 req/min/utilisateur, buckets séparés.
- Commit strategy : petits commits isolés, un par tâche, validés build + tests.
- Aucun domaine codé en dur : tout passe par variables d'environnement.
