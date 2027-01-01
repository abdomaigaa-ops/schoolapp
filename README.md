# U-connect — Université Abdou Moumouni

## Profil d'établissement

Deux profils, même code, sélection par configuration (aucun rechargement de code) :

| Profil | Aucune variable | `PROFIL_ETABLISSEMENT` |
|---|---|---|
| `ECOLE_INGENIEUR` (défaut) | libellés école, notes par matière | — |
| `UNIVERSITE_LMD` | — | modules UE/ECUE, DEF explicite, faculté/niveau/parcours |

Ordre de priorité : `BRAND_CONFIG_JSON.profilEtablissement` >
`PROFIL_ETABLISSEMENT` > défaut `ECOLE_INGENIEUR`.

Sans variable, la production reste sur le profil école. Ne jamais
positionner `PROFIL_ETABLISSEMENT=UNIVERSITE_LMD` sur l'environnement
de production école.

Pondérations : affichées dans le profil école (`affichePonderations=true`),
masquées en LMD par défaut (`false`, valeurs « à confirmer » dans la
configuration). Compensation (« VC ») : désactivée par défaut.

DEF : champ explicite `statutDefaillance` (NORMAL | DEFAILLANT) sur la
matière, avec `motifDefaillance` et `sourceDefaillance`. Jamais déduit.

## Deux déploiements séparés, même dépôt

Le même dépôt sert deux déploiements. Chaque déploiement a ses propres
variables d'environnement, sa propre base de données et son propre jeu
de départ. Aucun déploiement ne partage une base avec l'autre.

| | Déploiement école | Déploiement UAM (U-connect) |
|---|---|---|
| Branche déployée | `main` | `main` (même code) |
| `PROFIL_ETABLISSEMENT` | non positionnée (défaut `ECOLE_INGENIEUR`) ou `ECOLE_INGENIEUR` | `UNIVERSITE_LMD` |
| `DATABASE_URL` | base école | base UAM, distincte |
| Jeu de départ | `npm run db:seed` (école) | jeu UAM ci-dessous |
| Compte de démonstration | `2201485` | `2403101` |

### Déploiement école (existant)

1. Déployer la branche `main`.
2. Ne pas positionner `PROFIL_ETABLISSEMENT=UNIVERSITE_LMD`.
   Sans variable, le profil est `ECOLE_INGENIEUR`.
3. `DATABASE_URL` : base école.
4. Amorçage si besoin : `npm run db:push` puis `npm run db:seed`.
   Le seed école ne lance le jeu UAM que si
   `PROFIL_ETABLISSEMENT=UNIVERSITE_LMD` est positionnée à l'amorçage.
5. Contrôle : se connecter, ouvrir Notes. Le titre montre le programme
   école, jamais FAST / Licence / MPI.

Variables du déploiement école (valeurs, sans secret) :

```
DATABASE_URL=<base école>
PROFIL_ETABLISSEMENT=<absente ou ECOLE_INGENIEUR>
BRAND_CONFIG_JSON=<absente, ou profil ECOLE_INGENIEUR si fournie>
```

### Déploiement UAM séparé

1. Créer un second déploiement du même dépôt (projet distinct chez
   l'hébergeur), sur la branche `main`. Aucune branche de code spéciale :
   le profil se choisit par variables seulement.
2. Base de données UAM propre et distincte de la base école.
   `DATABASE_URL=<base UAM>`.
3. Positionner les variables :

```
PROFIL_ETABLISSEMENT=UNIVERSITE_LMD
DATABASE_URL=<base UAM>
BRAND_CONFIG_JSON={"profilEtablissement":"UNIVERSITE_LMD","appName":"U-connect","schoolName":"Université Abdou Moumouni","schoolFullName":"Université Abdou Moumouni","legalLine":"CNDP n° A-GS-21/2023","logo":null,"extra":{"structure":{"faculteCode":"FAST","parcoursCode":"MPI"}}}
```

   - `profilEtablissement` dans le JSON prime sur la variable
     `PROFIL_ETABLISSEMENT` : les deux disent `UNIVERSITE_LMD` ici.
   - `logo` : `null` pour l'emblème par défaut, ou
     `{"url":"...","alt":"..."}` / `{"svg":"...","alt":"..."}`.
     Aucune couleur ne se configure : les couleurs restent fixes.
   - `extra.structure` : faculté et parcours affichés. Sans elle, les
     valeurs viennent des données de l'étudiant.
4. Amorcer la base UAM (une seule fois, sur la base UAM seulement) :

```
npm run db:push
PROFIL_ETABLISSEMENT=UNIVERSITE_LMD npm run db:seed
```

   `prisma/seed.mjs` lance alors `prisma/seed-uam.mjs` (clé
   `profilDonnees=UNIVERSITE_LMD`). Ne jamais lancer ce seed sur la
   base école.
5. Contrôle : se connecter avec `2403101`, ouvrir Notes à 375 px.
   Modules UE/ECUE, crédits, DEF explicite, moyenne provisoire si DEF.

### Vérifier le profil d'un déploiement

- École : Notes montre les matières école (ex. codes GM), les
  pondérations « 40 % CC + 20 % TP + 40 % examen », pas de colonne
  Crédits séparée.
- UAM : Notes montre « FAST • Licence 2 (MPI) », les modules UE/ECUE,
  la note grise générique, la colonne Crédits dès 768 px.

## Données de démonstration

- École : `npm run db:seed`
- UAM (séparé, clé `profilDonnees=UNIVERSITE_LMD`) :
  `PROFIL_ETABLISSEMENT=UNIVERSITE_LMD npm run db:seed`
  Fichier : `prisma/seed-uam.mjs`. Ne jamais insérer ce jeu dans la base école.
- Mots de passe de démonstration : définir `DEMO_PASSWORD` et,
  pour les enseignants, `DEMO_TEACHER_PASSWORD` dans l'environnement local.
  La CI utilise des valeurs éphémères générées à chaque exécution.

## Workflow Git de l'équipe

Le push sur `main` est suspendu. La branche d'intégration est `harmonisation` :
le travail se fait sur une branche dédiée, puis passe par une pull request vers
`harmonisation` (CI verte et accord requis). Le miroir
`Maiga227/projet-cot-enseignant` est gelé : aucun push, aucune suppression.

Règles et commandes : [docs/WORKFLOW-GIT.md](docs/WORKFLOW-GIT.md).
## Base de données locale

- La base de référence est PostgreSQL : `DATABASE_URL=postgresql://<utilisateur>:<mot_de_passe>@localhost:5432/schoolapp?schema=public`
  (voir `.env.example`, jamais versionné avec un secret).
- Installation : `npx prisma migrate deploy` (23 migrations dans `prisma/migrations`), puis `npm run db:seed`.
- Les anciennes bases SQLite `prisma/prisma/dev-lmd.db` et `prisma/dev-lmd.db` sont des artefacts
  historiques : elles ne servent plus de base applicative et ne sont pas versionnées.
- Comptes de démonstration : voir `prisma/seed-uam.mjs` (aucun identifiant n'est recopié dans la documentation ;
  les mots de passe de démo viennent de `DEMO_PASSWORD` et `DEMO_TEACHER_PASSWORD`).

