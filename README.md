# BizFactory.ai

Plateforme SaaS e-commerce : générer une boutique en ligne à partir d'une simple
description, puis la personnaliser, la peupler et la mettre en ligne.

> **Promesse produit : une boutique prête à vendre en 5 minutes.**
> Voir [ROADMAP.md](./ROADMAP.md) pour la feuille de route et
> [SECURITY.md](./SECURITY.md) pour le modèle de sécurité et les actions requises
> avant mise en production.

## Scénario final — parcours vendeur

Les cinq lignes ci-dessous suivent les cinq étapes réellement présentes dans le
dashboard. Les trois vendeurs sont des **scénarios illustratifs** : aucun client,
témoignage, avis, logo, photo ni chiffre n'est revendiqué. Seul le brief change ;
le mécanisme, lui, est identique et vérifiable dans le code.

| Étape (route réelle) | Vendeur A — thé | Vendeur B — accessoires tech | Vendeur C — bougies |
|---|---|---|---|
| 1. Décrivez votre idée — `/ai-generator` | « boutique de thé, ton calme » | « accessoires tech, ton direct » | « bougies, ton chaleureux » |
| 2. Votre boutique — `/my-store` | catalogue enregistré en brouillon par `save_store_catalog`, puis relu depuis la base | idem | idem |
| 3. Vos produits — `/products` | produits en EUR et stock repris du catalogue sauvegardé, pas ressaisis | idem | idem |
| 4. Paiements & commandes — `/orders` | commande passée via `place-order` : une seule commande par clé d'idempotence, origine publique configurée | idem | idem |
| 5. Prêt à vendre — `/conversion` | lien public affiché seulement après `publish_store_catalog` **et** lecture anonyme confirmée de la vitrine | idem | idem |

Ce qui est prouvé en automatique, la configuration attendue et les deux mesures
de durée (`timeToPublicLinkMs`, `timeToConfirmedOrderMs`) sont documentés dans
[`docs/CONVERSION_JOURNEY.md`](./docs/CONVERSION_JOURNEY.md). Le parcours réel
(base de test + Stripe test) reste conditionné aux accès décrits dans ce document.

## Stack

| Couche | Technologie |
|---|---|
| Front | React 19, TypeScript strict, Vite 8, Tailwind CSS |
| État serveur / cache | TanStack Query |
| Routage | React Router DOM |
| Animation / icônes / graphiques | Framer Motion, Lucide, Recharts |
| Auth / DB / Realtime | Supabase (Edge Functions Deno) |
| Paiement | Stripe (mode test par défaut) |
| Internationalisation | `fr`, `en`, `es`, `de`, `it`, `pt` (landing entièrement traduite) |
| Tests | Vitest + Testing Library |

## Démarrage

```bash
npm install
cp .env.example .env     # renseigner les variables publiques
npm run dev              # http://localhost:5173
```

Le mode démonstration est actif par défaut (`VITE_MOCK_MODE=true`) : IA, email,
import AliExpress, déploiement et sandbox utilisent des réponses locales. Aucun
secret n'est nécessaire pour développer l'interface.

## Configuration

Les variables `VITE_*` sont **publiques** : elles sont intégrées au bundle. Ne jamais
y placer de clé privée. La liste complète est dans [.env.example](./.env.example).

`VITE_SITE_URL` (optionnelle) pilote l'URL canonique de la landing et des métadonnées
SEO ; sans valeur, le build retombe sur l'origine courante (`window.location.origin`).
Aucun domaine n'est codé en dur.

Les secrets serveur se positionnent dans Supabase :

```bash
supabase secrets set OPENAI_API_KEY=... RESEND_API_KEY=... VERCEL_TOKEN=... E2B_API_KEY=...
```

Puis passer `VITE_MOCK_MODE=false` pour activer les vrais services via les Edge
Functions authentifiées. Voir [SECURITY.md](./SECURITY.md) avant toute mise en
production : des clés anciennement exposées dans le front doivent être révoquées.

