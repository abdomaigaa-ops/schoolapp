# Suivi étape 9 et captures

Voir `docs/CAPTURES-ESPACES.md` pour la comparaison avant / après.

## Fait
- CI de `9c58e337` : `checks` = success, `captures` = success (run 52191586069).
- Captures « avant » (`3f9599f4`) ouvertes : 56 PNG, trois espaces, mobile et ordinateur. Défauts listés dans `docs/CAPTURES-ESPACES.md`.
- Étape 9, lot 1 (`797dc2c9`, `88251760`) : pluriel « Supports de cours » dans les écrans et `tests/capacites-doctorant.test.ts` ; pied de page étudiant ; compteur « Notes à saisir » limité aux feuilles `EVAL` ; état vide des notes enseignant ; feuille `EVAL` de démonstration dans le seed UAM ; annonces au singulier/pluriel corrigées ; captures doctorant avec `ETU2200035` (60 PNG, 4 écrans de détail en plus). Captures du run 52196091628 : success.
- Étape 9, lot 2 (`35767a0d`, `f5f97069`) : profil enseignant (libellé sur deux lignes), sous-titre des annonces sans troncature. Captures du run 52196988226 : success.
- Étape 9, lot 3 (`f744ee01`) : adresse e-mail coupée proprement après `@` ; année vide retirée du sous-titre des annonces. Recaptures et CI à vérifier sur le commit de ce fichier.

## Reste
- Doctorant : l'emploi du temps s'ouvre sur le jour courant sans séance ; en-têtes de colonnes coupés sur mobile (« Exame n », « pratique s »).
- Étape 10 : aucune mesure de charge réelle. Protocole dans `docs/RECETTE-ETAPE10.md` ; il faut une base et un serveur cibles.
