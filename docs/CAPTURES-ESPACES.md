# Captures des trois espaces — avant / après

Artifact : `captures-espaces` du workflow « Captures des trois espaces ».
Dossier : `captures/espaces/<projet>/`, projets `chromium-375` (mobile) et `chromium-1456` (ordinateur).

| Lot | Commit | Captures | Artifact |
|---|---|---|---|
| Avant | `3f9599f4` | 56 PNG | run 52191027324 |
| Après corrections | `88251760` | 60 PNG (+ détail séance et surveillance du doctorant) | run 52196091628 |
| Après retouches mobile | `35767a0d` | recaptures lancées par le commit de doc suivant | à vérifier |

## Défauts constatés sur l'artifact « avant »

### Étudiant
- Notes : sur mobile, la colonne Décision était écrasée et le motif de défaillance se chevauchait. La décision « … » est le comportement prévu tant que le jury n'est pas activé ; le texte se coupe maintenant sur plusieurs lignes.
- Absences : sur mobile, la colonne Action était coupée. Elle est entière dans l'artifact « après ».
- Accueil : pied de page « U-Connect Université Abdou Moumouni © 2026 » au lieu de « U-Connect · Espace étudiant ». Corrigé.
- Libellé « Support de cours » au singulier. Corrigé en « Supports de cours ».

### Enseignant
- Libellé « Support de cours » au singulier. Corrigé.
- Annonces : sous-titre « Actualités de Espace enseignant ». Corrigé en « Actualités de l’espace enseignant » ; le sous-titre ne se tronque plus sur mobile (années masquées auparavant).
- Profil : adresse professionnelle coupée au milieu d'un mot sur mobile. Le libellé est limité à 46 % de la largeur et passe sur deux lignes.
- Accueil : « 2 Notes à saisir » alors que la page Notes disait « Aucune feuille de notes ». Le compteur inclut maintenant seulement les feuilles `EVAL`, et le seed UAM contient une feuille `EVAL` de démonstration. Après : accueil « 1 Notes à saisir » et une ligne dans Notes.
- Notes vides : l'en-tête de tableau restait affiché sans lignes. L'état vide remplace maintenant le tableau.

### Doctorant
- Le compte `ETU2200031` n'a aucune affectation dans le seed : écrans vides et emploi du temps redirigé vers l'accueil. Les captures utilisent `ETU2200035`, qui a une affectation TP, des séances et une surveillance. Après : notes, surveillances, affectations, emploi du temps et deux écrans de détail sont visibles.

## Points restants
- Doctorant, emploi du temps mobile : la page s'ouvre sur le jour courant (jeudi dans le calendrier de démo), sans séance ; les séances sont lundi et mercredi. Le défaut est de choix du jour par défaut, pas de données.
- Doctorant : quelques en-têtes de colonnes se coupent au milieu d'un mot sur mobile (« Exame n », « pratique s »).
- Décision « … » : comportement voulu, pas un défaut.

## Étape 10 — limites

Le protocole est dans `docs/RECETTE-ETAPE10.md`. Aucune mesure de charge réelle n'a été exécutée : l'environnement de travail n'a pas de PostgreSQL local ni de serveur cible, et la CI ne lance que build, tests et captures. Les chiffres de durée de CI ne sont pas des mesures de charge. Pour faire la recette et les mesures (nomal, pic, rupture), il faut un environnement avec base et serveur, puis appliquer le protocole.


## Note (01/01/2027) — remplacement de l'ancienne checklist `tests/ui-overflow.test.ts`

L'ancien fichier `tests/ui-overflow.test.ts` déclarait 200 contrôles en
`it.todo` (jamais exécutés). Il est retiré : la couverture réelle est la
matrice Playwright `tests/e2e/matrice-responsive.spec.ts` (branche
`test/matrice-responsive`) et son tableau `docs/COUVERTURE-RESPONSIVE.md`.
