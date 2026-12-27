# ENS-04 — Première fondation : connexion et session enseignant

- Branche : feat/teacher-space-foundations
- Statut : implémentation initiale déposée ; validation locale et visuelle requise
- Portée : compte enseignant de test, connexion dédiée, session opaque en base, route protégée, déconnexion
- Hors portée de ce lot : affectations, cours, listes d'étudiants, notes, présences et authentification centrale réelle

## 1. Ce qui a été ajouté

- Modèle Prisma Teacher pour les comptes fictifs enseignants du profil UNIVERSITE_LMD.
- Modèle TeacherSession : le navigateur reçoit un jeton aléatoire HttpOnly ; seule son empreinte SHA-256 est stockée en base.
- Cookie distinct uconnect_teacher_session ; il ne réutilise pas le cookie étudiant schoolapp_student.
- Vérification serveur du statut actif, du rôle ENSEIGNANT, de l'expiration et de la révocation.
- Route de connexion /enseignant/connexion.
- Route /enseignant protégée par requireTeacher().
- Action de déconnexion qui révoque la session et supprime le cookie.
- Deux comptes fictifs pour les tests navigateur, créés uniquement par le seed UNIVERSITE_LMD.

## 2. Comptes de test locaux

| Matricule | Adresse | Mot de passe |
|---|---|---|
| ENS-DEMO-001 | moussa.garba@uam.test | valeur définie par `DEMO_TEACHER_PASSWORD` |
| ENS-DEMO-002 | aissata.mahamadou@uam.test | valeur définie par `DEMO_TEACHER_PASSWORD` |

Ces comptes et mots de passe sont strictement fictifs. Ne pas les réutiliser en production et ne pas importer de vrais comptes enseignants dans la base de test.

## 3. Préparation locale (PowerShell Windows)

Dans le terminal du projet, vérifier que DATABASE_URL pointe bien vers la base de développement/test voulue, puis exécuter :

```powershell
$env:PROFIL_ETABLISSEMENT="UNIVERSITE_LMD"
npm run db:push
npm run db:seed
npm run dev
```

Le seed UAM est sélectionné par PROFIL_ETABLISSEMENT=UNIVERSITE_LMD. Il crée le jeu étudiant UAM existant et les deux comptes enseignants fictifs. Vérifier le fichier .env avant toute commande : ne jamais exécuter le seed de démonstration sur une base contenant des données réelles.

## 4. Vérifications navigateur demandées

### Ordinateur

1. Ouvrir /enseignant/connexion.
2. Vérifier le bandeau institutionnel bleu, le logo, les libellés et la cohérence avec la charte U-connect.
3. Soumettre des champs vides : les champs requis doivent être signalés.
4. Saisir un matricule inexistant ou un mauvais mot de passe : message générique, sans révéler si le compte existe.
5. Se connecter avec ENS-DEMO-001 et le mot de passe de test.
6. Vérifier la redirection vers /enseignant et l'affichage du nom/matricule.
7. Actualiser la page : la session doit rester valide.
8. Cliquer sur Déconnexion : retour à /enseignant/connexion.
9. Saisir directement /enseignant après déconnexion : redirection vers la connexion.

### Mobile

Répéter les étapes 1 à 9 sur une largeur mobile (par exemple 375 px), puis vérifier :
- aucun débordement horizontal ;
- champs et bouton entièrement visibles et utilisables ;
- clavier mobile sans masquer les actions ;
- bandeau et textes lisibles ;
- aucune modification visuelle de l'espace étudiant.

### Cloisonnement étudiant/enseignant

Utiliser deux sessions de navigateur séparées (par exemple fenêtre normale et fenêtre privée) :
- session étudiant seule : /enseignant doit refuser l'accès ;
- session enseignant seule : les pages étudiantes doivent demander une session étudiante ;
- une session ne doit jamais être acceptée comme preuve de l'autre rôle.

## 5. Vérifications automatisées locales

En complément des tests visuels, exécuter dans l'environnement avec les dépendances installées :

```powershell
npm test
npx tsc --noEmit
npm run build
```

Les résultats ne sont pas déclarés ici : ils doivent être fournis après exécution locale. Le connecteur GitHub ne lance pas ces commandes et aucune réussite de test n'est présumée.

## 6. Limites connues et sécurité

- L'authentification de ce lot est une authentification locale de développement. Elle ne remplace pas le JWT de la plateforme centrale.
- Les mots de passe sont hachés avec le mécanisme scrypt déjà présent dans le projet.
- Le cookie est HttpOnly, SameSite=Lax, Secure en production et de nom distinct.
- Le jeton de session est aléatoire ; seule son empreinte est stockée en base.
- La limitation de tentatives est en mémoire par processus : suffisante uniquement comme garde-fou de développement, pas comme mécanisme distribué de production.
- Le statut du compte et le rôle sont revérifiés côté serveur lors de la lecture de session.
- Chaque future page, Server Action et Route Handler devra vérifier sa session et ses permissions près de la ressource ; le layout seul ne sera jamais considéré comme barrière de sécurité.
- La plateforme centrale devra fournir le flux d'authentification enseignant, la révocation et les claims/permissions réels avant activation de production.

## 7. Critères de sortie du lot

ENS-04 sera considéré comme validé après :
- migration locale Prisma réussie ;
- seed UAM réussi ;
- connexion, rafraîchissement, déconnexion et refus d'accès vérifiés sur navigateur ;
- vérification visuelle ordinateur et mobile ;
- tests automatisés et build réussis ;
- retour des captures et logs permettant de corriger les éventuels défauts.

Ne pas fusionner cette branche dans main avant validation.
