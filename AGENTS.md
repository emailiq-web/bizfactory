# BizFactory - Description détaillée du projet

## 1. Présentation

**BizFactory** est une plateforme e-commerce SaaS complète permettant de créer, gérer et développer des boutiques en ligne. Elle inclut un assistant IA (Bizia), un système d'abonnements, des clés de licence, un dashboard d'administration, et une gamme de modules spécialisés (Ressel, Telegram, AliExpress, IA, etc.).

Le projet est un frontend **React 19 + TypeScript + Vite + Tailwind CSS**, connecté à **Supabase** pour l'authentification, la base de données et le temps réel. Les paiements sont gérés via **Stripe** (mode test par défaut).

---

## 2. Stack technique

| Technologie | Version / Usage |
|-------------|-----------------|
| React | 19 |
| TypeScript | Strict |
| Build tool | Vite 8 |
| CSS | Tailwind CSS |
| État serveur | TanStack Query (React Query) |
| Routage | React Router DOM |
| Animation | Framer Motion |
| Icônes | Lucide React |
| Graphiques | Recharts |
| Auth / DB / Realtime | Supabase |
| Paiements | Stripe (checkout + payment intents) |
| Tests | Vitest + Testing Library |
| Lint | ESLint |

---

## 3. Arborescence des dossiers

```
src/
├── App.tsx                      # Routes principales + lazy imports
├── index.css                    # Styles globaux Tailwind
├── main.tsx                     # Point d'entrée React
│
├── components/                  # Composants UI partagés
│   ├── OnboardingWizard.tsx     # Assistant d'onboarding (4 étapes)
│   ├── Breadcrumbs.tsx          # Fil d'Ariane pour le dashboard
│   ├── GlobalSearch.tsx         # Recherche globale (Ctrl+K)
│   ├── ScrollableTable.tsx      # Tableau scrollable sur mobile
│   ├── LicenseGuard.tsx         # Garde de route (vérifie licence active)
│   ├── Navbar.tsx               # Barre de navigation supérieure
│   ├── DashboardLayout.tsx      # Layout dashboard (sidebar + header)
│   ├── GlassCard.tsx            # Carte en verre dépoli
│   ├── StripeCheckout.tsx       # Sélecteur de plans Stripe (EUR)
│   ├── ui/                      # Composants UI de base (button, input, badge, etc.)
│   └── ...
│
├── context/                     # Contextes React
│   └── AuthContext.tsx          # Authentification (signIn, signUp, user, license_active)
│
├── lib/                         # Logique métier et intégrations externes
│   ├── supabase.ts              # Client Supabase + type Database
│   ├── queries.ts               # Hooks TanStack Query (ressel, licences, etc.)
│   ├── stripe.ts                # Configuration Stripe + création de sessions
│   ├── plans.ts                 # Définition des plans d'abonnement + packs lifetime
│   ├── types.ts                 # Types TypeScript (User, LicenseKey, Plan, etc.)
│   ├── utils.ts                 # Utilitaires (generateId, generateLicenseKey, formatPrice, cn)
│   └── data/                    # Données mock (migrations en attente de Supabase)
│
├── pages/                       # Pages de l'application
│   ├── LandingPremium.tsx       # Landing page principale (demo, chat Bizia, packs)
│   ├── Landing.tsx              # Landing page alternative
│   ├── Pricing.tsx              # Page tarifs (abonnement + packs lifetime)
│   ├── RegisterPage.tsx         # Inscription (email, Google, Apple, Microsoft, téléphone)
│   ├── LoginPage.tsx            # Connexion
│   ├── ForgotPassword.tsx       # Mot de passe oublié
│   ├── LicenseActivation.tsx    # Activation de licence + création de compte
│   ├── PlanCheckout.tsx         # Page de paiement (carte, PayPal, crypto)
│   ├── CheckoutPage.tsx         # Checkout boutique (panier, commande)
│   ├── ProfilePage.tsx          # Profil utilisateur
│   ├── Activate.tsx             # Page legacy (redirige vers /license-activation)
│   └── dashboard/               # Pages du dashboard utilisateur + admin
│       ├── Admin.tsx            # Dashboard admin (gestion utilisateurs, licences, etc.)
│       ├── Overview.tsx         # Vue d'ensemble
│       ├── MesLicences.tsx      # Gestion des licences utilisateur
│       ├── admin/tabs/          # Onglets admin (LicencesTab, UsersTab, etc.)
│       └── ...
│   └── ressel/                  # Module Ressel (pages spécialisées)
│       ├── ResselOverview.tsx
│       ├── ResselOrders.tsx
│       ├── ResselProducts.tsx
│       ├── ResselShippingZones.tsx
│       ├── ResselWarehouses.tsx
│       ├── ResselPurchaseOrders.tsx
│       ├── ResselCoupons.tsx
│       ├── ResselAffiliate.tsx
│       ├── ResselProductReviews.tsx
│       ├── ResselNewsletter.tsx
│       ├── ResselInvoices.tsx
│       ├── ResselVAT.tsx
│       ├── ResselBankReconciliation.tsx
│       ├── ResselConnectors.tsx
│       ├── ResselPayments.tsx
│       ├── ResselAIDescriptions.tsx
│       ├── ResselRepricing.tsx
│       ├── ResselChatbot.tsx
│       └── ResselLayout.tsx
│
├── stores/                      # Stores Zustand (si applicable)
├── hooks/                       # Hooks React personnalisés
├── extension/                   # Extension navigateur (Chrome)
├── extension-aliexpress/        # Extension AliExpress
├── prompts/                     # Prompts système (IA)
└── test/                        # Tests Vitest (voir §11 pour les chiffres du dernier rejeu)
```

