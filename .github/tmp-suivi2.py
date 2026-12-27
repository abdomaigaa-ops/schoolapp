from pathlib import Path
p = Path("docs/SUIVI-HARMONISATION.md")
s = p.read_text()
old = "- Reprise : commencer par les captures (trois espaces, doctorant compris, mobile et ordinateur, écrans principaux et de détail, en artifacts), puis étape 9, puis étape 10."
new = """- Captures : **Fait**. `tests/e2e/captures-espaces.spec.ts` et `.github/workflows/captures-espaces.yml` couvrent les trois espaces (étudiant, enseignant, doctorant) en mobile 375 et ordinateur 1456, écrans principaux et de détail. Workflow vert sur `3f9599f4`, artifact `captures-espaces` (3,7 Mo, environ 40 captures).
- Étape 9 : à faire, un espace à la fois. Point vérifié : le libellé « Support de cours » est au singulier dans les écrans et attendu au singulier par `tests/capacites-doctorant.test.ts` ; ne pas le changer sans décision.
- Reprise : étape 9 espace étudiant, puis enseignant, puis doctorant ; puis étape 10 (recette et mesures réelles)."""
assert old in s
p.write_text(s.replace(old, new))
print("suivi2 ok")
