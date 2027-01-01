# Lot C — bouton Retour

## Composant partagé
`src/components/bouton-retour.tsx` : lien `<Link>` avec icône chevron gauche, libellé « Retour », `aria-label="Retour"`, `data-testid="bouton-retour"`, zone tactile `min-h-[44px] min-w-[44px]`, focus clavier visible. Il pointe toujours vers l'écran parent passé en `href` (donc un lien direct mène au bon endroit). La confirmation s'affiche si `garde` est vrai ou si un élément `[data-modifie="true"]` est présent.

## Sous-lot 1 — Doctorant, Ma thèse (fait, CI verte sur 5bafc2bc)
| Écran | Parent | Retour |
|---|---|---|
| `/doctorant/ma-these` | `/doctorant` | `BoutonRetour` |
| `/doctorant/ma-these/jalons` | `/doctorant/ma-these` | `BoutonRetour` |
| `/doctorant/ma-these/reunions` | `/doctorant/ma-these` | `BoutonRetour` |
| `/doctorant/ma-these/documents` | `/doctorant/ma-these` | `BoutonRetour` (état sans thèse ; la vue documents garde sa navigation interne) |

Test : `tests/retour-doctorant.test.ts`.

## Sous-lot 2 — Doctorant, annonce, affectations, profil (fait, CI verte sur db4fd198)
| Écran | Parent | Retour |
|---|---|---|
| `/doctorant/annonces/[id]` | `/doctorant/annonces` | `BoutonRetour` ; ancien lien « Retour aux annonces » supprimé |
| `/doctorant/affectations` | `/doctorant` | `BoutonRetour` en tête de page |
| `/doctorant/profil` | `/doctorant` | `BoutonRetour` en tête de page |

Test : `tests/retour-doctorant-2.test.ts`.

## Sous-lot 3 — Notifications (fait, CI verte sur 505ca22f)
| Écran | Parent | Retour |
|---|---|---|
| `/doctorant/notifications` | `/doctorant` | `BoutonRetour` rendu par `NotificationsView` (prop `retourHref`) |
| `/notifications` (étudiant) | `/tableau-de-bord` | idem |

`NotificationsView` accepte `retourHref?: string` ; sans cette prop, pas de bouton (l'appel enseignant n'est pas touché). Test : `tests/retour-notifications.test.ts`.

## Sous-lot 4 — Annonces (fait, CI verte sur fac32994)
| Écran | Parent | Retour |
|---|---|---|
| `/doctorant/annonces` | `/doctorant` | `BoutonRetour` rendu par `AnnoncesView` (prop `retourHref`) |
| `/annonces` (étudiant) | `/tableau-de-bord` | idem |
| `/enseignant/annonces` | `/enseignant` | idem |
| `/doctorant/annonces/[id]` | `/doctorant/annonces` | `BoutonRetour` (déjà sous-lot 2) |
| `/annonces/[id]` (étudiant) | `/annonces` | `BoutonRetour` ; ancien lien « Retour aux annonces » supprimé |
| `/enseignant/annonces/[id]` | `/enseignant/annonces` | idem |

`AnnoncesView` accepte `retourHref?: string` ; sans cette prop, pas de bouton. Test : `tests/retour-annonces.test.ts`.

## Sous-lot 5 — Doctorant : supports, surveillances, emploi du temps, notes (fait, CI verte sur le commit de doc)
| Écran | Parent | Retour |
|---|---|---|
| `/doctorant/support-de-cours` | `/doctorant` | `BoutonRetour` en tête de page |
| `/doctorant/support-de-cours/[courseId]` | `/doctorant/support-de-cours` | `BoutonRetour` en tête de page |
| `/doctorant/surveillances` | `/doctorant` | idem |
| `/doctorant/surveillances/[id]` | `/doctorant/surveillances` | idem |
| `/doctorant/emploi-du-temps` | `/doctorant` | idem |
| `/doctorant/emploi-du-temps/[id]` | `/doctorant/emploi-du-temps` | idem (ancien lien « ← Emploi du temps » remplacé) |
| `/doctorant/notes` | `/doctorant` | idem |

Test : `tests/retour-doctorant-3.test.ts`.

## Reste à faire
- Doctorant : ma-thèse documents (vue interne), messagerie (6 écrans), notes feuille (`/doctorant/notes/[evaluationId]`), appels et signalements (`/doctorant/emploi-du-temps/[id]/appel`, `/signalement`), appels et incidents de surveillance (`/doctorant/surveillances/[id]/appel`, `/incident`).
- Enseignant : tous les écrans (accueil exclu), dont encadrement et messagerie ; `TeacherNotificationsView` n'a pas encore de bouton.
- Étudiant : tous les écrans restants (accueil exclu).
- `data-modifie="true"` sur les formulaires (notes, appel, incident, message, profil) et test de la confirmation.
- Fermeture uniforme des fenêtres (Échap + croix 44 x 44).
- Colonne « Retour » de `docs/INVENTAIRE-ECRANS.md` : à reporter pour les 23 écrans faits, puis les autres.
- Vérification visuelle de la position du bouton sur captures.
