# Lot C — bouton Retour

## Composant partagé
`src/components/bouton-retour.tsx` : lien `<Link>` avec icône chevron gauche, libellé « Retour », `aria-label="Retour"`, `data-testid="bouton-retour"`, zone tactile `min-h-[44px] min-w-[44px]`, focus clavier visible. Il pointe toujours vers l'écran parent passé en `href` (donc un lien direct mène au bon endroit). La confirmation s'affiche si `garde` est vrai ou si un élément `[data-modifie="true"]` est présent.

## Sous-lot 1 — Doctorant, Ma thèse (fait)
| Écran | Parent | Retour |
|---|---|---|
| `/doctorant/ma-these` | `/doctorant` | `BoutonRetour` |
| `/doctorant/ma-these/jalons` | `/doctorant/ma-these` | `BoutonRetour` |
| `/doctorant/ma-these/reunions` | `/doctorant/ma-these` | `BoutonRetour` |
| `/doctorant/ma-these/documents` | `/doctorant/ma-these` | `BoutonRetour` (état sans thèse ; la vue documents garde sa propre navigation à remplacer au sous-lot suivant) |

Test : `tests/retour-doctorant.test.ts` (composant + destination de chaque écran + absence de l'ancien lien).

## À faire
- Remplacer les autres retours : messagerie, encadrement, annonces, sanctions, forfait retour du docteur, de l'enseignant et de l'étudiant.
- Ajouter le bouton aux écrans qui n'en ont pas (80 routes moins accueils et connexion).
- Confirmation de saisie non enregistrée : brancher `data-modifie` sur les formulaires (notes, incidents, messages, profil).
- Fermeture uniforme des fenêtres (Échap + croix 44 x 44).
- Colonne « Retour » de `docs/INVENTAIRE-ECRANS.md`.
