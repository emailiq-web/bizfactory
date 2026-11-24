# Plan de production — BizFactory / Ressel

Date : 2026-11-24.

Source : plan complet transmis par l'utilisateur. Ce document est le
**référentiel des chantiers restants** ; `docs/QA_DEPLOYMENT_READINESS.md`
reste le relevé daté des contrôles et des blocages externes. Il ne remplace
ni un audit fonctionnel écran par écran, ni les tests en conditions réelles :
aucun point n'est considéré livré tant qu'il n'a pas été vérifié sur
l'environnement de production.

Légende : **[FAIT]** corrigé dans le code et couvert par des tests ;
**[PARTIEL]** correction locale ou tests unitaires seulement ;
**[À FAIRE]** non implémenté ; **[EXTERNE]** dépend d'un accès, d'un secret
ou d'un prestataire non disponible ici.

---

## 1. Sécurité et accès

- **[FAIT]** Seul le serveur confirme un paiement, active un plan ou enregistre un achat abouti : catalogue whitelist, montants et price IDs serveur, `confirmPayment({ redirect: "always" })`, délivrance après vérification, `activate_free_plan()` via RPC.
- **[FAIT]** Isolation Ressel : `getTable(t, id, userId)` filtre sur `user_id`, création impose l'utilisateur, PATCH retire `user_id`/`id`, contrôleur passe `req.userId!`, schémas `.partial()` branchés.
- **[FAIT]** Données admin : secrets 2FA dans `admin_2fa_state`, hachage lié à l'utilisateur, verrou après 5 échecs, `verify-totp` fail-closed, preuve récente côté serveur (`requireRecent2fa`), rôle relu en base via `admin_set_user_role()`.
- **[FAIT]** La preuve 2FA est consommée par un `UPDATE ... WHERE admin_verified_at > now() - interval '15 minutes'` unique ; le prédicat est réévalué sous verrou ligne, donc deux appels concurrents ne peuvent pas l'utiliser deux fois (tests de contrat `migrationHardening.test.ts`, contrôle live décrit au § 2.1 du runbook).
- **[FAIT]** Parrainages : lecture seule pour `authenticated` ; `status`, `reward_credited`, `reward_amount` et `converted_at` ne sont plus écrivables depuis le navigateur (écritures par `service_role` / RPC).
- **[EXTERNE]** Droits Supabase réellement appliqués : comparer les règles live avec les migrations locales (`pg_policies`, `has_table_privilege`, `prosecdef`) via les requêtes du runbook § 2, y compris la concurrence de la preuve 2FA. `supabase migration list --linked` renvoie 403 : seul un contrôle manuel sur le projet canonique peut confirmer les migrations 09–22.
- **[FAIT]** Import AliExpress et serveur de rendu : HTTPS et hôte exact exigés, sans credentials/port/query, nouvelle vérification de l'URL finale après redirection ; render-server fail-closed, écoute loopback, DNS public requis, blocage des IP privées et des ressources tierces.
- **[FAIT]** Exports CSV et XLSX : cellules commençant par `=`, `+`, `-`, `@`, tab ou CR neutralisées, y compris après espaces ; les nombres signés restent des nombres. Fonctions pures `spreadsheetSafe`, `csvCell`, `buildCsv` couvertes par tests.
- **[EXTERNE]** Clés et secrets : confirmer que les secrets restent côté serveur et **rotation** des anciennes clés exposées (OpenAI, RapidAPI, Vercel, E2B, credential DB, `sb_secret_…`). **Resend est tourné le 2026-11-25** : nouvelle clé « Full access » posée dans `RESEND_API_KEY` sans affichage, ancienne clé `Onboarding` supprimée chez Resend, envoi waitlist prouvé et rejeu idempotent (§ 12.7 du runbook). Supprimer une ligne ne suffit pas : l'historique et les anciens bundles restent concernés.
- **[PARTIEL]** Tests entre deux comptes : couverture unitaire de l'ownership et des écritures clientes interdites (`securityHardening.test.ts`) ; le test E2E avec deux vrais comptes sur environnement de test reste à faire (§ 17).

## 2. Paiements, abonnements et licences

