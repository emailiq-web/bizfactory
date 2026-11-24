# Configuration du système de connexion — BizFactory

Ce document décrit **ce qui doit être appliqué dans le dashboard Supabase** (ou chez les
fournisseurs OAuth). Le front lit uniquement des variables d'environnement : aucune origine,
aucune clé secrète et aucun rôle/licence ne sont codés en dur ni décidés côté client.

Projet Supabase : `cxjjvedlfalkrtmghiqr`.

---

## 1. Variables d'environnement

Le front est hébergé sur **O2Switch** : les variables `VITE_*` sont injectées **au moment du
build**, puis le ZIP de `dist/` est uploadé via cPanel. Elles ne sont donc pas modifiables
à chaud après déploiement — rebuild + upload nécessaires à chaque changement.

```env
VITE_SUPABASE_URL=https://cxjjvedlfalkrtmghiqr.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key>
VITE_SITE_URL=https://bizfactory.fr
VITE_TURNSTILE_SITE_KEY=<clé publique Cloudflare Turnstile>
VITE_MOCK_MODE=false
```

- `VITE_SITE_URL` pilote les redirections OAuth, le lien de reset et le canonical SEO.
  Sans valeur, le front replie sur `window.location.origin` (pratique en local).
- Domaine canonique : **`bizfactory.fr`** (avec `www` accepté en redirection). Aucune
  origine `bizfactory.ai` ne doit rester active.
- `VITE_TURNSTILE_SITE_KEY` est **publique**. Sans valeur, le widget n'est pas rendu
  et le captcha doit rester désactivé côté Supabase (voir §4).
- La clé **secrète** Turnstile ne va **jamais** dans le front ni dans les secrets
  Edge : elle se saisit dans **Supabase Dashboard → Authentication → Captcha**
  (voir §4). Aucun code ne lit `TURNSTILE_SECRET_KEY`.

Secrets serveur (Edge Functions uniquement, via `supabase secrets set`) :

```bash
supabase secrets set FROM_EMAIL="BizFactory <contact@bizfactory.fr>"
```

---

## 2. Supabase Dashboard → Authentication → URL Configuration

| Champ | Valeur |
|---|---|
| Site URL | `https://bizfactory.fr` (déjà configuré en production) |
| Redirect URL | `https://bizfactory.fr/**` |
| Redirect URL | `https://www.bizfactory.fr/**` |
| Redirect URL | `http://localhost:5173/**` (développement) |
| Redirect URL | `http://localhost:4173/**` (aperçu du build) |
| Redirect URL | `http://localhost:3000/**` (serveur de test) |

Total attendu : **5 URLs**. Toute origine `bizfactory.ai` doit être retirée.

Ajouter aussi, si demandé par un provider :

```
https://cxjjvedlfalkrtmghiqr.supabase.co/auth/v1/callback
```

Le front envoie explicitement :

- `redirectTo: <VITE_SITE_URL>/auth/callback` pour Google / Apple / Microsoft ;
- `emailRedirectTo: <VITE_SITE_URL>/auth/callback` pour la confirmation d'inscription ;
- `redirectTo: <VITE_SITE_URL>/reset-password` pour le mot de passe oublié.

Les deux routes existent dans `src/App.tsx`. Toute URL non listée dans les Redirect URLs
sera refusée par Supabase — c'est le garde-fou contre les redirections ouvertes.

---

## 3. Supabase Dashboard → Authentication → Providers

Ces providers servent **les clients qui créent leur compte** avec Google / Microsoft / Apple.
Un seul Client ID + Secret par fournisseur suffit pour tous les clients : il n'existe pas
de credentials OAuth « admin ». Le compte admin se connecte avec email + mot de passe et
une preuve TOTP récente pour les actions sensibles. Le rôle est toujours lu depuis
`profiles.role` (jamais `user_metadata.role`).

État actuel attendu avant activation : Email **activé**, Phone/Google/Azure/Apple **désactivés**
et boutons OAuth masqués dans le front tant que les credentials ne sont pas renseignés.

### Email
- Activer le provider Email.
- **Confirm email : ON** (obligatoire en production).
- **Secure email change : ON**.
- Seuil de rate limiting laissé à la valeur par défaut de Supabase.

