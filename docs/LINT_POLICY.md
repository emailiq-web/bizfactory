# Politique ESLint

## Périmètre

`npm run lint` analyse les sources TypeScript/JavaScript du dépôt. Les répertoires
suivants sont exclus car ils contiennent des artefacts générés, jamais du code
maintenu à la main :

- `dist/`
- `build/`
- `src-tauri/target/`
- `node_modules/`

Le fichier `eslint.config.js` est la source de vérité de ces exclusions.

## Règles en avertissement

Les règles ci-dessous sont volontairement en `warn` et non en `error` :

| Règle | Raison |
|-------|--------|
| `@typescript-eslint/no-explicit-any` | Dette historique : des centaines d'usages `any` existent dans les services et les pages. Le code ajouté doit éviter `any` ; les usages existants restent visibles. |
| `@typescript-eslint/no-empty-object-type` | Interfaces vides historiques utilisées comme simples contrats de props. |
| `react-hooks/set-state-in-effect`, `purity`, `refs`, `static-components` | Règles consultatives ajoutées par `eslint-plugin-react-hooks` v7 (React Compiler). Elles signalent des motifs sûrs aujourd'hui mais à migrer progressivement. |
| `react-refresh/only-export-components` | Impacte uniquement le Hot Module Replacement en développement, jamais le comportement en production. |

`react-hooks/exhaustive-deps` reste en avertissement : les dépendances manquantes
sont examinées au cas par cas, car certaines seraient des boucles de rendu.

## Ce qui bloque

Toute erreur (`severity: error`) bloque la validation : variables inutilisées,
blocs vides non commentés, violations de `rules-of-hooks`, mutations d'objets de
hook, erreurs de syntaxe, etc. Ces erreurs ont été corrigées à la source, sans
`eslint-disable` ni modification de comportement métier.

## Vérification

```bash
npm run lint
npx eslint . -f json -o eslint_out.json   # inventaire complet (fichier non suivi)
```

Le résultat attendu est `0 error` ; les avertissements sont la dette documentée
ci-dessus et feront l'objet de correctifs incrémentaux.
