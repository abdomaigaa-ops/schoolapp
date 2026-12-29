# Reprise — Harmonisation des en-têtes U-Connect

## État
- Branche de travail : `fix/sync-conflict-preserves-db`. Jamais de push sur main ni miroir.
- CI verte (typecheck, build, tests) vérifiée sur le commit de report et les lots.
- Composant partagé `EnTetePilote` (`src/components/en-tete-pilote.tsx`) avec prop `backHref`.
- `retourHref` renommé en `backHref` partout.
- Flèche : icône 24 px, trait 2,25, visible à 12 px du bord gauche, titre à 30 px.
- En-tête : 60 px, box-sizing border-box, padding 8 px 16 px 4 px.
- Emploi du temps : un seul trait sous l'en-tête, sans espace en double.
- `surveillances-ui.tsx` : vérifié complet par rapport à sa dernière version complète de la branche (32b80c62) ; seul l'en-tête change.

## Généralisation de l'en-tête

### Espace étudiant — TERMINÉ ET VALIDÉ
- annonces (liste + détail), documents, emploi du temps (liste + détail du créneau)
- notes, historique, cours
- absences (école + LMD), notifications
- profil, sanctions (liste + détail), support de cours (liste + vue), choix de filière
- Reste : rien côté étudiant (accueil et connexion exclus).

### Retouches étudiant — FAITES
- Choix de filière : sous-titre court (`Classement · reste`) sans la date quand le pied de page ou le corps l'affiche ; la date limite reste dans le sous-titre quand le classement est validé.
- `EnTetePilote` : grille avec colonne réservée au bouton à droite ; le titre et le sous-titre restent dans leur colonne et s'ellipsent avec « … ». Hauteur 60 px inchangée. Aucun chevauchement à 320, 375 et 414 px.

### Espace enseignant — TERMINÉ
- Tableau de bord, annonces (liste + détail), emploi du temps (liste, détail du créneau, appel, signalement)
- enseignements (liste + détail du groupe), notes (liste + fiche de notes)
- surveillances (liste, consignes, appel, incident) : `SurveillancesListeView` accepte `backHref`/`backParent`
- encadrement : liste, détail, jalons, réunions (nouvelle), documents, notifications (filtre dans l'en-tête)
- messagerie : dossiers, correspondants, fils (recherche dans l'en-tête), brouillons, composeur (`onBack` enregistre le brouillon), fil de messages (barre d'actions sous l'en-tête), « Message introuvable »
- support de cours : liste et vue cours (`rootBackHref="/enseignant/support-de-cours"`, `rootBackParent="Supports de cours"`)
- profil
- Retouches du composant partagé : `EnTetePilote` et `BoutonRetour` acceptent `onBack` optionnel (retour personnalisé du composeur).
- Reste : rien côté enseignant (accueil et connexion exclus).

### Espace doctorant — TERMINÉ
- Tableau de bord : cartes et héros inchangés (pas d'en-tête de page).
- annonces (liste + détail), emploi du temps (liste, détail du créneau, appel, signalement)
- affectations, ma thèse (accueil, jalons, réunions, documents + vue dossiers), notes (liste + feuille de notes)
- surveillances (liste, consignes, appel, incident) : `backHref`/`backParent` passés à `SurveillancesListeView`
- support de cours : liste et vue cours (`rootBackHref="/doctorant/support-de-cours"`, `rootBackParent="Supports de cours"`)
- messagerie : dossiers, correspondants, fils (recherche dans l'en-tête), brouillons, composeur, fil de messages, « Message introuvable »
  - `MailFoldersScreen` déduit la racine du retour de `basePath` (`/doctorant/messages` → `/doctorant`, `/enseignant/messages` → `/enseignant`).
- notifications, profil
- Retouches du composant partagé : aucune de plus pour le doctorant.
- Reste : rien côté doctorant (accueil et connexion exclus).

## Tests
- `tests/retour-pilote.test.ts`, `tests/retour-annonces.test.ts`, `tests/retour-doctorant*.test.ts`, `tests/retour-notifications.test.ts` adaptés à `EnTetePilote` / `backHref`.

## LOT 1 — Données de démo cohérentes (en cours)
- Enseignant : ajout de 3 affectations formelles (edtMat/edtInf/edtPhy → teacher1) dans `prisma/seed-uam.mjs` pour corriger "3 enseignements vs 6 matières de support".
- Doctorant : ajout d'aff_203 et surv_30 pour ETU2200031 (Fatouma) dans `prisma/seed-uam.mjs`.
- `moi.ts` : ECOLE_DOCTORALE_UAM et EVAL_TP_DEMO_ID extraits en constantes documentées (poussé, commit 0c1aa516).
- `surveillances.ts` : EVAL_TP_DEMO_ID extrait en constante documentée (poussé, commit 32c3ab45).
- seed-uam.mjs : push bloqué par taille (52 Ko) — à réessayer. Fichier distant temporairement corrompu (double-encodage UTF-8, 17 Ko au lieu de 50 Ko). À restaurer.

## LOT 2 — Propreté (fait)
- Réintégration affichage-cibles.css : corrections déjà dans globals.css (commit 98aab4e). Import retiré de layout.tsx, fichier supprimé (commit 2c78ae60). Build et tests verts.
- Appels central restants dans src/lib/central/ : config.ts, configuration.ts, http.ts, relais.ts — volontaires pour le mode HTTP optionnel (CENTRAL_CLIENT=http). Consultation utilise la base locale (étape 8). Documenté dans docs/APPELS-CENTRAL-RESTANTS.md.

## LOT 3 — Recette et charge (non fait)
- Exécuter docs/RECETTE-ETAPE10.md pour les trois espaces.
- Mesures de charge (normal, pic, rupture) dans GitHub Actions avec PostgreSQL.

## Prochaines étapes
1. Restaurer seed-uam.mjs sur le distant (fichier corrompu).
2. Vérifier que les compteurs d'accueil correspondent aux listes.
3. Exécuter la recette et les mesures de charge.
4. Mettre à jour ce fichier et pousser.