### Google
- Activer le provider.
- Client ID / Client Secret depuis Google Cloud Console.
- URI de redirection OAuth Google :
  `https://cxjjvedlfalkrtmghiqr.supabase.co/auth/v1/callback`.

### Apple
- Activer le provider.
- Services ID + clé privée `.p8` + Team ID depuis Apple Developer.
- Domaine et Return URL autorisés : le projet Supabase.

### Microsoft
- Activer le provider.
- Client ID / Secret depuis Azure App Registration.
- Redirect URI :
  `https://cxjjvedlfalkrtmghiqr.supabase.co/auth/v1/callback`.

### Phone
- Activer le provider Phone.
- Configurer un fournisseur SMS (Twilio ou équivalent) avec les credentials **côté Supabase**.
- Le front appelle `signInWithOtp({ phone })` puis `verifyOtp({ phone, token, type: "sms" })` :
  la session n'est créée qu'après vérification du code. Aucun secret SMS dans le bundle.

> Si un provider n'est pas configuré dans le dashboard, masquer son bouton dans
> `src/pages/LoginPage.tsx` / `src/pages/RegisterPage.tsx` (la liste des providers
> est pilotée par `src/context/AuthContext.tsx`) plutôt que de laisser une erreur à
> l'utilisateur.

---

## 4. Supabase Dashboard → Authentication → Captcha