- **[FAIT]** Prix, réductions et plans calculés/validés côté serveur ; le navigateur envoie `flow` + `productId`, jamais de montant.
- **[FAIT]** `place-order` exige `sk_live_…` pour `mode: "live"` et refuse `sk_test_…` ; l'action `receipt` interroge Stripe et vérifie `livemode`, préfixe de session, `store_id`, `payment_status`, devise et montant avant de renvoyer une commande `paid`. Une URL de paiement ou une simple ligne de commande n'est jamais une preuve.
- **[PARTIEL]** Chaque achat relié à une confirmation de paiement réelle : PaymentIntent + `confirm-payment` validé (Test 1) et Checkout Session + webhook signé (Test 2 en Docker isolé). Reste à rejouer sur le projet canonique avec des clés live. **Aucun encaissement réel ne doit être accepté avant ce rejeu** : commande payée, webhook signé reçu et versement au bon marchand vérifiés de bout en bout.
- **[À FAIRE]** Traitement explicite des paiements réussis, échoués, expirés et remboursés.
- **[FAIT le 2026-11-25]** Secret Supabase `PUBLIC_APP_URL` corrigé : `https://bizfactory.fr`. Empreinte SHA-256 observée dans le dashboard : `28dadb9a89ee71e88976d7455b7fac553b493e99b2d3a6f0ec5aa9cad08abe27`, qui correspond exactement à cette URL (l'ancienne empreinte correspondait à `http://localhost:5173`).
- **[FAIT le 2026-11-25]** Le secret Supabase `STRIPE_SECRET_KEY` utilise une clé **live renouvelée** (ancienne clé révoquée par Stripe, expiration programmée). Preuve comportementale sur `POST /functions/v1/place-order`, action `receipt`, avec sessions fictives : `cs_live_…` passe le contrôle de mode puis échoue côté Stripe sur une session inexistante, tandis que `cs_test_…` est refusé `409 payment_mode`. Aucune valeur de clé n'a été affichée ni écrite dans le dépôt.
- **[FAIT le 2026-11-25]** Webhook live importé depuis le mode test : destination `we_1UfUfzAxbsG4Adf3FWaYNCRA`, URL `https://cxjjvedlfalkrtmghiqr.supabase.co/functions/v1/stripe-webhook-secure`, statut **Actif**, 4 événements (`checkout.session.completed`, `checkout.session.expired`, `customer.subscription.updated`, `customer.subscription.deleted`), 0 % d'erreur. L'ancien endpoint sandbox `we_1Uf2nsAxbsG4Adf3HqY6BUm0` est **Désactivé**. Le secret Supabase `STRIPE_WEBHOOK_SECRET` a été aligné sur la clé de signature de la destination live : comparaison SHA-256 `match: true` (valeur non conservée). Reste à prouver la réception d'un événement signé en production et l'idempotence (déjà vérifiée en local).
- **[FAIT partiel le 2026-11-25]** `place-order` a été déployé via le dashboard Supabase (toast `Successfully updated edge function`) avec les helpers de mode de paiement inlinés. La CLI échoue avec `403 — account does not have the necessary privileges` : utiliser le dashboard pour les Edge Functions. Le code durci reste à synchroniser depuis le miroir propre avant le rebuild final.
- **[FAIT le 2026-11-25]** Les quatre functions e-mail/webhook (`send-email-secure`, `send-email`, `stripe-webhook-secure`, `stripe-webhook`) ont été redéployées en versions autonomes, sans import `../_shared/…`, et sont `ACTIVE` avec les bons réglages `verify_jwt` (`true` pour e-mail, `false` pour webhooks). Sondes négatives en production : `401` sans JWT sur les fonctions e-mail et `400 invalid_signature` sans `stripe-signature` sur les webhooks. Détail et empreintes au § 12.8 du runbook. La réception d'un événement Stripe signé reste à prouver séparément.
- **[À FAIRE — point ouvert]** Le frontend servi sur `bizfactory.fr` n'embarque aucune clé publique Stripe (0 occurrence de `pk_live_`/`pk_test_` dans les 14 chunks servis). Il faut injecter `VITE_STRIPE_PUBLISHABLE_KEY` en `pk_live_…` au build, reconstruire `dist/` et le déployer avant tout parcours de paiement réel.
- **[FAIT]/[EXTERNE]** Licences et packs délivrés après vérification (RPC `activate_license_key`, `activate_pack_key`, `issue_payment_license`) ; activation effective à confirmer avec les migrations appliquées.
- **[À FAIRE]** Tester expiration, révocation, renouvellement et changement de plan.
- **[À FAIRE]** Afficher le plan réel, la prochaine échéance et l'historique des paiements.
- **[À FAIRE]** Relier les remboursements au prestataire et conserver l'historique.
- **[À FAIRE]** Retirer les moyens de paiement annoncés mais non connectés (PayPal, crypto, virement, Wise) jusqu'à leur intégration vérifiée.
- **[FAIT]** Le statut « remboursée » n'est plus sélectionnable comme si un changement de statut déclenchait un remboursement (`Orders.tsx`).

## 3. Commandes et livraison

- **[FAIT]** Un changement de statut n'est affiché qu'après confirmation de la base ; message de réessai en cas d'échec ; erreur de chargement visible (`Orders.tsx`).
- **[À FAIRE]** Parcours complet : commande reçue → paiement confirmé → préparation → expédition → livraison.
- **[À FAIRE]** Séparer statut de paiement et statut de préparation ; vérifier les transitions autorisées.
- **[À FAIRE]** Transporteur, numéro de suivi, date d'expédition.
- **[À FAIRE]** Historique des changements avec date et auteur.
- **[À FAIRE]** Cas d'annulation, remboursement et retour.
- **[À FAIRE]** Mise à jour du stock à chaque étape concernée.
- **[À FAIRE]** Recherche, filtres, pagination et export fiables.

## 4. Solde, retraits et finances BizFactory

- **[À FAIRE]** Solde fondé sur les paiements réellement encaissés, pas sur toutes les commandes.
- **[À FAIRE]** Déduire remboursements, frais, montants déjà versés et autres mouvements.
- **[À FAIRE]** Distinguer en attente / disponible / déjà versé.
- **[À FAIRE]** Connecter les retraits au prestataire réellement choisi, avec statuts demandé / en cours / effectué / échoué.
- **[À FAIRE]** Historique des mouvements et des virements ; frais et délais vérifiés auprès des prestataires.
- **[À FAIRE]** Ne pas présenter comme actifs PayPal, bancaire, Wise ou crypto tant qu'ils ne sont pas intégrés et vérifiés.

## 5. Création et publication de boutique

- **[À FAIRE]** Identifier produits et données de démonstration dans le builder ; empêcher la publication accidentelle de prix aléatoires ou de stocks inventés.
- **[À FAIRE]** Relier la création aux vraies données du compte ; vérification avant publication (nom, produits, prix, stock, livraison, paiement, contact).
- **[À FAIRE]** Afficher les erreurs de publication et leur cause ; vérifier le lien public après publication.
- **[À FAIRE]** Mise en pause et republication fiables.
- **[À FAIRE]** Domaines personnalisés, DNS et HTTPS selon l'hébergement retenu (O2Switch pour le front et le DNS).
- **[À FAIRE]** Tester le parcours client complet sur ordinateur et mobile.

## 6. Produits, catalogue et stock

- **[FAIT local / non appliqué]** Migration `30_store_catalog_stock_ops.sql` draftée (upsert/archive/import catalogue, transitions commande serveur, réapprovisionnement remboursement idempotent) ; incluse dans `supabase/setup/00_SETUP_ALL.sql` mais non appliquée à la base distante sans confirmation explicite.
- **[FAIT local / non déployé]** Dashboard produits : écritures catalogue via `upsertStoreProduct`/`archiveStoreProduct`, import CSV avec mapping/aperçu/doublons via `importStoreProducts`, marge via `src/lib/margin.ts`, pagination/chargement/erreur visibles ; publication conservée derrière `publishAndVerifyStore`.
- **[FAIT local / non déployé]** Dashboard commandes : transitions via RPC serveur `transitionStoreOrder` ; erreurs Edge/statuts invalides/refus remboursement non confirmé remontées en UI (pas de faux succès).
- **[FAIT local / non déployé]** Storefront/publication : erreurs Edge/429/5xx propagées (pas de masquage en « boutique introuvable ») ; checkout remonte explicitement rate-limit/indisponibilité sur confirmation et lecture panier.
- **[FAIT local / non déployé]** Remboursements Stripe : helper partagé `applyStoreRefund` branche sur `restock_store_order_by_payment` uniquement pour événements pertinents avec `payment_intent` prouvé (aucun fallback sur l'id d'objet Stripe, pas de restock sans `payment_intent`) ; tests Vitest ciblés ajoutés.
- **[À FAIRE]** Mêmes données produit dans dashboard, vitrine et checkout à valider bout en bout sur la base réelle (migration 30 appliquée, fonctions déployées).
- **[À FAIRE]** Distinguer brouillons et produits publiés dans tout le parcours (vitrine/checkout) après déploiement.
- **[À FAIRE]** Réservation de stock pendant le paiement, libération sur expiration/échec, réapprovisionnement sur annulation et remboursement à prouver en environnement réel (webhook signé `livemode=true`, `payment_status='paid'`, stock -1 puis réapprovisionnement).
- **[À FAIRE]** Alertes de stock faible réellement calculées.
- **[À FAIRE]** Contrôles variantes/images/édition avancée et validation mobile du parcours client complet.

## 7. Tableaux de bord et statistiques

- **[À FAIRE]** Chiffre d'affaires issu des ventes encaissées ; exclure ou distinguer tests, annulées et remboursées.
- **[À FAIRE]** Définitions identiques dans tous les écrans ; périodes de comparaison cohérentes.
- **[À FAIRE]** Date de dernière mise à jour et données manquantes visibles ; pas de `NaN`, ni division par zéro, ni chiffre fictif.
- **[À FAIRE]** Remplacer les cartes décoratives par des actions utiles : commandes à préparer, stock faible, erreur de paiement, boutique à terminer.
- **[À FAIRE]** Chargement progressif et erreurs explicites, pas confondues avec une liste vide.

## 8. Ressel : achat, revente et rentabilité

- **[À FAIRE]** Relier produit repéré → achat → stock → annonce → vente → expédition.
- **[À FAIRE]** Enregistrer prix d'achat, frais de plateforme, port et autres coûts ; calculer bénéfice et marge à partir des données disponibles.
- **[FAIT]** Un coût d'achat absent reste inconnu (`null`) et la marge n'est pas inventée dans l'import CSV ; suppose la migration autorisant les coûts inconnus appliquée à la base utilisée.
- **[À FAIRE]** Distinguer estimation et gain effectivement encaissé ; signaler les coûts manquants ; prix de vente minimal selon marge cible.
- **[À FAIRE]** Filtres plateforme, statut, produit, période ; ventes et retours rattachés au bon article ; calculs corrects avec plusieurs articles par commande.

## 9. Ressel : import, export et rapports

- **[À FAIRE]** Détection des doublons à l'import ; téléchargement des lignes refusées avec leurs erreurs.
- **[À FAIRE]** Imports volumineux : progression, reprise, résultat détaillé.
- **[FAIT]** Format CSV commun et sûr dans toute l'application (protection contre les formules).
- **[À FAIRE]** Exports conformes aux filtres et au compte ; rapports PDF annoncés créés ou explicitement indiqués comme indisponibles.
- **[À FAIRE]** Devises et périodes vérifiées dans les rapports ; tests avec Excel et autres tableurs.

## 10. Ressel : plateformes et synchronisations

- **[À FAIRE]** Réunir « Connecteurs » et « Plateformes connectées » autour d'un état réel.
- **[À FAIRE]** Supprimer statuts connectés, chiffres et synchronisations fictifs.
- **[À FAIRE]** Définir par plateforme les fonctions possibles : import, publication, suivi ou ouverture manuelle.
- **[À FAIRE]** Connecter les plateformes retenues avec des accès autorisés ; afficher compte lié, permissions, dernière synchronisation et erreurs.
- **[À FAIRE]** Reconnexion, déconnexion, nouvelle tentative ; éviter les doublons et expliquer les conflits ; prévoir le mode manuel.
- **[EXTERNE]** Faisabilité et coût de chaque intégration à vérifier individuellement auprès de chaque plateforme et avec les comptes de l'utilisateur.

## 11. Ressel : alertes, prix et outils IA

- **[FAIT]** Les alertes chargées après l'ouverture de la page sont prises en compte ; erreurs de lecture ou de marquage affichées (`ResselAlerts.tsx`).
- **[À FAIRE]** Relier chaque alerte à une source réelle et expliquer son apparition ; corriger le suivi des alertes lues pour toutes les sources.
- **[À FAIRE]** « Appliquer un prix » devient une modification vérifiée avec confirmation ; distinguer suggestion et prix réellement modifié.
- **[À FAIRE]** Historique et limites de prix pour le repricing.
- **[À FAIRE]** Estimateur photo branché sur un vrai traitement de l'image, ou estimateur manuel ; afficher hypothèses et données utilisées.
- **[PARTIEL]** Le chatbot ne présente plus PayPal/Apple Pay/Google Pay comme acceptés : la réponse sur les paiements est alignée sur `ResselPayments.tsx` (carte via Stripe uniquement) et un avertissement « réponses de démonstration » est visible. Reste à brancher les réponses sur la configuration réelle de la boutique et à signaler service indisponible / crédits manquants (`ResselChatbot.tsx`, test `paymentMode.test.ts`).

## 12. Factures, TVA et rapprochement

- **[À FAIRE]** Remplacer les exemples figés des pages paiements et rapprochement par des données réelles ; connecter l'import des relevés si conservé.
- **[À FAIRE]** Rapprochement vérifiable transaction ↔ commande ; factures créées à partir des vraies données de vente et du vendeur.
- **[À FAIRE]** Aperçu et validation avant génération ou envoi ; taux fiscaux configurables et vérifiables ; hypothèses et informations manquantes affichées.
- **[À FAIRE]** Devise réelle unique (pas de mélange euros/dollars) ; aucun calcul fiscal non vérifié présenté comme définitif.

## 13. Administration et sauvegardes

- **[À FAIRE]** Remplacer la page de sauvegardes simulée par l'état réel : base, fichiers, configuration ; test de restauration sur environnement séparé.
- **[À FAIRE]** Afficher échecs et date du dernier contrôle.
- **[À FAIRE]** Remplacer les indicateurs de santé fictifs par des contrôles réels.
- **[FAIT]** Le rôle admin n'est plus modifiable côté navigateur : RPC `admin_set_user_role()`. **[À FAIRE]** Centraliser les autres réglages encore limités au navigateur.
- **[À FAIRE]** Journal des actions sensibles avec date et auteur.
- **[À FAIRE]** Vérifier utilisateurs, licences, tickets, intégrations et webhooks.
- **[À FAIRE]** Invitations d'équipe avec états réels : créée, envoyée, acceptée, expirée.
- **[À FAIRE — EN FILE]** Newsletter opérationnelle. État vérifié le 2026-11-24 : l'onglet Newsletter admin n'enregistre qu'un brouillon et son bouton est désactivé ; Ressel ne crée que des campagnes `draft` ; les formulaires « Subscribe » des boutiques générées affichent seulement une alerte et ne stockent aucune adresse. Les seuls emails réellement envoyés sont transactionnels (activation/expiration de licence, alerte admin) via `send-email-secure` avec liste blanche de 3 opérations. Chantier à part entière : table d'abonnés, consentement explicite et double opt-in, envoi groupé côté serveur (`service_role`), désabonnement, résultats/erreurs affichés et conformité RGPD. À traiter après clôture de l'étape 3/7 OAuth.

## 14. Paramètres et compte utilisateur

- **[À FAIRE]** Enregistrer les modifications du profil sur le compte ; synchroniser les préférences entre appareils si nécessaire.
- **[À FAIRE]** Faire correspondre les options de notification aux notifications réellement envoyées.
- **[FAIT le 2026-11-25]** Confirmation d'inscription waitlist : la fonction `waitlist-welcome` envoie réellement un e-mail (`200 {"success":true}`) et le rejeu est idempotent (une seule requête `POST /emails` dans les journaux Resend). Rotation Resend effectuée sans exposition de secret ; détail et preuves au § 12.7 du runbook. Reste à vérifier les autres e-mails Auth et à faire valider un domaine d'expéditeur `@bizfactory.fr`.
- **[FAIT le 2026-11-25]** Les fonctions `send-email-secure` et `send-email` sont actives en production et refusent tout appel sans JWT ; les deux webhooks sont actifs et refusent tout appel sans signature Stripe. Détail au § 12.8 du runbook.
- **[FAIT le 2026-11-25]** Inscription protégée par Turnstile (`gotrue_meta_security.captcha_token`), confirmation d'e-mail réellement exigée (`mailer_autoconfirm=false`) et preuve `email_confirmed_at` vérifiée en SQL. Le chemin positif de `send-email-secure` avec `operation: "email_confirmed"` renvoie `200` et produit exactement un `POST /emails` en `200` dans Resend. Détail, blocage des templates sur Free + provider par défaut et limites d'envoi au § 12.9 du runbook. **[À FAIRE]** Câblage applicatif de `sign_up_welcome` / `email_confirmed`, mot de passe oublié et domaine d'expéditeur `@bizfactory.fr`.
- **[À FAIRE]** Vérifier les connexions Google, Apple, Microsoft et téléphone si elles restent proposées.
- **[À FAIRE]** Messages d'erreur utiles et confirmations uniquement après succès ; langues et écrans partiellement traduits.

## 15. Interface et expérience utilisateur

- **[À FAIRE]** Regrouper les fonctions par tâche : boutique, produits, commandes, finances, marketing ; pour Ressel : recherche, achats, stock, annonces, ventes, rentabilité.
- **[À FAIRE]** Réduire les boutons inertes ou promettant une action indisponible.
- **[À FAIRE]** Améliorer le mobile, surtout tableaux et formulaires.
- **[À FAIRE]** Harmoniser textes, devises, statuts et messages d'erreur.
- **[À FAIRE]** États chargement / aucune donnée / erreur / prêt partout.
- **[À FAIRE]** Confirmations pour les opérations importantes et annulation quand c'est pertinent.
- **[PARTIEL]** Navigation clavier, libellés et lisibilité : Lighthouse 1/1 sur 9 pages, audit fonctionnel complet encore dû.

## 16. Optimisations techniques

- **[À FAIRE]** Éviter les chargements inutiles et les lectures complètes pour chaque écran ; pagination et filtres côté serveur.
- **[À FAIRE]** Harmoniser TanStack Query ; supprimer les copies locales qui ne se rafraîchissent pas.
- **[À FAIRE]** Séparer les calculs métier de l'affichage ; réduire les `any` dans les parcours sensibles.
- **[PARTIEL]** Dette lint : artefacts générés exclus, **0 erreur**, 590 avertissements (dont une majorité de `any` de signatures Supabase) ; à réduire sans `eslint-disable`.
- **[À FAIRE]** Dépendances et vulnérabilités applicables ; suivi des erreurs de production et des échecs d'intégration.
- **[À FAIRE]** Optimiser images, chargements et performances mobiles ; tester Supabase et les opérations coûteuses à volume réaliste.

## 17. Vérifications avant publication (environnement de test réel)

1. Créer deux comptes et vérifier leur isolation.
2. Créer une boutique et ajouter un vrai produit de test.
3. Publier la boutique et vérifier son URL.
4. Effectuer un paiement Stripe de test.
5. Vérifier la commande, le stock et les événements reçus (`payment_status='paid'`, pas seulement `checkoutUrl`).
6. Tester une annulation, un paiement échoué et un remboursement de test.
7. Vérifier l'activation et l'expiration des accès.
8. Vérifier les e-mails réellement envoyés.
9. Vérifier les intégrations activées et leurs erreurs.
10. Tester une sauvegarde et sa restauration.
11. Contrôler le site sur mobile et ordinateur.
12. Vérifier ensuite la configuration de production, le domaine et HTTPS.

---

## Ordre de réalisation conseillé

| Ordre | Chantier | Objectif | État |
|---|---|---|---|
| 1 | Sécurité, droits et sauvegardes | Protéger les comptes et les données | Code durci ; droits live et rotations dus ; sauvegardes à faire |
| 2 | Paiements, licences et commandes | Pouvoir vendre et traiter les commandes correctement | Tests de paiement valides en local ; production et parcours commande à compléter |
| 3 | Boutique, catalogue et stock | Permettre une publication fiable | À faire |
| 4 | Soldes, retraits et statistiques | Afficher des montants vérifiables | À faire |
| 5 | Ressel : stock, ventes et marge | Rendre le parcours de revente utile au quotidien | Import CSV corrigé ; reste à faire |
| 6 | Connecteurs, e-mails et IA | Brancher les services retenus réellement | À faire |
| 7 | Administration et interface | Faciliter la gestion et réduire les actions trompeuses | À faire |
| 8 | Performance et tests complets | Préparer une publication fiable | À faire |

## État du lot livré (2026-11-24)

- Repo privé `emailiq-web/bizfactory`, branche `main`, **1 seul commit racine**,
  poussé depuis le miroir propre
  `C:\Users\thoma\AppData\Local\Temp\bizfactory-clean-repo` uniquement.
- Sécurité et garde-fous : `20_security_hardening.sql`, RPC de rôle et
  d'activation, 2FA serveur, paiement whitelist, anti-SSRF, `PlanSelectModal`,
  `Admin.tsx`, `AuthContext.tsx`, `securityHardening.test.ts`.
- Commandes, import Ressel et alertes : confirmations et erreurs visibles dans
  `Orders.tsx`, coût inconnu préservé dans `ResselCsvImport.tsx`, alertes
  tardives et erreurs gérées dans `ResselAlerts.tsx`.
- Exports : neutralisation des formules dans `src/lib/export.ts` et tests dans
  `src/test/export.test.ts`.
- La mise en ligne reste **en pause** tant que les migrations 09–22, les
  secrets, le webhook signé et le premier paiement réel ne sont pas vérifiés.

## File d'attente — demandes du 2026-11-24 (à traiter un par un)

| Point | État vérifié dans le code | Suite |
|---|---|---|
| Étape 3/7 OAuth (Google, Microsoft, Apple) | Google activé et testé de bout en bout. Reprise tentée le 2026-11-24 : Microsoft reste bloqué sur le formulaire de connexion du navigateur intégré (aucune session admin Entra vérifiée) ; l'utilisateur a indiqué ne pas avoir de compte Apple Developer. Étape non close. | Microsoft : session admin à ouvrir dans le navigateur intégré. Apple : compte Developer requis. Ne pas clore sans preuves Google + Microsoft + Apple. |
| Newsletter | Interface seule : brouillons, bouton désactivé, formulaires « Subscribe » fictifs (voir §13) | En file |
| Paiements — configuration de production | Code durci (serveur, whitelist, `receipt` vérifié). Fait le 2026-11-25 : `PUBLIC_APP_URL=https://bizfactory.fr` (empreinte vérifiée), clés live présentes dans le dashboard Stripe, webhook live actif avec les 4 événements requis et ancien endpoint sandbox désactivé (voir §2). Restent : secret Supabase `STRIPE_SECRET_KEY` en `sk_live_…`, price IDs live, alignement de `STRIPE_WEBHOOK_SECRET` sur la nouvelle clé de signature live, redéploiement du code durci, premier paiement réel et versement marchand vérifiés | En file — un seul point ouvert |
| Affichage des clés de licence | `/mes-licences` affiche déjà la clé, le bouton copier, le statut, le plan et les dates depuis `license_keys` ; reste à préciser le besoin exact (voir §2 : plan réel, échéance, historique des paiements) | En file — à préciser |
| Email de récapitulatif de commande | Aucune opération `order_confirmation` dans la liste blanche de `send-email-secure` (3 opérations : activation/expiration de licence, alerte admin) ; `orders.customer_email` existe et peut servir de destinataire résolu côté serveur | En file |

Aucun point n'est clos sans preuve. L'ordre d'exécution est arbitré par l'utilisateur ; un seul point est ouvert à la fois.
