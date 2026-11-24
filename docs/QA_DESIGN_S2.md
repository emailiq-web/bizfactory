# QA design - Semaine 2 (troncatures et contraste)

Date : 2026-11-23. Perimetre : corrections UI de la semaine 2 du plan d'amelioration.

## 1. Troncatures : 72 -> 0

Audit de rendu (`design-qa`) sur 22 vues (largeurs 320 et 1440), avant/apres :

| Audit | BLOCKER | HIGH | TRUNCATED | NOT_KEYBOARD_REACHED | CONTRAST_UNVERIFIED |
|-------|---------|------|-----------|----------------------|---------------------|
| audits6 (avant S2) | 0 | 0 | 72 | 0 | 1536 |
| audits7 (apres S2) | 0 | 0 | 0 | 0 | 1536 |

Corrections appliquees :

- `src/components/DashboardLayout.tsx` : libelles de la sidebar en `flex-1 min-w-0
  leading-tight break-words` ; nom et e-mail du pied de page sans `truncate`
  (`break-words` / `break-all`).
- `src/pages/dashboard/Payouts.tsx` : `truncate` retire du libelle pays.
- `src/pages/Blog.tsx` : `line-clamp-3` retire des extraits d'article.
- `src/components/ui/bottom-nav-bar.tsx` + `DashboardLayout.tsx` : champ
  `shortLabel` pour la barre de navigation mobile. A 320 px, cinq boutons
  laissent ~48 px au libelle ; les libelles longs (« Votre boutique »,
  « Paiements & commandes », « Vos produits ») etaient tronques. Les libelles
  courts affiches sont « Boutique », « Payer », « Produits » ; l'`aria-label`
  complet reste intact pour les lecteurs d'ecran.

Methode : `title` seul ne suffit pas — la regle mesure l'ellipse visuelle. La
correction retenue est le wrap / des libelles courts, pas l'ajout d'infobulles.

## 2. Contraste cible (home / entreprise / pricing)

Les 1536 `CONTRAST_UNVERIFIED` sont des **verifications manuelles** : texte
pose sur une image ou un degrade, que l'outil ne peut pas calculer. Ce ne sont
pas des echecs WCAG prouves. Leur nombre est **identique** avant et apres S2 :
aucune regression introduite.

Verification programmatique complementaire (picker) :

- Captures « fond seul » (texte rendu transparent) des 22 vues, puis
  echantillonnage RGB 3x3 au centre de chaque boite de texte signalee et
  calcul du ratio WCAG (seuil 4.5, ou 3.0 pour le texte large).
- 195 elements echantillonnes, 20 signalements de ratio faible sur un point.
- **Pricing : 0 signalement** en 320 et 1440 -> exigence « tarifs lisibles en
  theme clair » validee.
- Les autres signalements concentrent le texte sur degrade de la demo
  (etapes « L'idee produit », « La description », ...) et quelques CTA.
  Leurs medianes sont le plus souvent elevees (21.0, 16.63, 5.34) : le texte
  est majoritairement tres lisible, un seul point d'echantillon tombe sur une
  zone claire du degrade. Le picker est une approximation : il ne reproduit
  pas le rendu `background-clip: text` ni les ombres colorees.

Decision : ne pas ajouter de scrim ni mass-replacer `text-foreground/50|60`
sans preuve visuelle d'un echec. Ces elements restent en attente de revue
humaine (cf. S3 - dette accessibilite). Aucun faux positif n'a ete masque via
`design-qa: allow`.

## 3. Etat des erreurs réseau attendues

Le rejeu navigateur (`capture_run6.log`) montre 28 erreurs réseau :
`rpc/get_early_access_status` (404), `rpc/get_public_storefront` (404),
`functions/v1/admin-2fa-secure` (CORS/ERR_FAILED), `functions/v1/storefront`
(ERR_FAILED). Ces endpoints ne sont pas deployes sur le projet live ; le
frontend échoue en `fail-closed` comme prévu. Aucune n'est une regression S2.
