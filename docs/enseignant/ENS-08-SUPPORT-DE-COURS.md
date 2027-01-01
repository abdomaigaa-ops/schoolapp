# ENS-08 — Support de cours (étape 1 : espace enseignant)

## Périmètre

- Étape 1 réalisée : espace **enseignant** uniquement.
- Étape 2 (espace étudiant, menu entre « Emploi du temps » et « Notes & Résultats ») : **réalisée** (voir section « Étape 2 — espace étudiant »).
- Aucun commit, aucun push, aucune fusion, aucun tag pour ce module.

## Ce qui est fait

- Une seule arborescence par matière (`Course`) dans le modèle `SupportItem` (`prisma/schema.prisma`) : `kind` `FOLDER` ou `FILE`, `parentId`, `createdById`, `content Bytes?`, `mimeType`, `sizeBytes`, `createdAt`, `updatedAt`. Aucune copie par rôle, groupe ou enseignant.
- Accès enseignant : matière visible si affectation active (`TeachingAssignment`) et permission `ASSIGNMENT_READ`. Les 3 enseignants affectés à la matière de démonstration voient la même arborescence, y compris quand elle est vide. Un enseignant non affecté reçoit 404 ; toute action sur un élément d'un autre enseignant est refusée (403/404 selon le cas).
- Droits : chaque enseignant affecté peut créer dossiers et fichiers partout, y compris dans un dossier créé par un autre. Sur un élément d'un autre : ouvrir, télécharger et ajouter dedans uniquement. Sur ses propres éléments : ouvrir, télécharger, renommer, supprimer.
- Libellés par modalité : « Cours magistral », « Chargé de TD », « Chargé de TP » ; les trois sont affichés si cumul. Le code matière est affiché au format `MAT-301-4` au-dessus du nom de la matière.
- Création de dossier ou renommage : 1 à 60 caractères, caractères interdits `/ \ : * ? " < > |`, espaces seuls refusés, doublon local sans tenir compte de la casse refusé (dossiers entre eux, fichiers entre eux, sans confondre un dossier et un fichier). Message d'erreur centré entre le champ et le bouton.
- Ajout de fichier : destination affichée (« Algèbre linéaire », ou « Cours › Exercices »), choix du fichier, nom affiché, envoi par `XMLHttpRequest` avec progression réelle (`xhr.upload.onprogress`), pourcentage et barre, « Annuler l'envoi ». Échec réseau : « Envoi interrompu », message `« nom » n'a pas été ajouté. Vérifiez votre connexion.`, boutons « Réessayer » et « Annuler ». Un envoi annulé ou interrompu ne laisse aucun fichier ni ligne partielle en base. Un fichier du même nom (sans tenir compte de la casse) dans le dossier est refusé avant l'envoi.
- Dossier : appui simple ouvre ; appui long tactile, clic droit ordinateur ou touche du menu (Entrée/Espace sur la carte, ou bouton ⋮ sur téléphone) ouvre le menu. Menu : « Ouvrir » toujours, plus « Renommer » et « Supprimer » si propriétaire. Accessible au clavier (Échap ferme, focus rendu à la carte).
- Fichier : « Télécharger » ; « Renommer » et « Supprimer » si propriétaire. Sur téléphone (< 768 px), menu ⋮ ; à partir de 768 px, lien « Télécharger » et boutons « Renommer »/« Supprimer » directement visibles, sans ⋮.
- Aide : « Appui long sur un dossier pour voir les actions. » sur téléphone ; « Clic droit sur un dossier pour voir les actions. » sur ordinateur.
- Suppression : confirmation systématique avec le nombre d'éléments supprimés (« Le dossier et ses N éléments seront supprimés pour tous. » / « Le fichier sera supprimé pour tous. »). Un dossier possédé qui contient un élément ajouté par un autre enseignant est refusé avec le message exact : « Ce dossier contient des éléments ajoutés par d'autres enseignants. ».
- Téléchargement : route `GET /api/enseignant/support-de-cours/fichiers/[fileId]/download`, `Content-Disposition: attachment` avec nom d'origine (en-tête ASCII de repli + `filename*` UTF-8), `Cache-Control: no-store`. Un fichier d'une autre matière ou d'un enseignant non affecté est refusé.
- Interface : en-tête bleu quadrillé existant, cloche, initiales, bandeau du bas ; bleu `#1B4B89`, bandes `#EEF1F6`, suppression `#B42318`. Sous 768 px, fenêtres en bas ; à partir de 768 px, fenêtres centrées (520 px). Aucun débordement horizontal dès 320 px ; cibles tactiles mesurées à 44 px minimum.
- Menu latéral : conservé à 1024 px pour les autres pages ; sur les pages Support de cours, masqué entre 1024 et 1199 px et affiché à partir de 1200 px (`.support-shell` dans `src/app/globals.css`). À partir de 1200 px, le menu latéral existant est réutilisé avec l'entrée « Support de cours » sous « Notes et évaluations », sans icône.
- Icône dossier : `public/icons/dossier.svg` copié à l'identique (`cmp` OK). Un seul composant `icone-dossier.tsx`, taille 68 × 60 px, proportions conservées, centré au-dessus du nom, `alt=""`, sans redessin ni conversion.
- Routes API locales : `src/app/api/enseignant/support-de-cours/dossiers`, `dossiers/[folderId]`, `fichiers`, `fichiers/[fileId]`, `fichiers/[fileId]/download`.
- Code principal : `src/features/support-cours/domain/rules.ts` (règles pures et textes), `server/support-service.ts` (accès et mutations Prisma), `server/http.ts` (ProblemDetails), `components/course-view.tsx`, `dialogs.tsx`, `add-file-dialog.tsx`, `action-menu.tsx`, `icone-dossier.tsx`, `icone-fichier.tsx`.
- Données de démonstration (seed UAM) : compte enseignant C `ENS240003` (Oumarou Seyni, mot de passe défini par `DEMO_TEACHER_PASSWORD`) ; matière `MAT3014` « Algèbre linéaire », affectations CM `ENS240001`, TD `ENS240002`, TP `ENS240003` pour `Groupe MPI-2`. Le compte A a maintenant 3 matières (MAT3011, MAT3012, MAT3014), le compte B 3 matières, le compte C 1 matière. La matière `MAT3011` reste vide pour les captures.

