# Règles métier à faire valider par la scolarité

Liste des règles appliquées ou proposées dans l'application, à confirmer ou
modifier par la scolarité avant la bascule sur le système central.

## État des confirmations (C6)

- **R1 à R8 : confirmées par le responsable** (accord du responsable, 29 décembre 2026).
- **Contreseing de la scolarité : à obtenir** avant la bascule (aucune case ne
  vaut contreseing tant qu'il n'est pas signé).
- Confirmations reçues explicitement avec ces règles :
  - l'e-mail et les numéros (étudiant, enseignant) sont **générés uniques par
    le central** ; le web ne les invente pas et refuse un doublon (R1, R2, R4) ;
  - les **barèmes et délais** proviennent de la configuration du central
    (R5, R8), jamais d'une valeur en dur côté web ;
  - une **absence non justifiée à l'examen vaut 0**, reçue explicitement du
    central (`statutDefaillance = EXAMEN_ABSENT`, note d'examen absente comptée
    0 dans le calcul central) (R7).
- **Écarts relevés entre les règles confirmées et le code** : aucun écart
  bloquant. Points de vigilance à signaler :
  1. R3 (mots de passe de démo jamais dans le dépôt) : respecté, mais les
     valeurs historiques doivent encore être tournées (`docs/SECRETS-ROTATION.md`).
  2. R5/R8 : en mode démo local, le web calcule encore les notes avec les
     pondérations de la configuration locale ; en mode central HTTP, le calcul
     et les délais viennent exclusivement du central. Aucun barème n'est figé
     dans le code pour le central.
  3. R1/R2/R4 : l'unicité e-mail et numéros est garantie par les contraintes
     de la base ; en revanche, la génération des identifiants reste du ressort
     du central (le web refuse un doublon avec un message clair).

## Règles de comptes et d'identité

| ID | Règle appliquée / proposée | Statut |
|---|---|---|
| R1 | **L'email étudiant est unique** (contrainte `Student_email_key`). Deux étudiants ne peuvent pas partager la même adresse email. E-mail généré unique par le central. | Confirmée (responsable) — contreseing scolarité à obtenir |
| R2 | Un étudiant doit avoir une adresse email non vide (colonne obligatoire). Adresse générée unique par le central ; repli unique `matricule@etablissement` si besoin. | Confirmée (responsable) — contreseing à obtenir |
| R3 | Comptes de démonstration : les mots de passe ne sont jamais écrits dans le dépôt (variables `DEMO_PASSWORD`, `DEMO_TEACHER_PASSWORD`). | Confirmée (responsable) — rotation historique à faire (`docs/SECRETS-ROTATION.md`), contreseing à obtenir |
| R4 | Numéro d'étudiant unique, numéro d'enseignant unique, email enseignant unique ; numéros générés uniques par le central. | Confirmée (responsable) — contreseing à obtenir |
| R5 | Seuil de validation, pondérations CC/TP/examen, compensation et rattrapage viennent de la configuration centrale (barèmes du central). | Confirmée (responsable) — contreseing à obtenir |
| R6 | Une absence justifiée dans les délais ne compte plus dans le compteur de l'ECUE et de la modalité. | Confirmée (responsable) — contreseing à obtenir |
| R7 | Une défaillance est toujours explicite (`NORMAL` / `DEFAILLANT`), jamais déduite d'une note absente. **Absence non justifiée à l'examen = 0**, reçue explicitement du central (`EXAMEN_ABSENT`). | Confirmée (responsable) — contreseing à obtenir |
| R8 | Les délais de recours et de justification affichés sont ceux fournis par la scolarité (config centrale). | Confirmée (responsable) — contreseing à obtenir |

### Cas particuliers de l'unicité de l'email étudiant

- **Étudiant sans email** : impossible actuellement, la colonne est obligatoire.
  Le central génère une adresse unique.
- **Adresse partagée** (même famille, même structure, adresse de secrétariat) :
  refusée par la contrainte unique. Le central doit générer l'adresse
  personnelle de chaque étudiant.
- **Adresse provisoire ou en double dans le central** : l'import central échoue
  si deux étudiants ont la même adresse ; normalisation (minuscules, suppression
  des espaces) et rapport d'anomalies côté central.

## Autres règles confirmées

- R5 : seuil de validation, pondérations CC/TP/examen, compensation et
  rattrapage viennent de la configuration centrale.
- R6 : une absence justifiée dans les délais ne compte plus dans le compteur
  de l'ECUE et de la modalité.
- R7 : une défaillance est toujours explicite (`NORMAL` / `DEFAILLANT`), jamais
  déduite d'une note absente ; absence non justifiée à l'examen = 0.
- R8 : les délais de recours et de justification affichés sont ceux fournis par
  la scolarité.