---

## 4. Système de licence et paiement (flux complet)

### 4.1 Flux client

```
Landing (packs en €)
    │
    ▼
/plan-checkout/:planId        (choix plan + moyen de paiement : carte, PayPal, crypto)
    │
    ▼ (paiement simulé en mode test)
Clé de licence générée (admin : `BF-XXXXXX-XXXXXX-XXXXXX` ; mock par plan : `BF-<PLAN>-…`)
    │
    ▼ (email envoyé + clé affichée)
/license-activation?key=XXXX   (pré-remplissage automatique)
    │
    ├─ Si utilisateur connecté : activation immédiate
    ├─ Si non connecté : création de compte (email + mot de passe + nom) puis activation
    │
    ▼
Dashboard (accès à toutes les fonctionnalités)
```

### 4.2 Fichiers clés du système licence

| Fichier | Rôle |
|---------|------|
| `src/lib/queries.ts` | `useActivateLicenseKey()` : délègue à `activateLicenseKey()` (`src/lib/licenses.ts`) → RPC atomique `activate_license_key`, identité `auth.uid()`, aucune écriture navigateur dans `license_keys`/`profiles` |
| `src/lib/queries.ts` | `useGenerateLicenseKey()` : génère une clé `BF-XXXXXX-XXXXXX-XXXXXX` en statut `available` (admin, `Math.random()` — à déplacer côté serveur) |
| `src/lib/types.ts` | `LicenseKey` : interface avec `status: "active" | "pending" | "expired" | "revoked"`, `expires_at`, `is_lifetime` |
| `src/lib/supabase.ts` | Type `Database` inclut la table `license_keys` |
| `src/context/AuthContext.tsx` | Charge `license_key` et `license_active` depuis le profil Supabase |
| `src/components/LicenseGuard.tsx` | Garde de route : redirige vers `/license-activation` si licence inactive ou expirée |
| `src/pages/LicenseActivation.tsx` | Page canonique d'activation : formulaire clé, création de compte si nécessaire, pré-remplissage via `?key=` |
| `src/pages/dashboard/MesLicences.tsx` | Page utilisateur : affiche clé active, statut, plan, bouton copier, alerte expiration |
| `src/pages/dashboard/admin/tabs/LicensesTab.tsx` | Admin : liste des clés, génération, révocation, export CSV, stats (total/actives/en attente/révoquées) |

### 4.3 Routes de licence

| Route | Page | Description |
|-------|------|-------------|
| `/license-activation` | `LicenseActivation.tsx` | Activation + création de compte |
| `/activate` | → redirige vers `/license-activation` | Legacy, conservé pour compatibilité |
| `/mes-licences` | `MesLicences.tsx` | Gestion des licences utilisateur |
| `/admin` (onglet Licences) | `LicensesTab.tsx` | Administration des clés (générer, révoquer, exporter) |

---

## 5. Système d'abonnement et paiement

### 5.1 Plans d'abonnement (`src/lib/plans.ts`)

