# Inventaire des écrans et parcours — trois espaces

Source : `src/app/**/page.tsx` (81 routes vérifiées le 01/01/2027 par `find src/app -name page.tsx | wc -l`, branche `main` = `e68687e`).
Statut de la colonne Retour : à remplir au lot C (aucun verdict sans test).

## Commun
- `/` accueil public, `/connexion`, `/inscription`, `/mot-de-passe-oublie`.
- Fenêtres : tiroir de navigation étudiant (`src/features/tiroir`), fenêtre d'import de notes, fenêtre de confirmation de transmission, fenêtre de justification d'absence, fenêtre d'appel/signalement.

## Étudiant (`(app)`)
| Écran | Chemin | Parent logique |
|---|---|---|
| Accueil | `/tableau-de-bord` | aucun (accueil) |
| Notes | `/notes` | accueil |
| Absences + fenêtre Justifier | `/absences` | accueil |
| Emploi du temps | `/emploi-du-temps` | accueil |
| Détail séance | `/emploi-du-temps/[slotId]` | emploi du temps |
| Annonces | `/annonces` | accueil |
| Détail annonce | `/annonces/[id]` | annonces |
| Documents | `/documents` | accueil |
| Supports de cours | `/support-de-cours` | accueil |
| Détail support | `/support-de-cours/[courseId]` | supports de cours |
| Cours | `/cours` | accueil |
| Sanctions | `/sanctions` | accueil |
| Détail sanction | `/sanctions/[id]` | sanctions |
| Notifications | `/notifications` | accueil |
| Profil | `/profil` | accueil |
| Choix de filière | `/choix-filiere` | accueil |
| Historique | `/historique` | accueil |

Parcours : connexion → accueil → tuile ou notification → écran → détail → retour ; absences → justifier (fenêtre) ; documents → demande (formulaire) ; messagerie étudiant absente de cet espace.

## Enseignant (`/enseignant`)
| Écran | Chemin | Parent logique |
|---|---|---|
| Accueil | `/enseignant` | aucun (accueil) |
| Emploi du temps | `/enseignant/emploi-du-temps` | accueil |
| Détail séance | `/enseignant/emploi-du-temps/[slotId]` | emploi du temps |
| Appel séance | `.../[slotId]/appel` | détail séance |
| Signalement séance | `.../[slotId]/signalement` | détail séance |
| Enseignements | `/enseignant/enseignements` | accueil |
| Détail enseignement | `/enseignant/enseignements/[assignmentId]` | enseignements |
| Notes et évaluations | `/enseignant/notes` | accueil |
| Feuille de notes (saisie, import, transmission) | `/enseignant/notes/[evaluationId]` | notes |
| Surveillances | `/enseignant/surveillances` | accueil |
| Détail surveillance | `/enseignant/surveillances/[id]` | surveillances |
| Appel surveillance | `.../[id]/appel` | détail surveillance |
| Incident surveillance | `.../[id]/incident` | détail surveillance |
| Encadrés | `/enseignant/encadres` | accueil |
| Détail encadré | `/enseignant/encadres/[id]` | encadrés |
| Documents encadré | `/enseignant/encadres/[id]/documents` | détail encadré |
| Jalons encadré | `/enseignant/encadres/[id]/jalons` | détail encadré |
| Nouvelle réunion | `/enseignant/encadres/[id]/reunions/nouvelle` | détail encadré |
| Annonces | `/enseignant/annonces` | accueil |
| Détail annonce | `/enseignant/annonces/[id]` | annonces |
| Supports de cours | `/enseignant/support-de-cours` | accueil |
| Détail support | `/enseignant/support-de-cours/[courseId]` | supports de cours |
| Messagerie | `/enseignant/messages` | accueil |
| Dossier messagerie | `/enseignant/messages/[dossier]` | messagerie |
| Conversation | `/enseignant/messages/[dossier]/[correspondantId]` | dossier |
| Fil | `/enseignant/messages/fil/[filId]` | messagerie |
| Répondre | `/enseignant/messages/fil/[filId]/repondre` | fil |
| Nouveau message | `/enseignant/messages/nouveau` | messagerie |
| Notifications | `/enseignant/notifications` | accueil |
| Profil | `/enseignant/profil` | accueil |
| Connexion enseignant | `/enseignant/connexion` | connexion |

