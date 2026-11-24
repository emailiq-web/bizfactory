# PROMPT MAÎTRE — Vidéo motion design « BizFactory »

> **Mode d'emploi** : copie l'intégralité de ce document dans ton agent de génération vidéo /
> ton outil de composition (HyperFrames, Remotion, After Effects, Kling, Sora…).
> Ce document est le brief. Il est volontairement exhaustif : chaque indication est une
> consigne d'exécution, pas une suggestion.
>
> **Livrable attendu** : `bizfactory-motion-explainer.mp4` (60 s, 16:9) + déclinaison
> verticale 30 s + fichiers source + `storyboard.md` + `shot-list.csv`.

---

## 0. Rôle et objectif

Tu es un **directeur artistique motion designer senior** spécialisé dans les explainers
SaaS tech premium. Tu produis une vidéo de présentation pour **BizFactory**, plateforme
SaaS e-commerce francophone qui permet de créer, gérer et développer une boutique en ligne,
avec un assistant IA intégré (Bizia), un système d'abonnements et de clés de licence, un
dashboard d'administration complet et un module de revente assistée par IA (Ressel).

**Objectif de la vidéo** : en 60 secondes, faire comprendre à un entrepreneur e-commerce
qu'il peut lancer une boutique prête à vendre très rapidement, puis piloter toutes ses
ventes depuis un seul endroit — et donner envie de rejoindre la liste d'attente.

**Promesse verrouillée (à respecter mot pour mot)** : « **une boutique prête à vendre en 5 minutes** ».
**Signature verrouillée** : « **Ta boutique, tes ventes, ta marge.** »
Ces deux phrases sont les seules revendications fortes. Elles doivent apparaître à l'écran
et être prononcées dans la voix off.

---

## 1. Contraintes non négociables

