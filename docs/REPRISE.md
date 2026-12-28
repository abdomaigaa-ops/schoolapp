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

### Espace étudiant — TERMINÉ
- annonces (liste + détail), documents, emploi du temps (liste + détail du créneau)
- notes, historique, cours
- absences (école + LMD), notifications
- profil, sanctions (liste + détail), support de cours (liste + vue), choix de filière
- Reste : rien côté étudiant (accueil et connexion exclus).

### Espace enseignant
- À faire.

### Espace doctorant
- À faire.

## Tests
- `tests/retour-pilote.test.ts`, `tests/retour-annonces.test.ts`, `tests/retour-doctorant*.test.ts`, `tests/retour-notifications.test.ts` adaptés à `EnTetePilote` / `backHref`.
- Contrôle CI : `REAL_CONTENT`, `PLACEHOLDER`, `FULL_SURVEILLANCES` ajoutés à l'anti-placeholder.

## Règles
- Un seul retour par écran, vers le parent logique.
- Ne pas modifier le contenu sous l'en-tête.
- Aucun contenu provisoire.