Fenêtres : menu mobile enseignant, import de notes, confirmation de transmission, remplacement de notes, signalement, incident.

## Doctorant (`/doctorant`)
| Écran | Chemin | Parent logique |
|---|---|---|
| Accueil | `/doctorant` | aucun (accueil) |
| Affectations | `/doctorant/affectations` | accueil |
| Notes et évaluations | `/doctorant/notes` | accueil |
| Feuille de notes TP | `/doctorant/notes/[evaluationId]` | notes |
| Surveillances | `/doctorant/surveillances` | accueil |
| Détail surveillance | `/doctorant/surveillances/[id]` | surveillances |
| Appel surveillance | `.../[id]/appel` | détail surveillance |
| Incident surveillance | `.../[id]/incident` | détail surveillance |
| Emploi du temps | `/doctorant/emploi-du-temps` | accueil |
| Détail séance | `/doctorant/emploi-du-temps/[id]` | emploi du temps |
| Appel séance | `.../[id]/appel` | détail séance |
| Signalement séance | `.../[id]/signalement` | détail séance |
| Ma thèse | `/doctorant/ma-these` | accueil |
| Documents thèse | `/doctorant/ma-these/documents` | ma thèse |
| Jalons thèse | `/doctorant/ma-these/jalons` | ma thèse |
| Réunions thèse | `/doctorant/ma-these/reunions` | ma thèse |
| Supports de cours | `/doctorant/support-de-cours` | accueil |
| Détail support | `/doctorant/support-de-cours/[courseId]` | supports de cours |
| Annonces | `/doctorant/annonces` | accueil |
| Détail annonce | `/doctorant/annonces/[id]` | annonces |
| Messagerie | `/doctorant/messages` | accueil |
| Dossier messagerie | `/doctorant/messages/[dossier]` | messagerie |
| Conversation | `/doctorant/messages/[dossier]/[correspondantId]` | dossier |
| Fil | `/doctorant/messages/fil/[filId]` | messagerie |
| Répondre | `/doctorant/messages/fil/[filId]/repondre` | fil |
| Nouveau message | `/doctorant/messages/nouveau` | messagerie |
| Notifications | `/doctorant/notifications` | accueil |
| Profil | `/doctorant/profil` | accueil |

## Causes déjà identifiées (B) à confirmer au lot B
1. Compteur « Notes à saisir » = toutes les évaluations du responsable ; la liste ne lit que le type `EVAL`. Corrigé au lot précédent (`type: "EVAL"` dans `teacher-dashboard.ts`, feuille `EVAL` dans le seed UAM).
2. Doctorant `ETU2200031` : le seed UAM ne crée d'affectations et surveillances que pour `ETU2200034` et `ETU2200035`. Les captures utilisent maintenant `ETU2200035`. Données de démo pour `ETU2200031` à ajouter.
3. Enseignements (3) contre supports (6) : sources différentes dans le seed (affectations d'enseignement contre matières du responsable). À vérifier.
4. Date 17/12 : `dateReference` du calendrier de démo dans `configuration-demo.mjs`. À vérifier pour « Prochain cours ».
5. Capture doctorant-emploi-du-temps : la page redirigeait vers l'accueil faute de capacité `seances.voir` (aucune affectation). Pas une mauvaise capture ; le compte change au lot suivant.
6. Cumuls « 1 / 0 » et « 2 / 1 » : premier nombre = absences comptées, second = tolérance de la modalité. Une tolérance 0 (TP, CC) affiche donc « 1 / 0 » ; le compteur « 2 / 1 » est celui de la synthèse du seuil. Règle non modifiée.

## Prochaine étape
Lot C : composant retour partagé, puis remplacement écran par écran, tests et captures.
