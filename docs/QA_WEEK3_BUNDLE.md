# QA semaine 3 - decoupage du bundle dashboard

Date : 2026-11-23. Perimetre : `vite.config.ts` uniquement (aucun changement de
code applicatif ni de rendu).

## 1. Cause

`build.rollupOptions.output.manualChunks` regroupait par dossier :

- `src/pages/dashboard/` -> un seul chunk `dashboard-pages` de **2 345,20 kB**
  (gzip 681,22 kB), charge des la premiere page dashboard ;
- `src/pages/dashboard/admin/` -> un chunk `dashboard-admin` d'environ 1,3 MB ;
- `src/pages/dashboard/launcher/` -> regle morte (le code est dans
  `src/pages/launcher/`).

Or toutes ces pages sont deja importees via `lazy()` dans `src/App.tsx`, et les
24 onglets admin le sont dans `src/pages/dashboard/Admin.tsx`. Forcer un chunk
par dossier annulait le code-splitting naturel des routes.

En supprimant ces regles, deux chunks auparavant masques dans le monolithe sont
apparus : `LiveFeed` (716,44 kB : jspdf + jspdf-autotable + xlsx + fast-png +
pako, tires par `src/lib/export.ts`) et `launcher-pages` (504,96 kB : le
regroupement artificiel du launcher entrainait toute sa chaine de dependances).

## 2. Correction

Dans `vite.config.ts` :

- suppression des trois regles de regroupement par dossier, avec un commentaire
  explicatif pour ne pas les reintroduire ;
- ajout de deux regles vendor dedictees : `node_modules/jspdf` -> `vendor-pdf`,
  `node_modules/xlsx` -> `vendor-xlsx`.

Les exports PDF/XLSX restent synchrones et n'arrivent que depuis les onglets
admin / ressel ; ils ne sont plus melanges au composant `LiveFeed`.

## 3. Resultat (build de production)

| Chunk | Avant | Apres |
|-------|-------|-------|
| `dashboard-pages` | 2 345,20 kB | supprime (chunk par route) |
| `dashboard-admin` | ~1 300 kB | supprime (chunk par onglet) |
| `launcher-pages` | 504,96 kB | supprime (chunks par route) |
| `LiveFeed` | 716,44 kB | 5,44 kB |
| `vendor-pdf` | - | 430,85 kB |
| `vendor-charts` | 349,40 kB | 357,92 kB |
| `vendor-react` | 293,80 kB | 333,30 kB |
| `vendor-xlsx` | - | 281,20 kB |
| `vendor-supabase` | (absent) | 216,10 kB |
| `vendor-motion` | 6,80 kB | 127,75 kB |

**Aucun chunk > 500 kB. L'avertissement Vite « Some chunks are larger than
500 kB » a disparu.** Les variations des chunks vendors restants viennent de la
repartition des modules partages, desormais correctement separes.

## 4. Verifications

Executees sequentiellement apres la modification :

- `npm run lint` : 0 erreur / 786 avertissements (identique a l'etat precedent,
  voir `docs/LINT_POLICY.md`) ;
- `npx tsc -b --pretty false` : 0 erreur ;
- `npm test -- --run` : 37 fichiers, 272 passes | 1 ignore (273) ;
- `npm run build` : OK en 4,90 s, sans avertissement de taille.

Smoke test sur le **build de production** (`npm run preview`, port 4173,
Playwright/Edge) : 18 routes publiques et authentifiees (dont `/dashboard`,
`/admin`, `/ressel`, `/ressel/orders`, `/plan-checkout/starter`), connexion reelle
avec le compte admin de test.

- Erreurs de chunk / runtime : **0** (`dynamically imported module`,
  `Cannot access ... before initialization`, etc.) ;
- Erreurs console restantes : 23, toutes attendues et deja documentees
  (backend non deploye : 404 `get_early_access_status` / `get_public_storefront`,
  CORS `admin-2fa-secure` et `storefront`).

Le changement ne concernant que l'empaquetage, les captures et l'audit design
des 22 vues restent valables (0 `TRUNCATED`, 0 BLOCKER/HIGH,
0 `NOT_KEYBOARD_REACHED`).
