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
- Mots de passe de démonstration : `SchoolApp2026` (les deux jeux).

## Jeu de démonstration LMD (UAM) — détails

### Procédure de seed

Base SQLite dédiée : `prisma/prisma/dev-lmd.db` (ne jamais la partager avec la
base école).

```
# 1. Créer le schéma (une fois)
PROFIL_ETABLISSEMENT=UNIVERSITE_LMD npm run db:push

# 2. Peupler la base LMD
PROFIL_ETABLISSEMENT=UNIVERSITE_LMD npm run db:seed
```

`prisma/seed.mjs` lance alors `prisma/seed-uam.mjs` (clé
`profilDonnees=UNIVERSITE_LMD`). Ne jamais lancer ce seed sur la base école.

### Remise à zéro (reset)

Le seed est idempotent : il purge ses propres lignes puis recrée tout le jeu.
Pour repartir de zéro :

```
PROFIL_ETABLISSEMENT=UNIVERSITE_LMD npm run db:seed
```

Pour une remise à zéro complète (schéma + données), supprimer le fichier
`prisma/prisma/dev-lmd.db` puis relancer les deux commandes ci-dessus.

### Comptes de démonstration

Mot de passe commun : `SchoolApp2026`.

| Numéro | Nom | Niveau | Scénario |
|---|---|---|---|
| 2403101 | Aminata Diop | L2 MPI | Scénario principal, choix de filière OUVERT |
| 2403102 | Oumarou Seyni | L2 MPI | Classement VALIDÉ |
| 2403103 | Mariama Boubacar | L2 MPI | Campagne CLÔTURÉE (écran « Période d'orientation fermée », menu « Inactif », refus en écriture) |
| 2403104 | Salamatou Idrissa | L1 MPI | NON CONCERNÉE (pas d'historique) |

### Sécurité

- Jeu de démonstration uniquement. **Jamais en production.**
- Les comptes et le mot de passe `SchoolApp2026` ne doivent pas être déployés
  sur un environnement de production.

### Dates relatives

Toutes les dates du jeu sont calculées relativement à la date du jour
(aujourd'hui = J). Seul l'ancrage du semestre est fixe (semestre 1 =
lundi 28/09/2026 ; semestre 12 = 14–19/12/2026 ; semestre 17 = vacances).
La campagne clôturée utilise la fenêtre J-40 à J-10.

### Changement de compte

Pour passer d'un compte à l'autre : se déconnecter (bouton dans le menu),
puis se reconnecter avec le numéro de compte et le mot de passe
`SchoolApp2026`. En développement, le cookie `schoolapp_student` peut aussi
être positionné manuellement à l'identifiant de l'étudiant.