La configuration complète de la connexion (providers OAuth, redirect URLs, templates
d'email, Captcha Turnstile, RLS) est documentée dans [AUTH_SETUP.md](./AUTH_SETUP.md).

### Commandes

```bash
npm run dev            # serveur de développement
npm run build          # build de production
npm run preview        # aperçu du build
npm test -- --run      # suite Vitest
npm run lint           # ESLint
npx tsc --noEmit       # typecheck strict (hors configuration projet)
```

## Architecture

```
src/
├── components/     Composants partagés (dashboard, licence, navbar, recherche…)
├── context/        AuthContext (session Supabase + licence)
├── lib/            Intégrations et logique métier
│   ├── edge.ts     Client authentifié des Edge Functions
│   ├── supabase.ts Client Supabase + types Database
│   ├── queries.ts  Hooks TanStack Query
│   ├── stripe.ts   Checkout Stripe via IDs de prix (montant à imposer côté serveur lors du déploiement des functions)
│   ├── plans.ts    Plans et packs lifetime
│   ├── i18n.tsx    Fournisseur de langue + `t()` (jamais de clé brute)
│   ├── authConfig.ts  Origine canonique, Turnstile, règles mot de passe
│   ├── landingPremiumI18n.ts  Copies de la landing en six langues
│   ├── openai.ts   Génération Bizia (via Edge Function)
│   ├── email.ts    Envoi Resend (via Edge Function)
│   ├── aliexpress.ts, deploy/vercel.ts, sandbox/e2b.ts
├── pages/          Landing, Pricing, Checkout, Licences, dashboard/, ressel/
└── prompts/        Prompts système IA

supabase/
├── functions/      Edge Functions (JWT + zod + quotas)
│   └── _shared/security.ts   Helpers de sécurité partagés
└── migrations/     Schéma, quotas (09), sandbox (10)
```

### Modèle de sécurité

- Le navigateur n'est jamais source de vérité pour le plan, la licence ou le rôle.
- Toute fonction coûteuse exige un JWT vérifié et un quota atomique côté serveur.
- Les modules secondaires sont masqués par feature flags, pas supprimés (voir roadmap).
- Aucun domaine codé en dur : Vercel, O2Switch et sous-domaines pilotés par
  variables d'environnement.

## État

Build et tests verts au dernier contrôle : **33 fichiers / 237 tests réussis,
1 ignoré (238)**, dont `src/test/landingPremiumI18n.test.tsx` (six langues),
`src/test/featureFlags.test.ts` (flags serveurs, visibilité par plan,
préservation de la configuration `waitlist`), `src/test/storeCatalog.test.ts`
(échec d'insertion produit sans succès factice), `src/test/storePublication.test.ts`
(faux succès de publication, URL non fabriquée, statut Vercel `ready`),
`src/test/storeOrder.test.ts` et `src/test/conversionJourney.test.tsx`
(idempotence de la commande, double-clic) et `src/test/bottom-nav-bar.test.tsx`
(barre mobile synchronisée avec la route). La landing servie à `/` bascule en
`fr`, `en`, `es`, `de`, `it` et `pt` ; `it`/`pt` replient vers `fr` pour le reste
de l'application.

Les chantiers de fiabilisation du parcours de conversion sont livrés et commités
(catalogue atomique, publication vérifiée, commande idempotente avec origine
publique configurée, barre mobile synchronisée, documentation E2E) — voir
[ROADMAP.md](./ROADMAP.md) et [`docs/CONVERSION_JOURNEY.md`](./docs/CONVERSION_JOURNEY.md).

Les migrations 09 à 17 ne sont pas encore appliquées au projet Supabase et
plusieurs Edge Functions ne sont pas déployées ; le test E2E réel reste donc
non exécuté, sa garde étant conditionnée à des accès explicites. Voir
[SECURITY.md](./SECURITY.md), [`docs/DEPLOYMENT_RUNBOOK.md`](./docs/DEPLOYMENT_RUNBOOK.md)
et le tableau « Opérations de production » du document de conversion.
