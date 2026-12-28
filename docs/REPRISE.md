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
- Contrôle CI : `REAL_CONTENT`, `PLACEHOLDER`, `FULL_SURVEILLANCES` ajoutés à l'anti-placeholder.
- Vérification locale du lot doctorant : `tsc --noEmit` et tests `retour-doctorant*` (15 tests) passés.

## Règles
- Un seul retour par écran, vers le parent logique.
- Ne pas modifier le contenu sous l'en-tête.
- Aucun contenu provisoire.

## Corrections messagerie et notes (2026-12-28)
- `mail-folders-screen.tsx` : retour calculé avec `basePath.replace(/\/messages\/?$/, "")` (plus de slash final).
- `mail-composer.tsx` : mention « Brouillon enregistré à … » retirée de l'en-tête ; seule la ligne du corps reste.
- `doctorant-note-sheet.tsx` et `teacher-note-sheet.tsx` : boîtes sombres `bg-[#1e293b]` retirées ; modal « ✓ Brouillon enregistré » retiré ; alertes d'erreur conservées.
- `globals.css` : rangée de recherche mobile rendue statique sous l'en-tête (plus de position absolue).
- `sync-service.ts` : `enqueuerSortant` réécrit avec `upsert` pour éviter l'annulation de transaction sur P2002.
- Vérifications : `npx tsc --noEmit` OK, `tests/sync-db.test.ts` (38) et `tests/retour-doctorant*.test.ts` (15) verts.

## Corrections notes et emplois du temps (2026-12-28, lot 2)
- Libellé sous « Notes et évaluations » : « Consultation des évaluations et aperçu des feuilles de notes. » → « Liste des évaluations. » (enseignant et doctorant).
- Codes de matière sans tirets à l'affichage (`.replace(/-/g, "")`) : liste des évaluations, en-tête de la feuille de notes, modales d'import/transmission, emplois du temps (grille, hors grille, liste mobile, détails), surveillances, cours, enseignements, tableaux de bord.
- Compositeur de message : ajout du pied de page générique (`MailFooter`, espace selon le chemin) en bas de `mail-composer.tsx`.
- Vérifications : `npx tsc --noEmit` OK.
