# Recette des trois espaces et mesures de charge (étape 10)

Mise à jour : 27/12/2026. Statut : **Partiel**. Le protocole est écrit. Les mesures réelles restent à faire.

## 1. Recette fonctionnelle des trois espaces

| Espace | Compte de démo | Parcours à vérifier |
|---|---|---|
| Étudiant | `ETU2400001` | connexion, tableau de bord, notes, absences, emploi du temps, annonces, documents, support de cours, profil |
| Enseignant | `ENS240001` | connexion, accueil, enseignements, notes, surveillances, emploi du temps, annonces, encadrement, profil |
| Doctorant | compte doctorant du seed | connexion, accueil, affectations, séances, surveillances, notes, supports de cours, profil |

Pour chaque écran principal et chaque écran de détail, vérifier :

- retour arrière et fil d'Ariane ;
- pied de page et absence de chevauchement sur mobile (375 px) ;
- fenêtres d'appel et de notes (ouverture, fermeture, erreur) ;
- états vide, chargement et erreur ;
- date de dernière mise à jour ;
- libellé « Supports de cours » ;
- tiret des absences ;
- « Prochain cours » (heure du Niger, sans cours passé ni annulé).

## 2. Mesures de charge

Hypothèses : voir `docs/CHARGE-HYPOTHESES.md` (normal 50 utilisateurs, pic 200, rupture 500+ ou central indisponible).

Protocole proposé :

1. Démarrer l'application sur une base PostgreSQL chargée par `prisma/seed.mjs`.
2. Envoyer des requêtes de lecture (tableau de bord, notes, absences, emploi du temps) et d'écriture (présences, notes, synchro entrante) avec un outil de charge (k6 ou autocannon), pendant 10 minutes par palier.
3. Relever latence p50/p95/p99, taux d'erreur, taille et âge de `SyncFileSortante`, temps de reprise après coupure du central.
4. Pour la rupture : couper le central, vérifier que les saisies restent en file, puis rétablir et vérifier l'acquittement sans perte.

## 3. Limites des mesures faites en CI

- Le runner GitHub Actions est partagé : les temps ne sont pas représentatifs d'un serveur dédié.
- La CI ne lance pas d'outil de charge ni de base chargée comme en production.
- La CI valide seulement : build, migration, tests unitaires et PostgreSQL, captures Playwright (deux tailles d'écran).
- Les mesures faites en CI ne servent qu'à détecter une régression fonctionnelle, pas à valider les cibles de latence.

## 4. Reste à faire

- Exécuter la recette sur les trois espaces et noter les écarts.
- Exécuter les paliers normal, pic et rupture, puis remplir les métriques.
- Ajouter les captures des écrans de détail et du doctorant.
