# Annulations reçues du central : conserver, marquer, masquer

Mise à jour : 27/12/2026.

## Règle

Une annulation reçue par `POST /api/v1/central/sync` ne supprime plus de ligne métier. La ligne est conservée et marquée `annule = true`. L'historique reste dans `SyncEvenementEntrant`.

## Champs ajoutés (migration `20261227223000_annulations_sans_suppression`)

`annule Boolean @default(false)` sur : `Grade`, `Absence`, `Announcement`, `SurveillanceCentrale`, `EvaluationCentrale`, `NoteEvaluation`, `PresenceSurveillance`, `IncidentSurveillance`.

## Effet par entité

- `note` (TP) : l'évaluation et ses notes sont marquées annulées. `statut` est conservé. Les notes restent lisibles en base, masquées à l'écran (`getEvaluation` renvoie `null`, `getEvaluationsTp` exclut l'évaluation, `evaluationView` ignore les notes annulées). La publication des notes ignore une évaluation ou une note annulée.
- `resultat` : `Grade.annule = true`. Les lectures de notes et de documents excluent ces lignes.
- `absence` : `Absence.annule = true`. Les lectures et le dépôt de justificatif excluent ces lignes.
- `annonce` : `Announcement.annule = true`. Les listes, la lecture et les notifications excluent ces annonces.
- `surveillance`, `presence`, `incident` : `annule = true`. Les lectures doctorant/enseignant excluent ces lignes.
- `affectationCentrale` : `statut = revoquee` (inchangé).
- `etudiant` / `compte` : `enrollmentStatus = DESACTIVE` (inchangé).
- `emploiDuTemps`, `convocation`, `sanction`, `inscription` : statut ou indicateur d'annulation existant (inchangé, aucune suppression).
- `cours` : aucune suppression (inchangé).

Une mise à jour reçue ensuite remet `annule = false` sur la ligne (réactivation).

## Tests

- `tests/sync-espaces-travail-db.test.ts` : après annulation, la ligne existe avec `annule = true`, les notes gardent leur valeur, le service de l'écran ne renvoie plus l'élément.
- `tests/sync-db.test.ts` : absence, annonce et résultat annulés sont conservés avec `annule = true`.
