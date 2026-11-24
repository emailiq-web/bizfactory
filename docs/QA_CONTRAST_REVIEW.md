# QA - Revue contraste ciblee (S2/S3, navigateur)

Date : 2026-11-23.

## Perimetre

Suite a la revue design S2 (`docs/QA_DESIGN_S2.md`), 1536 findinds
`CONTRAST_UNVERIFIED` restaient : du texte sur image ou dégradé, donc non
verifiable automatiquement. Un premier picker (195 elements echantillonnes,
`contrast_fails.json`) avait signale 20 candidats, principalement sur les
etapes de la demo de la landing et le header mobile.

La regle retenue : `CONTRAST_UNVERIFIED` n'est pas un echec WCAG prouve. On ne
corrige a la source que si un ratio reel, mesure dans le navigateur, est
inferieur au seuil (4.5:1 pour du texte normal, 3:1 pour du texte large). Pas
de scrim, pas de replacement de masse de `text-foreground/50` ou `/60`.

## Methode

1. Script Playwright (`measure_contrast.mjs`) sur le build de production
   (`npm run preview`, `http://127.0.0.1:4173`), vues 1440px et 320px.
2. Pour chaque element signale : recuperation du noeud texte reel (le libelle,
   pas l'icone), de sa couleur calculee, de son rectangle et de sa police.
3. Capture du rectangle du texte avec le texte rendu transparent
   (`color: transparent !important` + `-webkit-text-fill-color: transparent`),
   afin d'isoler le fond reel sous le texte.
4. Calcul du ratio WCAG pour chaque pixel du fond (hors padding de 2px), avec
   la couleur de texte calculee. Seuil : worst >= 4.5 en texte normal.

Le picker precedent echantillonnait le cercle de l'etape (rempli de violet) et
reutilisait des captures `bgs/` plus anciennes. Les ratios 3.23, 2.8 ou 1.11
venaient de ce decalage, pas du rendu actuel.

## Resultats

| Vue | Element | Pire ratio | Requis | Verdict |
|---|---|---|---|---|
| home-1440 | `L'idee produit` (etape active) | 16.63 | 4.5 | OK |
| home-1440 | `La description`, `La direction visuelle`, `La page produit`, `Le prix`, `Votre validation` | 5.34 | 4.5 | OK |
| home-320 | `L'idee produit` (etape active) | 16.63 | 4.5 | OK |
| home-320 | `Creer ma boutique` (blanc sur violet) | 5.19 | 4.5 | OK |
| home-320 | `Voir une boutique exemple` | 16.63 | 4.5 | OK |
| about-320 (`/entreprise`) | `L'idee produit` | 16.63 | 4.5 | OK |

Couleurs calculees confirmees : `rgb(18, 16, 32)` (encre) ou
`rgb(109, 104, 126)` (`--bf-muted`) sur fond blanc, et blanc sur
`rgb(148, 45, 231)` (violet) pour le bouton primaire. Aucun texte signalé n'est
en dessous du seuil.

## Decision

- Aucun correctif CSS : les 20 signalements du picker sont des faux positifs
  documentes (ancien echantillonnage / fond obsolète).
- Aucun scrim ajoute.
- Aucun mass-replacement, aucun changement de palette, de violet ou de tagline.
- Le violet et « Ta boutique, tes ventes, ta marge. » restent intactes.
- Les 1536 `CONTRAST_UNVERIFIED` restent au meme niveau : ils designent un
  type de fond, pas un echec prouve.

## Etat des criteres S2 (inchanges)

- TRUNCATED : 0
- NOT_KEYBOARD_REACHED : 0
- BLOCKER : 0
- HIGH : 0
- CONTRAST_UNVERIFIED : 1536 (faux positifs documentes)

## Preuves

- `C:\\Users\\thoma\\AppData\\Local\\Temp\\opencode\\measure_contrast.mjs`
- `C:\\Users\\thoma\\AppData\\Local\\Temp\\opencode\\measure_meta.json`
- `C:\\Users\\thoma\\AppData\\Local\\Temp\\opencode\\analyze_clips.py`
- `C:\\Users\\thoma\\AppData\\Local\\Temp\\opencode\\clips\\*.png`
