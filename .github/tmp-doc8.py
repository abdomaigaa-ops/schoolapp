from pathlib import Path

p = Path("docs/APPELS-CENTRAL-RESTANTS.md")
s = p.read_text()
debut = s.index("## 3.")
fin = s.index("## 4.")
nouveau = '''## 3. Écrans de travail : base locale + file sortante (étape 8)

Les écrans doctorant et enseignant lisent et écrivent en base locale via `getLocalCentralClient()`, sans réseau :

- `src/features/doctorant/server/moi.ts` : options d'accueil, affectations, surveillances, évaluations TP, notes, présences, incidents.
- `src/features/surveillances/server/surveillances.ts` : surveillances enseignant, présences, incidents.
- `POST /api/v1/evaluations/[id]/soumission` : soumission d'évaluation.

Chaque saisie écrit dans la file sortante `SyncFileSortante` dans la même transaction :

- `note` (op `mettre_a_jour`) : enregistrement des notes et soumission.
- `presence` (op `mettre_a_jour`) : présences d'une surveillance.
- `incident` (op `creer`) : signalement d'incident.

La synchro entrante (`POST /api/v1/central/sync`) accepte et applique `affectationCentrale`, `surveillance`, `presence`, `incident`, et `note` avec `type: "TP"` et `etudiants`. Annulations : affectation passée en `revoquee`, suppression pour surveillance, présence, incident et note TP.

Seules restent hors de ce périmètre les routes de transport de la file sortante (`GET` et `POST /api/v1/central/sortant`). Le test `tests/consultation-sans-central.test.ts` interdit `getCentralClient(` hors de `central-client.ts` dans `src/app`, `src/features` et `src/lib`, et interdit le relais hors de `relais.ts`.

'''
p.write_text(s[:debut] + nouveau + s[fin:])

p = Path("docs/SUIVI-HARMONISATION.md")
s = p.read_text()
if "## H. Reprise" not in s:
    s += '''
## H. Reprise 27/12/2026 — étape 8 et suite

- Étape 8 : **Fait**. Écrans doctorant et enseignant en base locale (`getLocalCentralClient()`). Saisies dans la file sortante `SyncFileSortante` dans la même transaction : notes, soumission, présences, incidents. Synchro entrante : `affectationCentrale`, `surveillance`, `presence`, `incident`, `note` TP (`type`, `etudiants`), avec annulations.
- Tests PostgreSQL `tests/sync-espaces-travail-db.test.ts` (6) : création, doublon, modification, désordre, conflit, annulation et lecture par le service de l'écran pour chaque entité, plus chaque saisie dans la file sortante.
- `vitest.config.ts` : les fichiers de test tournent en série (`fileParallelism: false`). Cause des échecs des runs 211 à 214 : `tests/sync-db.test.ts` vidait la table de synchro pendant les nouveaux tests.
- Pièces jointes de messagerie : aucune suppression ni retrait prévu ; documenté dans `docs/PIECES-JOINTES-MESSAGERIE.md`. Aucune règle métier ajoutée.
- `docs/APPELS-CENTRAL-RESTANTS.md` mis à jour (section 3).
- CI verte sur `5b8f0c56` : `checks` success, `captures` success. Workflows temporaires supprimés.
- Reste à faire : étape 9 (vérification de chaque point d'interface, corrections, captures doctorant mobile et ordinateur), étape 10 (recette des trois espaces, mesures de charge réelles, hypothèses et limites).
'''
    p.write_text(s)
print("docs ok")
