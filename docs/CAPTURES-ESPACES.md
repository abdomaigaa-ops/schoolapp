# Captures des trois espaces

Artifact : `captures-espaces` du workflow « Captures des trois espaces ».
Dossier : `captures/espaces/<projet>/` avec `chromium-375` (mobile) et `chromium-1456` (ordinateur).

## Avant (commit 3f9599f4)

56 captures, aucune erreur de chargement. Constats par espace :

### Étudiant
- Notes : sur mobile, la colonne Décision est écrasée et le texte de la colonne Défaillant se chevauche. La décision « … » est le comportement prévu tant que le jury n'est pas activé.
- Absences : sur mobile, la colonne Action est coupée à droite.
- Accueil : le pied de page affiche « U-Connect Université Abdou Moumouni © 2026 » alors que les autres écrans affichent « U-Connect · Espace étudiant ».
- Libellé « Support de cours » au singulier.

### Enseignant
- Libellé « Support de cours » au singulier.
- Annonces : sous-titre « Actualités de Espace enseignant » (faute d'accord).
- Profil : l'adresse professionnelle est coupée au milieu d'un mot sur mobile.
- Accueil : « 2 Notes à saisir » alors que la page Notes indique « Aucune feuille de notes ne vous est affectée ». Le compteur comptait aussi les évaluations TP des doctorants.
- Notes vides : le tableau affichait une ligne d'en-tête sans lignes, puis un message.

### Doctorant
- Le compte `ETU2200031` n'a aucune affectation dans le seed : notes, surveillances, affectations et supports sont vides, et l'emploi du temps redirige vers l'accueil. Les captures ne montraient donc pas ces écrans.
- Libellé « Support de cours » au singulier.

## Corrections de l'étape 9

- « Supports de cours » au pluriel dans les écrans et le test `tests/capacites-doctorant.test.ts`.
- Étudiant : pied de page harmonisé ; sous-titre des annonces corrigé pour les trois espaces.
- Enseignant : compteur « Notes à saisir » limité aux feuilles `EVAL` ; état vide des notes sans en-tête de tableau ; profil : libellé sur deux lignes si besoin, valeur sur la largeur restante ; une feuille `EVAL` de démonstration ajoutée au seed UAM.
- Doctorant : captures avec `ETU2200035`, qui a une affectation TP, des séances et une surveillance dans le seed UAM.

## Après (commit 797dc2c9, recaptures à venir)

Comparaison à compléter avec l'artifact suivant.
