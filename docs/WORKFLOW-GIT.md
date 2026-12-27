# Workflow Git de l'équipe — U-Connect / SchoolApp

Date d'adoption : 23 décembre 2026.
Mise à jour : 27 décembre 2026 — **push sur `main` suspendu**.

Ce document est la référence commune pour le travail sur le code.

## 1. Principe

- **Le push sur `main` est suspendu.** Personne ne pousse sur `main`.
- **Le miroir `Maiga227/projet-cot-enseignant` est gelé** : aucun push, aucune
  suppression.
- La branche d'intégration est `harmonisation` (dépôt `abdomaigaa-ops/schoolapp`).
- Le travail se fait sur une branche dédiée, puis passe par une pull request
  vers `harmonisation`. Aucune fusion sans accord.
- Le serveur `172.16.10.108:3000` ne suit plus `main` tant que le push sur
  `main` est suspendu.
- Pas de développement sur une ancienne copie sans synchronisation.

## 2. Règles obligatoires

| Moment | Action |
|---|---|
| Début du travail | se synchroniser sur la branche de la pull request |
| Avant de pousser | vérifier le dernier commit distant |
| Vérification | `npx tsc --noEmit` et les tests |
| Compilation | `npm run build` |
| Publication | push sur la branche de la pull request uniquement |
| Intégration | pull request vers `harmonisation`, CI verte, accord requis |
| Serveur | mise à jour suspendue avec `main` |

Règles complémentaires :

- Ne jamais pousser sur `main` ni sur le miroir.
- Aucune fusion sans accord.
- Ne jamais publier si `tsc`, les tests ou `build` échouent.
- Ne jamais utiliser de commande destructive (`reset --hard`, `push --force`,
  suppression de branche) pour régler une divergence Git.
- Ne jamais écrire de contenu provisoire, de test désactivé ou de mot de passe
  en clair.
- Petits lots. CI verte après chaque lot.
- Préserver les fonctions étudiantes, enseignantes et doctorantes validées.
- Pour un gros fichier, faire des modifications ciblées par un workflow
  temporaire, puis supprimer ce workflow.

## 3. Commandes du quotidien

Début du travail sur une branche de travail :

```bash
git fetch origin
git checkout <branche-de-travail>
git pull origin <branche-de-travail>
```

Avant de pousser :

```bash
git fetch origin
npx tsc --noEmit
npx vitest run
npm run build
git status
npx git add <fichiers modifiés>
git commit -m "<message clair>"
git push origin <branche-de-travail>
```

Si `git pull` signale une divergence : ne pas forcer. Régler le conflit à la
main ou demander de l'aide.

## 4. Mise à jour du serveur (172.16.10.108:3000)

Suspendue : le serveur suit `main`, et le push sur `main` est suspendu.
Reprendre ce point seulement après décision d'équipe.

## 5. Le miroir

- `abdomaigaa-ops/schoolapp` est la référence principale.
- `Maiga227/projet-cot-enseignant` est gelé : aucun push, aucune suppression.
- Aucune synchronisation automatique tant que le gel est en vigueur.

## 6. Reprise du push sur `main`

Le push sur `main` ne reprend que sur décision explicite de l'équipe. La
reprise demande : confirmer la branche validée, vérifier la CI verte, et
documenter la décision dans `docs/SUIVI-HARMONISATION.md`.
