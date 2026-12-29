# Passation — U-Connect (application web) vers logiciel central (C#)

Branche de référence : `fix/sync-conflict-preserves-db`
Commit de référence : `7870046c7611cce2416379b23922ac2778ada14d`
Dépôt : `abdomaigaa-ops/schoolapp`
Date : 29/12/2026

## 1. Ce qui est fait et vérifié

- Téléchargements et enregistrement Drive sur les pièces jointes des messages : boutons
  17×17, zone 28×28, couleur `#1D4ED8`, progression réelle, toast avec action.
- Lots A à F du central : semaines, visibilité conditionnelle des menus, mots de passe
  provisoires, demandes « mot de passe oublié », sync entrante/sortante.
- CI verte sur la branche : typecheck, build, tests unitaires, migrations PostgreSQL.

## 2. Architecture

- Application web Next.js 16 (TypeScript, React 19, Prisma, PostgreSQL en démo).
- Le logiciel central est la seule source de vérité. Le web lit, affiche, transmet.
- Mode central activé par configuration côté serveur (variable d'environnement),
  jamais par le navigateur. Sans configuration centrale, l'application utilise
  la base de démonstration (tests uniquement).
- Tout passe par le serveur web. Le navigateur ne reçoit jamais la clé de service.
- Cookies de session `HttpOnly`.

## 3. Ce que le central doit envoyer

Voir `docs/INTEGRATION-CENTRALE.md` §5 et §9. Résumé :

- Configuration : `GET /configuration` (marque, structure, règles, calendrier).
- Étudiant : profil, notes, statistiques, emploi du temps, absences, convocations,
  sanctions, cours, années.
- Enseignant : profil, affectations, étudiants, évaluations, emploi du temps,
  surveillances, supports, encadrement, messagerie, annonces, notifications.
- Doctorant : affectations, surveillances, évaluations TP, séances, thèse.
- PDF et fichiers officiels : relais authentifié (§5.5).
- Synchronisation entrante : `POST /api/v1/central/sync` (entités listées §9).
- Documents officiels : `POST /api/v1/central/documents` (multipart), annulation
  `DELETE /api/v1/central/documents/{id}`.
- Demandes de mot de passe : `GET /api/v1/central/reinitialisations`,
  `POST /api/v1/central/reinitialisations/{id}/decision`.

## 4. Ce que le central doit récupérer

- File sortante : `GET /api/v1/central/sortant` (événements `envoye` non acquittés).
- Demandes de réinitialisation : `GET /api/v1/central/reinitialisations`.
- État de sync : journal `SyncEvenementEntrant`, déduplication par `idEvenement`.

## 5. Points d'accès (exemples)

Authentification des routes centrales : `Authorization: Bearer <clé>` ou
`X-Central-Key: <clé>`.

Exemple sync (semaine) :

```
POST /api/v1/central/sync
Content-Type: application/json
Authorization: Bearer <clé>

{
  "idEvenement": "evt-2026-12-29-001",
  "entite": "semaine",
  "idCentral": "sem-s3-01",
  "version": 1,
  "date": "2026-12-29",
  "operation": "creer",
  "donnees": {
    "semestre": "S3",
    "numero": 1,
    "dateDebut": "2026-10-05",
    "dateFin": "2026-10-11",
    "affichee": true
  }
}
```

Exemple décision mot de passe :

```
POST /api/v1/central/reinitialisations/{id}/decision
Content-Type: application/json
Authorization: Bearer <clé>

{ "decision": "accepter" }
```

Le détail complet des schémas et des chemins est dans `docs/openapi-central.yaml`.
Le contrat métier est dans `docs/INTEGRATION-CENTRALE.md`.

## 6. Authentification

- Le central est l'autorité des comptes et des rôles : `ETUDIANT`, `DOCTORANT`,
  `ENSEIGNANT`.
- Le web transmet identifiant et mot de passe au central, puis ouvre un cookie
  de session `HttpOnly`. Le jeton central reste côté serveur.
- Les droits fins (`permissionCodes`, `evaluationScopes`) viennent du central.
- Aucun mot de passe de démonstration ne doit être importé.

## 7. Ordre des envois recommandé

1. Configuration (`GET /configuration`).
2. Comptes et inscriptions.
3. Référentiels (cours, filières, modules).
4. Affectations pédagogiques.
5. Emplois du temps et séances.
6. Notes et résultats.
7. Absences, convocations, sanctions.
8. Annonces et notifications.
9. Encadrement et thèse.
10. Supports de cours et fichiers.
11. Semaines pédagogiques, périodes de surveillance, campagnes.
12. Comptes enseignants et demandes de mot de passe.

## 8. Reprise après coupure

- Événement reçu avant sa dépendance : persisté avec statut `en_attente`, puis
  rejoué automatiquement quand la dépendance arrive.
- Déduplication par `idEvenement`.
- Rejeu par entité/idCentral pour reconstruire l'état sans doublon.
- File sortante : statuts `en_attente`/`envoye`/`acquitte`/`echec`. Les envoyés
  non acquittés sont repassés en attente par `reinitialiserEnvoyeNonAcquittes`.
- Documents : version déjà présente avec la même empreinte = rejeu idempotent ;
  empreinte différente ou version hors séquence = 409.

## 9. Règles confirmées

- Le central est la seule source de vérité.
- Aucune donnée en dur dans les écrans.
- Le mode central est activé côté serveur ; le navigateur ne choisit jamais le mode.
- Tout passe par le serveur web.
- Les calculs sensibles appartiennent au central.
- Aucune confirmation sans preuve (réponse 2xx).
- Clé de service uniquement côté serveur.
- Les erreurs affichées reprennent le message fonctionnel du central.

## 10. Questions ouvertes

- Mode d'authentification final (mot de passe direct ou SSO) à confirmer avec
  l'équipe centrale.
- URL de base de l'API centrale et clé de service à fournir (pas dans le dépôt).
- Modèle de PDF officiels (central vs génération locale) à finaliser.
- Rotation des clés et procédure de reprise après coupure prolongée.
- Calendrier détaillé des semaines et période de surveillance pour la production.

## 11. Fichiers de référence

- `docs/INTEGRATION-CENTRALE.md` : contrat complet.
- `docs/openapi-central.yaml` : schémas et chemins.
- `docs/REGLES-A-VALIDER.md` : règles R1 à R8 confirmées.
- `docs/RECETTE-ETAPE10.md` : protocole de recette et de charge.
- `docs/SUIVI-LOT-CENTRAL.md` : suivi des lots.