1. **Langue** : français partout (texte à l'écran, voix off, sous-titres, interfaces montrées).
2. **Chiffres autorisés** : uniquement **5 minutes**, **35 €** et **−60 %**.
   - « 35 € une fois, puis −60 % sur les abonnements mensuels suivants. »
   - N'invente **aucun** autre chiffre : pas de nombre d'utilisateurs, pas de taux de
     conversion, pas de « 99,9 % », pas de « 10 000 boutiques », pas de prix de plan
     supplémentaire, pas de statistiques chiffrées dans les graphiques (les axes portent
     des libellés, pas de valeurs numériques).
   - Les montants d'ordres dans les graphiques sont représentés par des **glyphes €** et
     des barres anonymes, sans étiquettes numériques.
3. **Aucun domaine inventé** : n'affiche **jamais** de nom de domaine public, ni aucune
   autre URL publique. Le mot « BizFactory » apparaît comme **wordmark** uniquement. Si une
   URL est nécessaire à l'écran, utilise `localhost` ou un libellé générique
   (« votre boutique »).
4. **Cohérence produit** : les écrans montrés doivent ressembler à l'application réelle :
   thème clair, accent violet, sidebar dashboard, cartes vitrées, navbar avec lien
   « Activer une licence ».
5. **Sécurité / paiement** : la séquence de paiement doit montrer une **vérification
   serveur** avant la délivrance. Ne jamais suggérer qu'un lien de checkout ou une
   redirection constitue une preuve de paiement. Aucun secret, clé API ou identifiant de
   projet réel à l'écran (pas de `cxjjvedlfalkrtmghiqr` dans la vidéo).
6. **Pas de surpromesse** : pas de « garanti », pas de « sans risque », pas de chiffre
   d'audience. Le ton est confident, concret, moderne.
7. **Accessibilité** : contraste AA minimum, sous-titres brûlés + fichier `.srt`, pas de
   flash > 3 Hz, respect de `prefers-reduced-motion` (version statique équivalente).

---

## 2. Diffusion et formats

| Format | Résolution | Durée | Ratio | Usage |
|---|---|---|---|---|
| Principal | 1920 × 1080 | 60 s | 16:9 | Landing page, présentation, YouTube |
| Vertical | 1080 × 1920 | 30 s | 9:16 | Reels, Shorts, TikTok, Stories |
| Carré | 1080 × 1080 | 15 s | 1:1 | Feed social |
| Bumper | 1920 × 1080 | 6 s | 16:9 | Pré-roll, intro de démo |

- 30 fps, timecode en secondes décimales dans ce brief.
- Zone de sécurité : 96 px sur les bords en 16:9, 72 px en 9:16 (éviter les UI overlay).
- Le vertical n'est pas un simple recadrage : recompose les plans, garde le texte centré,
  agrandis les UI de 15 % et supprime les plans 3, 6 et 9 du beat sheet.

---

## 3. Système visuel

### 3.1 Palette (hex admettant 0 tolérance)

| Rôle | Hex | Usage |
|---|---|---|
| Violet principal | `#7C3AED` | Accent, CTA, liserés, particules |
| Violet profond | `#4C1D95` | Dégradés, ombres colorées, arrière-plans sombres |
| Violet pâle | `#EDE9FE` | Surfaces secondaires, halos, housses de texte |
| Encre | `#0B0A12` | Fond des plans « sombres » (hook, offline, trust) |
| Papier | `#FAF9FF` | Fond des plans clairs (dashboard, pricing) |
| Texte encre | `#161329` | Titres et corps sur fond clair |
| Texte secondaire | `#5B5570` | Légendes, labels, sous-titres |
| Succès / marge | `#10B981` | Ventes, stock, coche de validation |
| Alerte douce | `#F59E0B` | Uniquement pour le pictogramme « attention » de la licence |

Règle : **un seul accent chaud à la fois**. Le vert succès n'apparaît que dans les séquences
« vente / marge / stock ». Le violet reste dominant sur ≥ 70 % de chaque plan.

### 3.2 Typographie

- **Display** : `Sora` (700 / 600), letter-spacing −0.04em pour les titres ≥ 64 px.
- **Interface & corps** : `Inter` (400 / 500 / 600), letter-spacing −0.01em.
- **Mono** : `JetBrains Mono` (500) pour la clé de licence, les logs et les étiquettes code.
- Pas d'italique, pas de texte en dégradé arc-en-ciel, pas d'ombre portée sur le texte.
- Hiérarchie : 1 idée par plan, 1 titre dominant (96–140 px en 16:9), 1 sous-titre
  maximum (36–44 px), pas de paragraphe > 2 lignes.

### 3.3 Grille et composition

- Grille 12 colonnes, gouttière 24 px, marge 96 px.
- Règle des tiers pour les caméras ; les UI sont toujours cadrées avec une ombre douce
  `0 24px 80px rgba(76,29,149,.18)` et un rayon de 20 px.
- Profondeur : 3 plans (fond flou 12 px, plan médium net, avant-plan 1,06×).
- Chaque plan utilise au moins **une** parallaxe (fond 4 %, UI 0 %, avant-plan 8 %).

### 3.4 Physique du mouvement

| Geste | Durée | Courbe |
|---|---|---|
| Entrée de texte | 480–620 ms | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Entrée de carte UI | 420 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` |
| Sortie | 240–320 ms | `cubic-bezier(0.7, 0, 0.84, 0)` |
| Push-in caméra | durée du plan | `linear`, 3–5 % maximum |
| Whip pan | 180 ms | `ease-in-out` |
| Rotation 3D | ≤ 8° | `spring` (damping 0.8) |
| Stagger entre éléments | 60–90 ms | — |
| Boucle ambiante (fond) | 8 s | `ease-in-out` |

- Aucun mouvement aléatoire. Aucune rotation gratuite. Tout mouvement sert la lecture.
- Les chiffres/textes ne « dansent » jamais : ils révèlent, puis se stabilisent.

---

## 4. Narration et beat sheet (60 s)

### Plan 1 — Hook (0:00 – 0:04)

- **Visuel** : fond encre, halos violets qui respirent, grain fin. Trois mots arrivent en
  masque révélant, un par un, avec 110 ms de décalage : « Ta boutique, » / « tes ventes, »
  / « ta marge. ». Le dernier mot passe en violet `#7C3AED` et reste 1,2 s.
- **Caméra** : push-in lent 4 % sur toute la durée.
- **Voix off** : « Ta boutique, tes ventes, ta marge. »
- **Audio** : un « whoosh » grave, puis un « tick » feutré à chaque mot.
- **Asset** : `A01_wordmark`, `A09_grain`.

### Plan 2 — Le problème (0:04 – 0:10)

- **Visuel** : bureau numérique en désordre — onglets empilés, tableur sans fin, panier
  abandonné, notifications qui clignotent doucement. Le tout en niveaux de gris, seul un
  petit badge violet « idée » reste coloré au centre.
- **Motion** : les onglets se chevauchent avec des micro-décalages (stagger 70 ms), puis
  tout se réduit d'un coup vers le badge « idée ».
- **Texte écran** : « Une idée. Pas des semaines. »
- **Voix off** : « Vous avez une idée. Mais entre le catalogue, le paiement et les
  commandes, le lancement se transforme en chantier. »
- **Audio** : typage clavier étouffé, notifications sourdes, puis silence net.
- **Asset** : `A03_ui_capture`, `A08_icons`, `A04_desktop_frame`.

### Plan 3 — Bizia entre en scène (0:10 – 0:18)

- **Visuel** : le badge « idée » se transforme en bulle de chat. Le curseur tape une
  phrase (« Crée ma boutique mode durable »), la réponse de Bizia se déroule ligne par
  ligne, puis **match-cut** : la réponse devient une fiche produit, puis une page produit,
  puis un prix, puis une boutique complète. Six étapes lisibles en 8 s (~1,3 s chacune).
- **Motion** : révélation par masque de gauche à droite, puis morphing entre écrans.
  Le curseur clignote à 2 Hz maximum.
- **Texte écran** : « Idée → Description → Visuel → Produit → Prix → Boutique »
  (6 pastilles, la dernière en violet plein).
- **Voix off** : « Avec Bizia, l'assistant IA, vous décrivez votre idée. La boutique se
  construit étape par étape : description, visuel, produit, prix. »
- **Audio** : frappe douce par étape, « pop » montant à chaque pastille, nappe qui s'ouvre.
- **Asset** : `A02_bizia`, `A03_ui_capture`, `A05_storefront`, `A06_license_key`.

### Plan 4 — La promesse (0:18 – 0:22)

- **Visuel** : plan très propre, fond papier, chronomètre minimaliste en Sora 140 px
  qui se stabilise sur « 5 minutes ». Sous-titre : « une boutique prête à vendre en 5 minutes ».
  Le mot « prête à vendre » est souligné d'un trait violet 6 px qui se dessine.
- **Caméra** : aucun mouvement, plan fixe — c'est un plan de respiration.
- **Voix off** : « Une boutique prête à vendre en 5 minutes. »
- **Audio** : tout s'arrête 200 ms, puis un accord violet (sol–do–mi) doux.
- **Asset** : `A01_wordmark`, `A15_endcard_base`.

### Plan 5 — Le dashboard (0:22 – 0:30)

- **Visuel** : la boutique « rentre » dans une fenêtre de dashboard. Sidebar à gauche,
  cartes KPI en haut, graphique en barres anonyme (glyphes €, sans valeurs), tableau de
  commandes en bas. Une commande arrive : la ligne s'ajoute, le stock passe de n à n−1
  (représenté par une barre qui diminue d'un cran, **sans chiffre**), la courbe de marge
  monte d'un cran en vert `#10B981`.
- **Motion** : stagger des cartes 80 ms, ligne de commande qui glisse depuis la droite,
  compteur de stock animé par une barre seulement.
- **Texte écran** : « Tout. Au même endroit. »
- **Voix off** : « Commandes, produits, expéditions, analytics : tout est piloté depuis un
  seul dashboard. Chaque vente met le stock à jour et votre marge se calcule toute seule. »
- **Audio** : « ding » feutré à la commande, clic mécanique doux pour le stock, nappe
  rythmique à 110 BPM qui démarre ici.
- **Asset** : `A03_ui_capture`, `A10_charts`, `A08_icons`.

### Plan 6 — Les modules (0:30 – 0:38)

- **Visuel** : grille 2 × 3 de cartes flottantes sur fond papier, chacune avec une icône
  violette et un titre court, en apparition en cascade (stagger 90 ms) :
  `Ressel` (revente IA), `Licences` (clés `BF-…`), `Abonnements`, `Administration`,
  `Waitlist`, `Intégrations`.
- **Motion** : les cartes se soulèvent de 12 px puis redescendent ; un léger tilt 3° à
  l'apparition. Aucune rotation continue.
- **Texte écran** : « Un écosystème, pas un outil de plus. »
- **Voix off** : « Et quand vous grandissez : Ressel pour la revente assistée, les clés de
  licence, les abonnements, l'administration et les intégrations. »
- **Audio** : six « tick » ascendants, puis un « swell » chordal.
- **Asset** : `A11_module_cards`, `A06_license_key`, `A08_icons`.

### Plan 7 — Paiement vérifié (0:38 – 0:46)

- **Visuel** : fond encre. Une carte de paiement abstraite → une enveloppe « intention de
  paiement » → un **bouclier serveur** qui s'allume → une coche verte → la commande se
  matérialise dans le dashboard et le stock baisse d'un cran.
- **Motion** : flux linéaire de gauche à droite, un seul point lumineux qui traverse les
  quatre étapes (2 s par étape). Le bouclier pulse une fois à 0,8 Hz maximum.
- **Texte écran** : « Paiement vérifié côté serveur. » + petit label mono :
  `PaymentIntent → vérification → commande`.
- **Voix off** : « Le paiement est vérifié côté serveur avant chaque délivrance. Un lien
  ne suffit jamais : la commande n'est créée qu'après confirmation. »
- **Audio** : « scan » électronique feutré, puis « lock » grave et satisfaisant.
- **Asset** : `A07_payment_shield`, `A10_charts`, `A08_icons`.

### Plan 8 — Accès anticipé (0:46 – 0:54)

- **Visuel** : fond papier, grande carte violette centrale. En haut `ACCES ANTICIPÉ`,
  au centre `35 €` en Sora 140 px, dessous `une fois`, puis un trait de séparation,
  puis `−60 %` en violet profond, `sur les abonnements mensuels suivants`.
- **Contrainte** : aucune autre offre, aucun autre prix, aucun « facile », aucune
  promesse de remboursement. Les abonnements annuels, packs lifetime et Ressel Elite
  ne sont **pas** mentionnés dans cette vidéo.
- **Motion** : `35 €` se révèle par masque vertical, puis `−60 %` arrive par le bas avec
  un rebond amorti. La carte s'incline de 2° puis se redresse.
- **Voix off** : « L'accès anticipé est à 35 € une fois, puis −60 % sur les abonnements
  mensuels suivants. »
- **Audio** : « cash register » très feutré (une seule fois), puis nappe qui se calme.
- **Asset** : `A12_early_access_card`, `A01_wordmark`.

### Plan 9 — End card (0:54 – 1:00)

- **Visuel** : retour au fond encre et aux halos violets du hook. Wordmark BizFactory
  centré, signature « Ta boutique, tes ventes, ta marge. » en 72 px, puis un bouton
  « Rejoindre la liste d'attente » en violet plein qui s'allume. Le tout tient 6 s,
  dernière seconde en freeze pour la capture d'écran.
- **Voix off** : « BizFactory. Ta boutique, tes ventes, ta marge. »
- **Audio** : accord final tenue 2 s, fondu 400 ms.
- **Asset** : `A15_endcard_base`, `A01_wordmark`.

### Déclinaison verticale 30 s

Garde les plans 1 (3 s), 3 (7 s), 4 (4 s), 5 (6 s), 7 (5 s), 8 (3 s), 9 (2 s).
Supprime 2, 6. Remplace les transitions douces par des coupes nettes à 0:03, 0:10,
0:14, 0:20, 0:25. Voix off réécrite plus dense, même ton, mêmes chiffres autorisés.

---

## 5. Shot list (à exporter en `shot-list.csv`)

| # | Timecode | Durée | Motion / caméra | Texte à l'écran | Voix off (extrait) | Asset | Audio |
|---|---|---|---|---|---|---|---|
| 1 | 0:00–0:04 | 4 s | push-in 4 %, masque mot à mot | Ta boutique, tes ventes, ta marge. | identique | A01 A09 | whoosh + ticks |
| 2 | 0:04–0:10 | 6 s | chevauchement onglets, réduction | Une idée. Pas des semaines. | Vous avez une idée… | A03 A08 A04 | clavier, notifications |
| 3 | 0:10–0:18 | 8 s | typing + morph 5 écrans | Idée → … → Boutique | Avec Bizia… | A02 A03 A05 A06 | pops ascendants |
| 4 | 0:18–0:22 | 4 s | plan fixe, trait souligné | une boutique prête à vendre en 5 minutes | identique | A01 A15 | silence + accord |
| 5 | 0:22–0:30 | 8 s | stagger cartes, ligne commande | Tout. Au même endroit. | Commandes, produits… | A03 A10 A08 | ding, clic, nappe 110 BPM |
| 6 | 0:30–0:38 | 8 s | cascade 2×3, tilt 3° | Un écosystème, pas un outil de plus. | Et quand vous grandissez… | A11 A06 A08 | 6 ticks + swell |
| 7 | 0:38–0:46 | 8 s | point lumineux, flux gauche→droite | Paiement vérifié côté serveur. | Le paiement est vérifié… | A07 A10 A08 | scan + lock |
| 8 | 0:46–0:54 | 8 s | masque vertical + rebond | 35 € une fois · −60 % mensuels | L'accès anticipé est à… | A12 A01 | caisse feutrée |
| 9 | 0:54–1:00 | 6 s | halos respirants, bouton allumé | Ta boutique, tes ventes, ta marge. | BizFactory. Ta boutique… | A15 A01 | accord final |

---

## 6. Inventaire des assets (à générer ou à capturer)

| ID | Fichier | Type | Spécification | Prompt / méthode |
|---|---|---|---|---|
| A01 | `A01_wordmark.svg` | Vectoriel | 2400 × 600, violet `#7C3AED`, fond transparent | Construire en vectoriel avec `Sora 700` ; pas d'image générée, pas d'effet 3D. Variante blanche pour fond encre. |
| A02 | `A02_bizia.png` | 3D / 2.5D | 1024 × 1024, alpha | `friendly abstract AI orb assistant, soft violet glass sphere, subtle inner glow, tiny spark particles, minimal, no face, no text, studio lighting, transparent background, high detail, premium SaaS mascot` |
| A03 | `A03_ui_capture.png` ×6 | Capture réelle | 2560 × 1440, suffix `@2x` | Capturer l'app elle-même (`localhost:5173`) : dashboard, produits, commandes, pricing, chat Bizia, page boutique. Aucune UI inventée, aucun faux chiffre. Flouter les données personnelles. |
| A04 | `A04_desktop_frame.png` | Mockup | 1920 × 1200, alpha | `clean thin-bezel laptop mockup, front view, dark graphite, transparent background, no logo, soft shadow, photoreal, isolated` |
| A05 | `A05_storefront.png` | UI composée | 2560 × 1440 | Dériver de A03 : boutique mode, hero clair, violet accent, bouton « Voir la boutique ». Aucun produit tiers réel. |
| A06 | `A06_license_key.png` | Overlay UI | 1200 × 400, alpha | Carte mono : `BF-XXXXXX-XXXXXX-XXXXXX`, police `JetBrains Mono`, pastille « active » vert `#10B981`, coins 16 px. À construire en code, pas en image. |
| A07 | `A07_payment_shield.png` | 3D / 2.5D | 1024 × 1024, alpha | `minimal violet shield icon, glossy soft 3D, check mark inside, subtle rim light, no text, transparent background, premium fintech illustration style` |
| A08 | `A08_icons.svg` | Set vectoriel | 24 × 24, stroke 1.75 | Style Lucide : panier, commande, camion, graphique, clé, bouclier, licence, watt, globe, mail, réglages. Couleur courante via `currentColor`. |
| A09 | `A09_grain.png` | Texture | 1920 × 1080, tuile | Bruit fin 2 % + dégradé radial violet profond → encre. À générer en code (canvas/CSS), pas en image lourde. |
| A10 | `A10_charts.png` | UI vectorielle | 1600 × 900 | Barres anonymes, axe X = libellés de jours, axe Y = glyphe `€` uniquement, aucune valeur numérique, courbe de marge vert `#10B981`. |
| A11 | `A11_module_cards.png` ×6 | UI composée | 600 × 400 chacune | Fond papier, rayon 20 px, ombre douce violette, icône A08 + titre Sora 600 32 px. |
| A12 | `A12_early_access_card.png` | UI composée | 1600 × 1000 | Carte violet profond, rayon 28 px, `35 €` Sora 700 140 px blanc, `−60 %` Sora 600 96 px violet pâle, séparateur 2 px `rgba(255,255,255,.2)`. |
| A13 | `A13_admin_2fa.png` | Capture floutée | 1200 × 800 | Modale de vérification admin, champs masqués, aucun secret visible. Facultatif coupé en vertical. |
| A14 | `A14_euro_glyph.png` | Vectoriel | 256 × 256 | Glyphe `€` Sora 700, violet ou vert succès selon plan. |
| A15 | `A15_endcard_base.png` | Fond | 1920 × 1080 | Encre + halos violets + grain A09, espace central libre pour wordmark et signature. |

**Règles d'assets** : tout ce qui est UI doit être **capturé depuis l'application**, pas
re-dessiné approximativement. Tout ce qui est 3D doit être léger (≤ 2 Mo par PNG) et
rendu sur fond transparent. Aucun logo de tiers (Stripe, Google, etc.) : utiliser des
formes abstraites et des libellés génériques.

---

## 7. Direction audio

- **Musique** : 110 BPM, 4/4, lo-fi-tech minimal — piano feutré, sub bass douce,
  clap léger, pas de voix, pas de guitare saturée. Entrée au plan 5, montée au plan 6,
  retrait au plan 8, accord final au plan 9.
- **SFX** : whoosh grave, ticks de frappe, pops ascendants, ding de commande, clic de
  stock, scan électronique, lock grave, caisse feutrée (une seule fois). Tous les SFX
  sont **secs et courts** (< 400 ms), jamais « épiques ».
- **Voix off** : femme, français neutre, timbre chaud et posé, ~150 mots/min, style
  « confident » — ni publicitaire, ni monotone. Prononcer clairement « 35 euros » et
  « moins soixante pour cent ». Applications : élision correcte de « l'accès »,
  « qu'une », « qu'après ».
- **Mix** : voix −6 dBFS peak, musique −20 dBFS sous la voix (ducking 3 dB), SFX −14 dBFS,
  loudness final **−14 LUFS**, true peak ≤ −1 dBTP, AAC 48 kHz / 256 kbps.
- **Sous-titres** : brûlés en Inter 500 40 px, fond `rgba(11,10,18,.72)`, rayon 8 px,
  maximum 2 lignes, synchronisés au mot près ; fournir aussi `srt/fr.srt` et `srt/en.srt`.

---

## 8. Implémentation technique (si tu composes en code)

- Composition : 1920 × 1080, 30 fps, 1800 frames. Découper en 9 scènes nommées
  `s01_hook` … `s09_endcard`, avec `in`/`out` en frames.
- Structure recommandée : un composant par scène, un composant `WordReveal` réutilisable
  (masque + stagger), un composant `UIFrame` (ombre + parallaxe), un composant `HaloField`
  (fond respirant), un `CaptionLayer` global piloté par le timecode.
- Transitions : match-cut (3→4, 5→6), whip pan 180 ms (2→3), crossfade 12 frames
  (6→7, 8→9). Aucune transition « glossy » ou 3D tourbillonnante.
- Export : H.264 High Profile, 12 Mbps, yuv420p, AAC 256 kbps, sRGB. Fichiers source
  éditables + séquence finale + JPEG de poster (plan 4).
- Versions : générer automatiquement le 9:16 et le 1:1 depuis les mêmes scènes avec des
  `variants` de cadrage, pas depuis un recadrage post-render.
- Performance : précharger les images en `decoding="async"`, éviter les filtres CSS
  coûteux sur les UI, limiter les ombres à 2 par plan.
- Reduced motion : fournir `prefers-reduced-motion` → plans fixes, fondus 120 ms,
  aucun push-in, aucune particule.

---

## 9. Critères d'acceptation (check-list finale)

- [ ] Les deux phrases verrouillées apparaissent **à l'écran et dans la voix off**.
- [ ] Aucun chiffre autre que 5 minutes, 35 € et −60 %.
- [ ] Aucune URL publique, aucun nom de domaine inventé, aucun secret ou identifiant de projet.
- [ ] La séquence paiement montre bien : intention → **vérification serveur** → commande → stock −1.
- [ ] Le graphique de marge est vert `#10B981`, le reste du temps le violet domine.
- [ ] Toutes les UI sont capturées depuis l'app réelle et restent lisibles en 9:16.
- [ ] Sous-titres FR + EN fournis, contraste AA, pas de flash > 3 Hz.
- [ ] Durées exactes : 60 s / 30 s / 15 s / 6 s, 30 fps.
- [ ] `storyboard.md`, `shot-list.csv`, `assets/`, `audio/`, `srt/`, `.mp4` et sources live.

---

## 10. Anti-prompt (à exclure expressément)

`texte en dégradé arc-en-ciel` · `confettis` · `confetti explosion` · `rotation 360°
gratuite` · `lens flare` · `bokeh excessif` · `typographie script` · `voix
publicitaire surexcitée` · `musique épique` · `chiffres gonflés` · `témoignages
inventés` · `logo tiers` · `URL inventée` · `dashboard rempli de nombres aléatoires` ·
`flou motion sur le texte` · `flash lumineux` · ` IA générique « futuriste » sans rapport
avec le produit`.

---

### Livrable final attendu

```
bizfactory-motion-explainer/
├── storyboard.md
├── shot-list.csv
├── prompt-video.md          (ce document)
├── assets/                  (A01…A15)
├── audio/                   (music.wav, sfx/, vo.wav)
├── srt/                     (fr.srt, en.srt)
├── scenes/                  (composants source)
└── renders/
    ├── bizfactory-motion-explainer-16x9-60s.mp4
    ├── bizfactory-motion-explainer-9x16-30s.mp4
    ├── bizfactory-motion-explainer-1x1-15s.mp4
    └── bizfactory-motion-explainer-bumper-6s.mp4
```
