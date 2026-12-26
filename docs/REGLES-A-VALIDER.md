# Règles métier à faire valider par la scolarité

Liste des règles appliquées ou proposées dans l'application, à confirmer ou
modifier par la scolarité avant la bascule sur le système central.

## Règles de comptes et d'identité

| ID | Règle appliquée / proposée | À valider |
|---|---|---|
| R1 | **L'email étudiant est unique** (contrainte `Student_email_key`, étape 2.3). Deux étudiants ne peuvent pas partager la même adresse email. | Confirmer, ou autoriser des exceptions (voir cas ci-dessous). |
| R2 | Un étudiant doit avoir une adresse email non vide (colonne obligatoire). | Confirmer. Si des étudiants n'ont pas d'email, décider d'une adresse de repli unique (ex. `matricule@etablissement`) ou d'un champ vide autorisé avec règle de contact. |
| R3 | Comptes de démonstration : les mots de passe ne sont jamais écrits dans le dépôt (variables `DEMO_PASSWORD`, `DEMO_TEACHER_PASSWORD`). | Confirmer la rotation des valeurs historiques (voir `docs/SECRETS-ROTATION.md`). |
| R4 | Numéro d'étudiant unique, numéro d'enseignant unique, email enseignant unique. | Confirmer. |

### Cas particuliers de l'unicité de l'email étudiant

- **Étudiant sans email** : impossible actuellement, la colonne est obligatoire.
  Si la scolarité gère des dossiers sans email, il faut choisir entre une
  adresse générée unique ou rendre la colonne facultative (ce qui affaiblit
  l'unicité : plusieurs étudiants sans adresse seraient alors possibles).
- **Adresse partagée** (même famille, même structure, adresse de secrétariat) :
  refusée par la contrainte unique. Si ce cas existe, la scolarité doit décider
  de l'adresse personnelle de chaque étudiant, ou d'une colonne « email de
  contact » séparée non unique.
- **Adresse provisoire ou en double dans le central** : l'import central échoue
  si deux étudiants ont la même adresse. Il faut une règle de normalisation
  (minuscules, suppression des espaces) et un rapport d'anomalies.

## Autres règles à confirmer

- R5 : seuil de validation, pondérations CC/TP/examen, compensation et
  rattrapage viennent de la configuration centrale.
- R6 : une absence justifiée dans les délais ne compte plus dans le compteur
  de l'ECUE et de la modalité.
- R7 : une défaillance est toujours explicite (`NORMAL` / `DEFAILLANT`), jamais
  déduite d'une note absente.
- R8 : les délais de recours et de justification affichés sont ceux fournis par
  la scolarité.