## Ce qui est testé

- `npx tsc --noEmit` : OK.
- `npm test` : **160/160 tests verts** (6 fichiers), dont `tests/support-cours.test.ts` (19 tests) : validation des noms (longueur, caractères interdits, espaces, casse), rôles et libellés, format de code, dates Niamey, types de fichiers acceptés, droits de propriétaire et de suppression, textes exacts, noms de téléchargement.
- `npm run build` : OK, routes API et pages compilées (`/enseignant/support-de-cours`, `/enseignant/support-de-cours/[courseId]`, routes `/api/enseignant/support-de-cours/**`).
- Scénario navigateur headless A/B/C : **48 contrôles, 0 échec** (`report-scenario.json`) :
  - matière vide visible par l'enseignant affecté ; création de dossiers et fichiers par A, B et C dans la même arborescence ;
  - 7 dossiers à la racine (8 avec le dossier au nom long ajouté par le script de captures) ;
  - dossier ou fichier d'un autre enseignant : ouverture, téléchargement et ajout dedans autorisés ; renommage/suppression refusés (403) ; menu réduit à « Ouvrir » ou « Télécharger » ;
  - téléchargement vérifié par requête authentifiée : nom et contenu exacts ;
  - suppression d'un dossier possédé contenant un élément d'un autre : 409 et message exact ;
  - renommage, suppression avec compteur, élément déjà supprimé, doublons et validations API, clavier, appui long, enseignant non affecté (404), dossier inexistant, absence de débordement à 320 px.
- Progression et annulation : progression observée (5 % après environ 1 s avec limitation réseau), abandon par « Annuler l'envoi », 0 fichier conservé ; contrôle navigateur séparé.
- Échec et réessai : envoi interrompu par interception réseau, message exact, « Réessayer » aboutit, fichier de test nettoyé ; contrôle navigateur séparé.
- Captures et contrôles de mise en page : **70 captures** aux largeurs **320, 390, 768 et 1440 px**, **227 contrôles, 0 échec** (`report-enseignant-captures.json`), dans `capture preuves/support-de-cours/enseignant/` et copiées dans `C:/Users/abdou/Desktop/capture de preuve/support-de-cours-enseignant/`.
  - Contrôles : aucun débordement horizontal à 320 px ; fenêtres en bas sous 768 px et centrées à partir de 768 px ; cibles ≥ 44 px ; bande `#EEF1F6` ; présence/absence de ⋮ selon la largeur ; menu latéral absent à 1024 px et présent à 1200 px ; aide adaptée ; icônes 68 × 60 ; libellés ; états vide, dossiers, sous-dossiers, fichiers, création, doublon, menus propriétaire/autre, renommage, suppression, suppression bloquée, ajout, progression, interruption, dossier inexistant.
  - Inspection visuelle par l'agent : 16 captures clés (racine aux 4 largeurs, dossier Cours aux 320/1440, Exercices aux 390/768, création/doublon aux 390/768, suppression bloquée 390, menus 390 et 1440, suppression 390, ajout fichier 320, progression 390, interruption 390). Les 54 autres captures sont couvertes par les contrôles automatiques, pas par une inspection visuelle.
- État final de la base de démonstration : racine `MAT3014` avec `Annales` (2 fichiers A), `Cours` (fichier A + sous-dossier `Exercices` avec `Indications.pdf` B et `Corrigé Exercices.pdf` C), `Documents administratifs et corrigés détaillés` (dossier au nom long, A), `Examens` (A), `Projets étudiants` (A), `Séries` (B), `TD - Groupe A` (A), `TP - Groupe 1` (C + `TP_Algebre.pdf`). Aucun fichier de test résiduel.