| Plan | Prix mensuel | Prix annuel | Fonctionnalités principales |
|------|-------------|-------------|---------------------------|
| Free | 0 € | 0 € | 1 boutique, 3 crédits IA, analytics basiques |
| Starter | 29 € | 290 € | 1 boutique, 10 crédits IA/mois, analytics, support email |
| Pro | 79 € | 790 € | 3 boutiques, 50 crédits IA/mois, domaine personnalisé, packs, support prioritaire |
| Enterprise | 199 € | 1990 € | Boutiques illimitées, crédits IA illimités, marque blanche, API, manager dédié |

> **Prix affichés via `planPriceFor()` (`src/lib/earlyAccess.ts`)** — point d'entrée
> unique : accès anticipé **35 €** une fois puis **-60 %** sur les abonnements
> mensuels suivants. Les plans annuels, les packs lifetime et `Ressel Elite` sont
> exclus de la remise. Le tableau ci-dessus donne les valeurs de base de `plans.ts`.

### 5.2 Packs lifetime (achat unique)

| Pack | Prix | Produits | Niche |
|------|------|----------|-------|
| Fashion Empire Pro | 99 € | 28 | Mode |
| Tech Titans Bundle | 149 € | 35 | Tech |
| Wellness & Self-Care | 89 € | 24 | Bien-être |
| Home Decor Collection | 79 € | 26 | Maison |

### 5.3 Flux paiement

| Composant | Rôle |
|-----------|------|
| `src/components/StripeCheckout.tsx` | Sélecteur de plans Stripe avec prix en EUR |
| `src/pages/PlanCheckout.tsx` | Page de paiement complète (carte, PayPal, crypto, review, success) |
| `src/lib/stripe.ts` | `createCheckoutSession()` : crée une session Stripe ou simule (mode mock) |
| `src/lib/stripe.ts` | `createPaymentIntent()` : crée un intent de paiement |
| `src/pages/Pricing.tsx` | Page tarifs avec toggle mensuel/annuel, packs lifetime, Ressel Elite |

**Note sur les prix :** Tous les prix sont affichés en **EUR (€)** sur la landing, la page pricing, le checkout et StripeCheckout. La devise est cohérente partout.

---

## 6. Pages principales

### Landing page (`LandingPremium.tsx`)
- Hero avec démo interactive (6 étapes : idée → description → visuel → page produit → prix → validation)
- Chat Bizia (assistant IA simulé)
- Démo WhatsApp
- Section International (multi-marchés, multi-devises)
- Section Packs / abonnements (3 plans + bouton checkout)
- FAQ
- Dialogue de création de boutique (nom + marché)

### Dashboard utilisateur
- `/dashboard` : Overview (stats, graphiques)
- `/my-store` : Gestion de la boutique
- `/products` : Catalogue produits
- `/orders` : Commandes
- `/analytics` : Statistiques
- `/settings` : Paramètres
- `/mes-licences` : Gestion des licences (nouveau)
- `/packs`, `/my-packs`, `/payouts`, `/favorites`, etc.

### Dashboard admin (`/admin`)
- Onglets : Overview, Utilisateurs, Boutiques, Plans & Features, Coupons, Commandes, **Licences**, Avis, Webhooks, Tickets, Newsletter, Journal, Statistiques, Paramètres, Admins, Feature Flags, Santé, API Keys, Sécurité, Maintenance, Annonces, Intégrations, Sauvegardes
- Onglet Licences : génération de clés, révocation, export CSV, statistiques

### Module Ressel (`/ressel`, pages spécialisées)
Spécialisé revente IA : Vue d'ensemble, Commandes, Revenus, Support, Produits, Analytics, Alertes, Product Finder, Estimateur, Fournisseurs, Expéditions, Retours, Clients, Pricing, Télégram, Shipping Zones, Warehouses, Purchase Orders, Coupons, Affiliate, Product Reviews, Newsletter, Invoices, VAT, Bank Reconciliation, Connectors, Payments, AI Descriptions, Repricing, Chatbot.

---

## 7. Composants importants

