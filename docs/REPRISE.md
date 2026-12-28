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
- Tableau de bord : cartes et héros inchangés (pas d'en-tC�te de page).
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
- Ne pas modifier le contenu sous l'en-tC�te.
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
- Codes de matière sans tirets à l'affichage (`.replace(/-/g, "")`) : liste des évaluations, en-tC�te de la feuille de notes, modales d'import/transmission, emplois du temps (grille, hors grille, liste mobile, détails), surveillances, cours, enseignements, tableaux de bord.
- Compositeur de message : ajout du pied de page générique (`MailFooter`, espace selon le chemin) en bas de `mail-composer.tsx`.
- Vérifications : `npx tsc --noEmit` OK.

## Point de situation (28/12/2026) — sauvegarde et CI

- Branche distante : `fix/sync-conflict-preserves-db`, pointe sur `bb6d262fc1659d3aee3d5d43183e6c02ea769524` (push du 28/12/2026, « wip: save local changes … - encadres-view delta »). Parent : `bf1cf7a45f941fd962843f7eaca337faeae5aa0e`.
- Seul fichier dont le contenu local diffère du distant avant le push : `src/features/encadrement/components/encadres-view.tsx` (recherche dans l'en-tête, sélecteur « Tous », colonne « Niveau » empilée bleu `#1c3552`). Tous les autres fichiers vérifiés par hash (`en-tete-pilote.tsx`, `globals.css`, `sync-service.ts`, `surveillances-ui.tsx`, `EnTete.tsx`, `bouton-retour.tsx`, docs, tests) sont identiques au distant.
- CI sur `bb6d262` : **verte**. `Harmonisation CI` (checks + captures) et `Captures des trois espaces` : conclusion `success` (runs 52404598397 et 52404589350). 3 check runs terminés avec succès (captures, checks, captures-espaces).
- Captures : artifact `captures-espaces` régénéré sur le nouveau commit (mobile 375 + ordinateur 1456, trois espaces).
- Écart avec `harmonisation` (PR #2) : PR ouverte, base `harmonisation` @ `57090bb942c09adf9a5982221f82250318b94c81`, head `fix/sync-conflict-preserves-db` @ `bb6d262`. `mergeable: true`, `mergeable_state: clean` (aucun conflit). +7894 / -4291, 168 fichiers, 183 commits. Aucune fusion effectuée, rien sur `main`.
- Remarque : le fichier poussé diffère de la copie locale de 2 espaces d'indentation sur une ligne (`className={styles.btnSecondary}` dans `EncadrementJalonsView`), sans effet fonctionnel. Le code est identique par ailleurs (similarité 99,8 %).
- Aucun nouveau travail commencé ; arrêt après ce point de situation.

## Point de situation (28/12/2026) — affichage et étapes 7/8

- Étapes 7 et 8 vérifiées livrées : `src/lib/relais.ts` supprimé, consultation via base locale, copies locales, accès aux PDF contrôlé (`tests/routes-consultation-copies.test.ts`, `tests/consultation-sans-central.test.ts`). Suivi mis à jour (7.3, 7.4, 8.1, 8.2 → Fait).
- Affichage à 320/375/414 px corrigé :
  - Surveillances (enseignant et doctorant) : code entier (plus d'ellipse), « Examen » sur une ligne (`white-space: nowrap`), horaire sans débordement.
  - Notes étudiant, colonne « Décision » : aucune coupure de mot (`hyphens: none`, `word-break: keep-all`).
  - Tableau de bord étudiant : bloc « Aujourd'hui » visible au-dessus du pied de page avec défilement (espaces flex réduits).
- Tests ajoutés : `tests/e2e/affichage-cibles.spec.ts` (3 points × 3 largeurs).
- Vérifications : `npx tsc --noEmit` OK, `npm run build` OK, `npx vitest run` (427 tests) verts.
- Aucune fusion, rien sur main.
