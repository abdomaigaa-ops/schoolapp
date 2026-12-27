from pathlib import Path

p = Path("docs/SUIVI-HARMONISATION.md")
s = p.read_text()
block = """
## G. Reprise 27/12/2026 — PR #2 (branche `fix/sync-conflict-preserves-db`)

- R1 à R8 : en attente de validation par la scolarité. Aucune fusion.
- Push sur `main` suspendu ; miroir gelé (voir `docs/WORKFLOW-GIT.md`).
- Un seul système de fichiers officiels : `CopieLocale` (versions, SHA-256, annulation sans suppression, contrôle d'accès). La migration `20261227210000_unifier_copies_locales` reprend `DocumentOfficiel` et `DocumentOfficielVersion`, puis supprime ces tables. `DocumentOfficiel` est retiré du schéma ; `document-officiel.ts` s'appuie sur `CopieLocale`.
- Consultation : les 4 routes PDF et les 4 téléchargements servent la copie locale, sans appel au central. Copie absente : 503. Copie ou document annulé : 410. Autre utilisateur : 403/404. Accès doctorant aux fichiers de cours lu en base locale (`AffectationCentrale`).
- Liste des appels au central restants : `docs/APPELS-CENTRAL-RESTANTS.md`.
- Tests : `tests/routes-consultation-copies.test.ts` (8 routes, central injoignable), `tests/consultation-sans-central.test.ts` (échec si une page ou route de consultation appelle le central), `tests/copies-locales.test.ts`, `tests/documents-officiels.test.ts` adapté au modèle unique.
- Reste à faire : interface des trois espaces, captures doctorant, recette, mesures de charge réelles.
"""
if "## G. Reprise 27/12/2026" not in s:
    p.write_text(s + block)