- Activer la protection **Cloudflare Turnstile**.
- Coller la **secret key** Turnstile ici (l'utilisateur la saisit lui-même dans le dashboard).
- Mettre la **site key** correspondante dans `VITE_TURNSTILE_SITE_KEY`, puis rebuild et
  ré-uploader le ZIP sur O2Switch.
- À ce jour, `VITE_TURNSTILE_SITE_KEY` est vide et la protection est **DISABLED** :
  ne pas cocher la case tant que les clés Turnstile n'existent pas, sinon toute
  inscription/connexion serait bloquée.

La case « Prevent use of leaked passwords » (HaveIBeenPwned) est **indisponible sur le plan
Supabase Free actuel** (« Only available on Pro plan and above »).Elle restera désactivée
tant que le projet n'est pas sur un plan Pro ; l'activer plus tard ne nécessite aucun changement de code.

Le front transmet le token à :

- `signInWithPassword({ options: { captchaToken } })`
- `signUp({ options: { captchaToken } })`
- `resetPasswordForEmail(email, { captchaToken })`

Sans secret configuré dans Supabase, le token est ignoré par le serveur : **activer les deux
côtés ou désactiver les deux**. Aucune clé de test n'est utilisée en repli dans le code.

---

## 5. Templates d'email

Dans Authentication → Email Templates, vérifier que les liens utilisent bien :

```html
<a href="{{ .ConfirmationURL }}">Confirmer mon inscription</a>
```

```html
<a href="{{ .ConfirmationURL }}">Réinitialiser mon mot de passe</a>
```

Le lien pointe vers `/auth/callback` (confirmation) ou `/reset-password` (reset), selon
l'action. Le button « Envoyer le lien » de `/forgot-password` affiche toujours le même
message, qu'un compte existe ou non (pas d'énumération d'utilisateurs).

---

## 6. RLS — le front n'est jamais source de vérité

Appliquer les migrations (environnement outillé requis) :

```bash
supabase db push
```

Vérifier ensuite :

- `profiles` : un utilisateur ne peut lire que sa propre ligne et mettre à jour uniquement
  `name` / `email`. Les colonnes `role`, `license_key`, `license_active` ne sont **pas**
  modifiables par le client (voir `08_profiles_role_hardening.sql`).
- `license_keys` : **aucun** grant table-level pour `authenticated` hors `SELECT` ; toutes
  les écritures passent par RPC/Edge Functions (voir `11_rls_licenses.sql`,
  `20_security_hardening.sql`, `21_admin_license_rpc.sql` pour la génération et la
  révocation admin).
- Le plan d'un utilisateur est dérivé du webhook Stripe signé, jamais d'un champ front.
- `service_role` reste réservé aux écritures serveur (Edge Functions).

Vérification rapide dans le SQL Editor :

```sql
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename in ('profiles', 'license_keys')
order by tablename, policyname;
```

---

## 7. Sécurité complémentaire

- Révoquer les clés déjà exposées dans le `.env` historique : OpenAI, E2B, Vercel, Resend,
  RapidAPI. Les régénérer côté fournisseur puis les stocker uniquement comme secrets
  Supabase (Edge Functions) — jamais dans un `VITE_*` injecté au build O2Switch.
- `supabase/config.toml` est durci (`b642ec3`) : 12 fonctions en `verify_jwt = true`,
  7 en `false`. Les sept exceptions sont `storefront` (visiteur anonyme), `place-order`
  (acheteur anonyme, preuve vérifiée côté serveur), `stripe-webhook` et
  `stripe-webhook-secure` (signature vérifiée), `aliexpress-fetch`, `conversion-suggest`
  et `ressel-vinted-sync` (identité vérifiée en code). L'activation de licence
  (`activate-license`) exige désormais un JWT vérifié ; le front passe par la RPC
  atomique `activate_license_key`. Les functions admin exigent un JWT vérifié via
  `auth.getUser()` et un contrôle de rôle serveur.
- Ne jamais logger de token de session ni de captcha.

---

## 8. Supabase Dashboard → Database → Replication — vue admin temps réel

L'onglet admin « Temps réel » a besoin des événements `postgres_changes`. Dans le
dashboard Supabase, activer la réplication pour les tables suivantes (Replication →
`supabase_realtime` → ajouter les tables) :

```
public.profiles
public.license_keys
public.orders
public.activity_logs
```

Équivalent SQL à exécuter dans le SQL Editor (à faire **manuellement**, aucune migration
n'a été appliquée automatiquement) :

```sql
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.license_keys;
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.activity_logs;
```

Vérification :

```sql
select pubname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
order by tablename;
```

Notes importantes :

- si une table est déjà membre de la publication, la commande `add table` renvoie une
  erreur sans consequence — vérifier avec la requête ci-dessus avant de l'exécuter ;
- les événements sont filtrés par RLS : l'administrateur connecté doit pouvoir lire ces
  tables. Les policies existantes (`01_app_compat.sql`, `11_rls_licenses.sql`) couvrent
  `profiles`, `license_keys` et `activity_logs` ; vérifier la policy de lecture de
  `orders` pour le rôle admin ;
- la présence (« utilisateurs connectés ») n'utilise **aucune table** : elle repose sur
  un canal Realtime Supabase. Aucune migration supplémentaire n'est requise de ce côté.
  Seuls `id`, `name`, `role` et un horodatage sont diffusés — jamais d'email ;
- dans le front, autoriser les connexions WebSocket du projet Supabase dans la CSP :

```env
VITE_CSP_CONNECT='self https://cxjjvedlfalkrtmghiqr.supabase.co wss://cxjjvedlfalkrtmghiqr.supabase.co'
```

puis régénérer les en-têtes :

```bash
node scripts/generate-security-headers.mjs --write
```

---

## 9. Validation après configuration

```bash
npm test -- --run
npm run build
```

Puis, manuellement :

1. Inscription avec confirmation d'email → retour sur `/auth/callback` → `/dashboard`.
2. Connexion email/mot de passe → `/dashboard`.
3. Échec de connexion → message générique, pas d'indication « compte inexistant ».
4. Mot de passe oublié → email reçu → `/reset-password` → nouveau mot de passe → `/dashboard`.
5. OAuth Google / Apple / Microsoft → `/auth/callback` → `/dashboard`.
6. Depuis `/mes-licences`, cliquer « Activer une licence » puis OAuth : le callback
   doit revenir sur `/mes-licences` (destination `?next=` conservée avant le redirect).
7. Connexion / inscription par téléphone : réception d'un code SMS, saisie du code,
   puis seulement accès au dashboard. Sans code, aucune session n'est créée.
8. Tentative de modification de `role` depuis la console du navigateur → refusée par RLS.
9. Ouvrir `/admin` → onglet « Temps réel » dans deux navigateurs : chaque session
   apparaît dans « Utilisateurs connectés » et les changements de profil/licence/commande
   apparaissent dans « Activité en direct ». Si la liste reste vide, vérifier la
   publication `supabase_realtime` et la CSP `connect-src`.
