# DESIGN.md — page d'attente BizFactory

Périmètre : la page bloquante de liste d'attente (`WaitlistGate`,
`waitlist-landing-page-with-countdown-timer.tsx`, sa feuille de style, la config
`lib/waitlist.ts` et les réglages admin associés). Le reste du site n'est pas
modifié par ce document.

## Direction

Page sombre et centrée, fond cinématique animé, une seule carte en verre dépoli.
Le violet BizFactory reste l'unique accent : la traînée de lumière du composant
de référence (rouge/magenta) a été remplacée par un dégradé indigo → violet →
lilas. Aucune preuve inventée : ni chiffre d'inscrits, ni avatar, ni avis, ni
logo, ni photo. Si une information n'est pas vérifiée, elle n'apparaît pas.

## Palette

Une seule famille de couleurs, déclinée par transparence pour les fonds, les
bordures et les anneaux de focus.

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--bf-wl-bg` | `#0b0716` | Fond de page |
| `--bf-wl-surface` | `rgba(22, 16, 38, 0.58)` | Carte en verre |
| `--bf-wl-ink` | `#f6f3fb` | Texte principal |
| `--bf-wl-muted` | `#a9a1b8` | Texte secondaire |
| `--bf-wl-violet` | `#a78bfa` | Accent, focus, texte d'accent |
| `--bf-wl-violet-deep` | `#7c3aed` | Bouton principal |
| `--bf-wl-violet-soft` | `rgba(124, 58, 237, 0.18)` | Fond du badge et pictogramme |
| `--bf-wl-line` | `rgba(167, 139, 250, 0.22)` | Bordures et grille |

Toutes les valeurs sont définies dans la feuille de style. Aucune couleur en dur
dans le composant, hors blanc du texte sur le bouton et du fond WebGL.

## Typographie

Deux familles seulement : `Space Grotesk` pour les titres et les chiffres du
compte à rebours, `Manrope` pour le texte courant.

## Forme et icônes

Un seul rayon, `--bf-wl-radius: 18px`, utilisé par la carte, les champs, les
boutons, la confirmation et la modale admin. La pilule de navigation utilise un
rayon plein (999px) — c'est la seule exception, voulue par le style de référence.
Icônes `lucide-react` uniquement, zéro emoji. Aucune image, aucun avatar.

## Mouvement

Traînée de lumière `Three.js` : courbe de Bézier + deux tubes (`TubeGeometry`),
shader additif violet, rotation et pulsation lentes. Le canvas est `fixed`,
`pointer-events: none`, libéré intégralement au démontage (géométries,
matériaux, renderer, `requestAnimationFrame`, listener de resize). Si WebGL est
indisponible, le dégradé CSS reste affiché. `prefers-reduced-motion` rend une
seule image fixe et désactive les transitions de la page et de la modale.

## Texte

Français direct. Phrases courtes. Pas de tiret long, pas de formule du type
« boostez votre productivité ». Seuls les chiffres autorisés apparaissent :
`35 €`, `-60 %` et « une boutique prête à vendre en 5 minutes ». Les actions
sont nommées par leur effet : « Être prévenu », « Accès anticipé payant ».

## Actions

1. E-mail : enregistré via la RPC `join_waitlist` ; une erreur serveur empêche
   toute confirmation visuelle.
2. Accès anticipé payant : ouvre le parcours dédié `/acces-anticipe`
   (`enterEarlyAccessFocus()`), sans navigation vers la liste d'attente.
   `35 €` une fois puis `-60 %` sur les abonnements mensuels.
3. Accès bêta admin : bouton réservé aux comptes `admin`, vérifié côté serveur
   par code 2FA. Le bypass de session ne donne aucun droit.

Les trois éléments de la pilule de navigation sont tous réels : l'élément actif
est un libellé, les deux autres appellent les actions ci-dessus. Aucun lien mort.

## Contrôles avant mise en ligne

```
npx tsc -b --pretty false
npm test -- --run --maxWorkers=1
npm run build
git diff --check
```

Vérifier aussi que le compte à rebours affiche bien le 1er janvier 2027, que le
focus reste visible au clavier, qu'aucun chiffre d'inscrits n'apparaît et que le
canvas WebGL est bien retiré du DOM au démontage.