| Composant | Chemin | Rôle |
|-----------|--------|------|
| `DashboardLayout` | `src/components/DashboardLayout.tsx` | Layout dashboard avec sidebar, header, onboarding, recherche globale |
| `OnboardingWizard` | `src/components/OnboardingWizard.tsx` | Assistant 4 étapes (boutique, produits, commandes, licence) |
| `Breadcrumbs` | `src/components/Breadcrumbs.tsx` | Fil d'Ariane automatique |
| `GlobalSearch` | `src/components/GlobalSearch.tsx` | Recherche Ctrl+K (7 raccourcis pages) |
| `ScrollableTable` | `src/components/ScrollableTable.tsx` | Wrapper tableau scrollable mobile |
| `LicenseGuard` | `src/components/LicenseGuard.tsx` | Protection des routes nécessitant une licence active |
| `Navbar` | `src/components/Navbar.tsx` | Navigation top avec lien "Activer une licence" si inactif |
| `GlassCard` | `src/components/GlassCard.tsx` | Carte style verre dépoli |

---

## 8. Base de données (Supabase)

### Table `profiles`
- `id`, `email`, `name`, `role`, `license_key`, `license_active`, `created_at`
- Chargée dans `AuthContext` à la connexion

### Table `license_keys`
- `id`, `key`, `plan`, `plan_label`, `price_paid`, `is_lifetime`, `status` (available/active/expired/revoked), `activated_at`, `expires_at`, `email_sent`, `activated_by`, `created_at`

### Migrations
Dossier `supabase/migrations/` avec 31 fichiers (dont les migrations `09` à `19` encore non appliquées au projet live).

---

## 9. Configuration Supabase (à vérifier pour activer la vraie base)

Le fichier `.env` contient déjà l'URL du projet Supabase `cxjjvedlfalkrtmghiqr`,
la **clé publishable** (commence par `sb_publishable_…`, section "Project API keys"
du dashboard) et `VITE_MOCK_MODE=false`. Ces valeurs sont présentes et à vérifier,
pas à ajouter. Reste à exécuter les migrations SQL `09` à `19` dans l'éditeur SQL de
Supabase (voir `SUPABASE_SETUP.md` et `docs/DEPLOYMENT_RUNBOOK.md`).

Exemple `.env` :
```
VITE_SUPABASE_URL=https://cxjjvedlfalkrtmghiqr.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
VITE_MOCK_MODE=false
VITE_STRIPE_PUBLISHABLE_KEY=pk_...
VITE_STRIPE_STARTER_PRICE_ID=price_...
VITE_STRIPE_PRO_PRICE_ID=price_...
VITE_STRIPE_ENTERPRISE_PRICE_ID=price_...
```

---

## 10. Commandes utiles

```bash
# Installer les dépendances
npm install

# Serveur de développement
npm run dev

# Build de production
npm run build

# Vérification TypeScript (tsconfig.json a "files": [] → utiliser -b)
npx tsc -b --pretty false

# Lint
npm run lint

# Tests
npm test -- --run

# Aperçu du build
npm run preview
```

---

## 11. État actuel (build et tests)

Dernier rejeu (voir `SECURITY.md` / `docs/CONVERSION_JOURNEY.md`) :

- ✅ Build Vite : compilé avec succès
- ✅ Tests Vitest : **37 fichiers, 277 passés | 1 ignoré (278)**
- ✅ TypeScript : 0 erreur (`npx tsc -b --pretty false`)
- ✅ Lint : 0 erreur, 786 avertissements préexistants (dette historique)
- ✅ Serveur dev : `http://localhost:5173/`

---

## 12. Fonctionnalités récentes (ajoutées)

1. **Onboarding guidé** : assistant 4 étapes au premier connexion
2. **Recherche globale** : `Ctrl+K` pour naviguer rapidement
3. **Breadcrumbs** : fil d'Ariane sur toutes les pages dashboard
4. **Page Mes Licences** : `/mes-licences` pour l'utilisateur
5. **Export CSV licences** : dans l'admin onglet Licences
6. **Stats licences admin** : total, actives, en attente, révoquées
7. **Alerte expiration licence** : bannière dans MesLicences + badge dans l'admin
8. **Unification activation** : `/activate` redirige vers `/license-activation`
9. **Mise à jour optimiste** : révocation de licence instantanée avec rollback
10. **ScrollableTable** : tableaux scrollables sur mobile
11. **Temps réel** : hooks `useRealtimeOrders` et `useRealtimeLicenses` (Supabase channels)
12. **Prix en EUR cohérents** : landing, pricing, checkout, StripeCheckout
