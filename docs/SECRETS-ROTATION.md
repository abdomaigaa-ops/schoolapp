# Mots de passe de démonstration et historique Git

Constat (point 1.5 et P6.6 du suivi) : des mots de passe de démonstration ont été
écrits en clair dans des versions antérieures des seeds (`prisma/seed.mjs`,
`prisma/seed-uam.mjs`, `prisma/harmoniser.mjs`) et restent donc lisibles dans
l'historique Git des commits antérieurs à ceux qui lisent
`DEMO_PASSWORD` / `DEMO_TEACHER_PASSWORD`.

## Ce qui est fait

- Les seeds ne contiennent plus aucun mot de passe : ils lisent
  `DEMO_PASSWORD` et `DEMO_TEACHER_PASSWORD` dans l'environnement.
- Les comptes concernés sont des comptes de démonstration uniquement
  (`ETU2400001`, `ENS240001`, etc.). Aucun mot de passe de production n'est
  concerné.
- Les valeurs historiques ne doivent jamais être réutilisées sur un
  environnement réel.

## Ce qui reste à la charge de l'exploitant

1. Choisir de nouvelles valeurs `DEMO_PASSWORD` et `DEMO_TEACHER_PASSWORD`
   dans les secrets de la CI et de tout environnement de démonstration.
2. Interdire la réutilisation des anciennes valeurs (rotation).
3. Réécrire l'historique Git n'est pas fait ici : cela réécrit des commits
   partagés et n'apporte rien pour des comptes de démonstration. Le dépôt
   `schoolapp` reste la seule référence ; aucun push au miroir gelé.

Statut P6.6 : seeds neutralisés et rotation documentée. L'historique Git
n'est pas réécrit (choix assumé, sans impact sur la production).
