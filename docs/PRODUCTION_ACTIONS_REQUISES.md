# Actions requises pour le déblocage production

Date : 2026-11-24. Aucune valeur secrète ne figure dans ce document : seuls les
**noms** des secrets et les **commandes à exécuter vous-même** sont indiqués.
Ne collez jamais un mot de passe, un token ou une clé dans le chat ni dans le
dépôt.

---

## État vérifié aujourd'hui

| Contrôle | Résultat |
|---|---|
| CLI Supabase | 3.3.0 installée, projet lié `cxjjvedlfalkrtmghiqr` |
| `supabase migration list --remote` | Échec `DbConfigIpv6Error` — « IPv6 is not supported on your current network ». Suggestion de la CLI : relancer `supabase link` pour configurer une connexion IPv4. |
| `supabase migration list --remote --dns-resolver https` | Même erreur : le resolveur DNS n'y change rien. |
| `supabase functions list` | Échec `403 — account does not have the necessary privileges to access this endpoint`. Le token Management en place n'a pas les droits d'administration du projet. |
| Onglets cPanel | La session précédente n'est plus ouverte dans le navigateur ; une nouvelle connexion est nécessaire. |
| DNS public | `bizfactory.fr` et `www.bizfactory.fr` pointent déjà vers `109.234.167.248`. MX/SPF/DMARC/DKIM présents. |
| Code / gates | Lot sécurité livré et poussé (`1a88aa4…`) ; voir `docs/PRODUCTION_READINESS_PLAN.md`. |

---

## 1. Droits Supabase et migrations (à faire vous-même)

État corrigé le 2026-11-24 dans le SQL Editor (rôle `postgres`) : `08_profiles_role_hardening.sql`,
`19_pack_activation_rpc.sql`, `20_security_hardening.sql` et `21_admin_license_rpc.sql`
sont appliqués et vérifiés (triggers, RPC `prosecdef = true`, RLS active, grants colonnes).
`11_rls_licenses.sql` était déjà effective et n'a pas été rejouée. Un correctif manuel a
aussi été appliqué : `revoke all on public.license_keys from anon, authenticated; grant select
on public.license_keys to authenticated;`. Les migrations 09–18 restent à vérifier une par une.

1. **Sauvegarde avant toute modification** : Dashboard Supabase → Database →
   Backups, ou `pg_dump` depuis votre terminal. Les migrations 04 et 11
   modifient des politiques RLS : une restauration doit être possible.
2. **Droits Management** : connecter un compte Owner du projet
   (`supabase login`) ou utiliser un token avec `project_admin_read`.
   Sans cela, `supabase functions list` reste en 403 et aucun déploiement
   de functions n'est possible.
3. **Connexion IPv4** : dans votre terminal, exécuter
   `supabase link --project-ref cxjjvedlfalkrtmghiqr` et saisir le mot de
   passe de la base **au prompt** (jamais dans le chat). Cela remplace la
   configuration IPv6 qui échoue depuis ce réseau.
4. **Appliquer les migrations manquantes** (09 à 20) **dans l'ordre**, de
   préférence via le SQL Editor du dashboard, une par une :
   `09_quota_rpc`, `10_sandbox_instances`, `11_rls_licenses`,
   `12_admin_2fa_hardening`, `13_webhook_events`, `14_storefront`,
   `15_conversion_offers`, `16_store_catalog`, `17_store_publication`,
   `18_early_access_waitlist`, `19_pack_activation_rpc`,
   `20_security_hardening`.
   Ne pas rejouer `01_app_compat.sql` ni `supabase/setup/00_SETUP_ALL.sql`
   sur une base déjà migrée : le script complet est réservé à un projet vierge.
5. **Vérification SQL** : requêtes `pg_policies`, `has_table_privilege` et
   `prosecdef` du § 2 de `docs/DEPLOYMENT_RUNBOOK.md`. Attendu :
   `anon_reads_licenses = false`, `auth_updates_licenses = false`, et les
   RPC listées présentes avec `prosecdef = true`.

## 2. Secrets et functions (à faire vous-même)

Depuis votre terminal, avec les valeurs que vous détenez :

```powershell
supabase secrets set OPENAI_API_KEY=... RESEND_API_KEY=... RAPIDAPI_KEY=... `
  VERCEL_TOKEN=... E2B_API_KEY=... STRIPE_SECRET_KEY=... `
  STRIPE_WEBHOOK_SECRET=... STRIPE_STARTER_PRICE_ID=price_... `
  STRIPE_PRO_PRICE_ID=price_... STRIPE_ENTERPRISE_PRICE_ID=price_...
.\supabase\setup\deploy-functions.ps1
```

Le script déploie les 21 functions avec la configuration `verify_jwt`
versionnée dans `supabase/config.toml` (14 `true`, 7 `false`). Vérifier avec
`supabase functions list` après correction des droits.

## 3. Stripe live et webhook (à faire vous-même)

- Remplacer les clés et price IDs de test par ceux du mode production, puis
  reconstruire le front (`VITE_*` sont injectés au build).
- Créer l'endpoint signé
  `https://cxjjvedlfalkrtmghiqr.supabase.co/functions/v1/stripe-webhook-secure`
  avec les 4 événements listés au § 5 du runbook, copier le *signing secret*
  dans `STRIPE_WEBHOOK_SECRET`, désactiver l'ancien endpoint `stripe-webhook`.
- `PUBLIC_APP_URL=https://bizfactory.fr` doit être posée pour les functions.
- Tester avec « Envoyer un événement de test » puis vérifier l'idempotence
  (deux livraisons du même événement = une seule écriture).

## 4. Rotations (à faire vous-même)

Révoquer et recréer, **dans cet ordre**, les clés anciennement exposées :
OpenAI, Resend, RapidAPI, Vercel, E2B, puis le mot de passe DB et les secrets
`sb_secret_…` de `server/.env` et `telegram-bot/.env`. Supprimer une ligne ne
suffit pas : l'ancien bundle et l'historique Git restent concernés.

## 5. Publication du front (à faire ensemble)

Une fois les étapes 1 à 4 terminées et le premier paiement de test validé sur
le projet canonique (`payment_status='paid'` en base, pas seulement
`checkoutUrl`) :

1. je reconstruis `dist` et l'archive `C:\Users\thoma\AppData\Local\Temp\bizfactory-dist.zip` ;
2. vous vous reconnectez à cPanel dans l'onglet visible ;
3. j'uploade le ZIP dans `/home/teba0403/bizfactory.fr`, je l'extrais à la
   racine et je supprime le ZIP ;
4. activation AutoSSL, puis contrôles `https://bizfactory.fr`,
   `https://www.bizfactory.fr` et une route profonde
   (`/license-activation`) ;
5. premier paiement réel et vérification en base.

Tant que ces étapes ne sont pas faites, la mise en ligne reste **en pause**.