## Ce qui n'est pas vérifié ou est simulé

- **Cloche enseignant** : le bouton et le popover existent, avec le texte statique « Aucune notification pour le moment. ». Aucun flux réel de notifications enseignant n'est branché ; c'est simulé.
- **Téléchargement réel depuis le navigateur** : le contenu, le type et les en-têtes `Content-Disposition` sont vérifiés par requête authentifiée ; le clic sur « Télécharger » dans Chrome headless déclenche bien la requête et reçoit tout le contenu, mais Chrome headless a annulé l'écriture du fichier local dans notre environnement. Aucun fichier enregistré n'a donc été ouvert depuis le clic navigateur.
- **Stockage des fichiers** : contenu binaire stocké dans SQLite (`SupportItem.content Bytes`) pour un fonctionnement local complet de démonstration. Ce n'est pas un stockage objet de production ; l'adaptateur HTTP central n'est pas livré.
- **Limite de taille** : 50 Mo par fichier (`SUPPORT_MAX_UPLOAD_BYTES`) ; ce plafond n'était pas imposé par le PDF et reste à valider.
- **Étape 2 étudiant** : non commencée. Les accès étudiant (inscrit ou non inscrit, menu avec icône, téléchargement seul, aucune action de modification) ne sont pas testés dans cette étape.
- **Autres pages** : le menu latéral reste visible à 1024 px ; seule la coquille Support de cours applique le seuil 1200 px.
- **Inspection visuelle** : non exhaustive (16 captures clés sur 70).
- **Parcours des 3 comptes** : couvert par script CDP sur la base de démonstration, pas par une revue manuelle écran par écran avec trois navigateurs.

## Hypothèses et choix appliqués

- Matières et comptes de démonstration : la matière `MAT3014` « Algèbre linéaire » et le compte `ENS240003` ont été ajoutés au seed UAM ; les matières et comptes existants sont conservés. Le format d'affichage `MAT-301-4` découle du formatage existant des codes matière.
- Doublons : comparaison sans tenir compte de la casse, dans le même dossier et pour le même type (dossier avec dossier, fichier avec fichier). Un dossier et un fichier peuvent porter le même nom.
- Renommage : 60 caractères maximum pour les dossiers comme pour les fichiers. À l'ajout, le nom du fichier est limité à 180 caractères (nom d'origine).
- Suppression : le nombre affiché compte tous les éléments descendants (dossiers et fichiers). La suppression d'un dossier possédé reste possible si tous les descendants sont possédés par cet enseignant.
- Message d'erreur de doublon : « Un dossier nommé « … » existe déjà ici. » / « Un fichier nommé « … » existe déjà ici. ».
- Date des fichiers : format court français en heure de Niamey (ex. « 17 déc. »), déjà utilisé par le projet.
- Menu latéral Support de cours : seuil 1200 px appliqué à cette page ; les autres pages ne changent pas. Le menu latéral existant est réutilisé sans régression.
- Taille des fenêtres : 520 px centrées à partir de 768 px ; en bas sur téléphone.
- Le bouton secondaire de suppression/annulation est à contour ; l'action principale est pleine largeur en haut sur téléphone, côte à côte sur ordinateur.

## Questions pour l'équipe plateforme

1. Confirmer le stockage de production des fichiers (stockage objet) et le plafond de 50 Mo.
2. Confirmer le branchement des notifications enseignant pour la cloche (ou masquer la cloche tant que le flux n'existe pas).
3. Confirmer les règles de doublon (casse, dossier/fichier) et la limite de 180 caractères pour le nom à l'ajout.
4. Confirmer le seuil d'affichage du menu latéral à 1200 px pour ce module et son alignement avec les autres pages.
5. Valider l'étape 1 avant de commencer l'étape 2 étudiant.

## Étape 2 — espace étudiant (réalisée)

- Entrée « Support de cours » ajoutée au tiroir étudiant entre « Emploi du temps » et « Notes & Résultats », avec icône `IconeSupportDeCours`.
- Pages : `/support-de-cours` (matières inscrites) et `/support-de-cours/[courseId]` (matière/dossier en lecture seule).
- Téléchargement étudiant : `/api/etudiant/support-de-cours/fichiers/[fileId]/download`, accès vérifié par groupe inscrit.
- Affichage en lecture seule : aucun bouton de création, renommage ou suppression ; aide « Lecture seule — ouvrez un dossier ou téléchargez un fichier. » ; pied « U-Connect · Espace étudiant ».
- Vérifié : connexion étudiant inscrit (`ETU2400001`) voit 3 matières dont `MAT-301-4`, ouvre les dossiers, télécharge via `/api/etudiant/...` ; étudiant non inscrit (`ETU2400009`) voit 2 autres matières et reçoit 404 sur `MAT-301-4`.
- `npx tsc --noEmit` : OK après cette étape ; `npm test` : 160/160 ; `npm run build` : OK (routes `/support-de-cours`, `/support-de-cours/[courseId]`, `/api/etudiant/support-de-cours/fichiers/[fileId]/download`).
