# Rapport d'audit — qualité, sécurité, charge — janvier 2027

État : **en cours**. Ce document est mis à jour à chaque lot. Chaque constat
cite un fichier et une ligne ou une commande reproductible. Aucune vitesse ni
aucune mesure de charge n'est affirmée sans exécution réelle.

## 1. Cadre de l'audit

- Dépôt : `abdomaigaa-ops/schoolapp`, branche de départ `main` = `e68687e`
  (fusion de `harmonisation` = `5315476`).
- Environnement local : Windows 11, Node 24.16.0, npm 11.13.0, PostgreSQL 18.6
  (port 5432). Base `schoolapp` migrée par `npx prisma migrate deploy`
  (23 migrations, toutes appliquées), puis jeu de départ école
  (`npm run db:seed` : 2 étudiants). Le miroir `Maiga227/projet-cot-enseignant`
  n'est pas configuré dans le clone de travail : aucun push possible vers lui.
- Contrôles exécutés sur `main` :
  - `npx tsc --noEmit` : OK.
  - `npm run build` : OK (BUILD_ID `riZpIp7XPrW_sY4bNtghP`).
  - `npx vitest run` par groupes : 589 tests passés, 0 échec
    (dont `sync-db`, `lot-central`, `sync-espaces-travail-db` : 78 tests base
    réels ; `copies-locales` et `documents-officiels` : 14 tests après
    migration).
  - `tests/ui-overflow.test.ts` : fichier ignoré, **200 tests en `it.todo`**
    (40 routes × 5 contrôles : débordement 375/430, erreurs console, actions
    principales) — jamais exécutés.
- Limite : pas d'instance réelle du système central C#. Les échanges passent
  par les simulations existantes (`tests/stubs`, mocks `fetch`). Les mesures de
  charge sous 20 000 étudiants ne sont **pas encore faites**.

## 2. Constats

Niveaux : **bloquant** (sécurité ou correction critique), **majeur**
(risque réel ou cible non tenue), **mineur** (qualité, cohérence, dette).

### 2.1 Sécurité

| ID | Niveau | Constat | Preuve | État |
|---|---|---|---|---|
| S1 | Bloquant | `markAllReadAction(formData)` lisait `studentId` dans le formulaire sans vérifier la session : tout appelant pouvait marquer comme lues les notifications d'un autre étudiant (IDOR), et l'action ne renvoyait rien (`undefined`). | `src/app/actions.ts:489-495` avant correctif | **Corrigé** — branche `fix/securite-notifications-idor`, test `tests/securite-actions-notifications.test.ts` (3 cas) |
| S2 | Majeur | Contrôle de clé centrale dupliqué dans 7 routes, en deux variantes (`??` et `\|\|`), comparaison `===` non constante en temps ; une clé `CENTRAL_API_KEY=""` vide rendait `attendue` vide dans les routes en `??`. | `cleValide` dans sync, sortant, copies (×2), documents (×2), épinglage ; `auth-centrale.ts` | **Corrigé** — module unique `src/lib/central/auth.ts` (SHA-256 + `timingSafeEqual`, clé vide toujours refusée), 7 routes + `auth-centrale.ts` migrées. Branche `fix/central-key-timing` |
| S3 | Majeur | Mots de passe : `scryptSync` (scrypt bloquant, paramètres par défaut N=16384) sur la boucle d'événements, appelé jusqu'à 2 fois par tentative de connexion. Sous forte affluence (rentrée, 20 000 étudiants), chaque hachage bloque toutes les requêtes du processus. | `src/lib/password.ts:4-16`, `src/app/actions.ts:112-113` | **Corrigé** — variantes `hashPasswordAsync`/`verifyPasswordAsync` (`scrypt` sur le pool de threads), utilisées par la connexion, le service mots de passe et la synchronisation ; empreintes compatibles. Branche `fix/password-async`, test `tests/password-async.test.ts` (4 cas dont non-blocage). Mesure avant/après sous charge restant à faire |
| S4 | Majeur | Limites de débit en mémoire, par instance, sans plafond ni expiration des clés : `docRequestTimes` (Map), `justifieSent` (Set), `inflightDocRequests` (Set). Fuite mémoire progressive et inefficaces en multi-instance. | `src/app/actions.ts:364-380`, `src/app/actions.ts:427` | **Corrigé** — `src/lib/memoire-bornee.ts` (plafond 5 000 clés, purge des horodatages expirés, éviction des plus anciennes), `try/finally` sur la demande en cours. Branche `fix/debit-memoire-borne`, 6 tests. Reste : limite partagée entre instances (S5) |
| S5 | Majeur | Connexion : verrouillage de 5 essais / 60 s **par identifiant** uniquement, persisté en base (`LoginAttempt`). Pas de limite par IP ni globale : un attaquant distribué peut tester 5 mots de passe par minute et par compte, et un compte inexistant crée une ligne par identifiant essayé. | `src/app/actions.ts:46-48, 70-80, 123-128` | **Corrigé en partie** — branche `fix/connexion-limite-ip` : 20 échecs / 10 min par IP bloquent avant lecture de compte, remise à zéro sur succès, compteur borné ; 3 tests. Reste multi-instance (limite partagée). **Plafond `LoginAttempt` fait** — branche `fix/login-attempt-borne` : purge des verrous expirés et des lignes non verrouillées de plus de 24 h à chaque enregistrement, purge en échec sans effet sur la connexion, 2 tests |
| S6 | Mineur | `isSecureRequest()` fait confiance à `x-forwarded-proto` sans vérifier que la requête vient d'un proxy de confiance. | `src/lib/session.ts:23-27` | **Documenté** — branche `audit/securite-proxy-doc` : `docs/SECURITE-COOKIES-PROXY.md` (ordre de décision, risque de `x-forwarded-proto` sans proxy, `COOKIE_SECURE=true` recommandé en production HTTPS, en-têtes à écraser par le proxy), `.env.example` commenté |
| S7 | Mineur | Série et référence de documents générées avec `Math.random()` ; référence `DOC-xxx` sur 900 valeurs avec 5 tentatives. | `src/app/actions.ts:318-327` | **Corrigé** — `crypto.randomInt` pour la série et la référence (`fix/connexion-limite-ip`). Format `DOC-xxx` conservé (compatibilité) ; espace de 900 valeurs à élargir si besoin |
| S8 | Mineur | `createNotificationAction` permet à un étudiant connecté de créer une notification pour lui-même avec un texte libre (pas d'impact sur autrui). | `src/app/actions.ts:558-573` | **Corrigé** — branche `fix/supprimer-action-notification-libre` : action retirée (aucun appelant), test de non-régression |
| S9 | Mineur | Aucun `middleware.ts`/`proxy.ts` : la protection repose sur chaque page et chaque route. Les routes API vérifiées contrôlent bien une session (échantillon : emploi-du-temps, support de cours, encadrement, messages). | absence de `src/middleware.ts` / `src/proxy.ts` | **Pages et routes API verrouillées par test** (`fix/gardes-session-pages`, 6 tests ; `fix/gardes-session-api`, 105 tests) |

### 2.2 Base de données et montée en charge (cible > 20 000 étudiants)

| ID | Niveau | Constat | Preuve | État |
|---|---|---|---|---|
| P1 | Majeur | Pas de configuration du pool Prisma ni de délais (`connection_limit`, `pool_timeout`, `statement_timeout`). | `src/lib/db.ts:5` (`new PrismaClient()`) | **Corrigé en partie** — branche `fix/prisma-pool-explicite` : `src/lib/db-pool.ts` ajoute `connection_limit=10`, `pool_timeout=10`, `connect_timeout=10` si absents (surchargeables par `PRISMA_*`, l'URL restant prioritaire), 3 tests. Valeurs de départ à ajuster **après mesure** |
| P2 | Majeur | Pagination quasi absente : 123 appels `findMany(` dans `src`, 35 occurrences de `take:`/`skip:` au total. Listes notes, surveillances, messagerie, notifications, encadrement à inventorier. | Inventaire fait : 113 `findMany` sans `take` dans 28 fichiers. **En cours** — `audit/pagination` (file sortante paginée par curseur), `fix/notes-feuilles-n-plus-1` (N+1 des feuilles enseignant supprimé), `fix/etudiants-colonnes-minimales` (identité seule, plus de `passwordHash` en liste), `fix/rejeu-evenements-borne` (rejeu par pages), `fix/listes-messagerie-bornees` (conversations et interlocuteurs plafonnés), `fix/mail-listes-bornees` (fils, annuaire, accès fichier ciblé), `fix/encadrements-liste-n-plus-1` (non-lus groupés, identité seule), `fix/encadrement-etudiant-colonnes-minimales` (détail et réunions : identité seule, plus de `passwordHash`). Restent notamment absences, planning, documents d'encadrement, support, notifications. **Annonce urgente réglée** (`fix/annonce-urgente-par-lots`). **Constat 01/01/2027** : les listes de `src/lib/adapter.ts` (notes, absences, convocations, sanctions, créneaux) sont portées par un étudiant ou un groupe et certaines servent à calculer des totaux affichés — un plafond changerait les compteurs, à décider avec l'interface (vérifié le 01/01/2027 : `absences-view.tsx:186-189` calcule compteurs et minutes sur la liste complète ; `getDemandesDocumentEnAttente` est portée par un étudiant, rien à borner). `lireEntite` (synchro) relit tous les événements d'une entité pour la reconstruire : correct par conception, coût croissant avec l'historique d'une entité (instantané à envisager en phase ultérieure). |
| P3 | Majeur | `docs/CHARGE-HYPOTHESES.md` vise 50 / 200 / 500+ utilisateurs, pas 20 000 étudiants ; aucune mesure n'a été exécutée (le document le dit lui-même). | `docs/CHARGE-HYPOTHESES.md:8-20, 37` | À réviser et mesurer |
| P4 | Majeur | CI « captures » : démarre le serveur, installe Playwright, mais ne lance aucune spec ; téléverse un dossier `captures/` vide. La recette 3 espaces n'est donc pas vérifiée en CI. | `.github/workflows/harmonisation-ci.yml`, job `captures` | **Corrigé et poussé** — branche `ci/captures-playwright`, commit `d608656` (après ajout du scope `workflow`). Le job suit le protocole de `captures-espaces.yml` : seed UAM, mots de passe éphémères masqués, Playwright 375/1456, contrôle ≥ 40 captures |
| P5 | Mineur | `tests/ui-overflow.test.ts` : 200 contrôles déclarés en `it.todo`, fichier ignoré. | `tests/ui-overflow.test.ts:60-64` | **Corrigé** — branche `fix/p5-checklist-ue-overflow` : fichier `it.todo` retiré, note dans `docs/CAPTURES-ESPACES.md` renvoyant à la matrice Playwright |

### 2.3 Documentation et cohérence

| ID | Niveau | Constat | Preuve | État |
|---|---|---|---|---|
| D1 | Majeur | `README.md` disait « Tout le monde travaille et pousse sur `main` », en contradiction avec `docs/WORKFLOW-GIT.md` (push sur `main` suspendu, `harmonisation`, miroir gelé). La section « Base de données locale » décrivait encore SQLite (`dev-lmd.db`). | `README.md` avant correctif, lignes 113-124 | **Corrigé** — `audit/docs-workflow-main`, commit `948e05c` |
| D2 | Mineur | `docs/INVENTAIRE-ECRANS.md:3` annonce 80 routes ; il y a 81 `page.tsx`. | comptage `find src/app -name page.tsx` | **Corrigé** — branche `audit/harmonisation-docs` (81 routes) |
| D3 | Mineur | `docs/CAPTURES-ESPACES.md` : matrice limitée à 375 / 430 / 1456 px ; cibles demandées : 320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560, zoom 200 %, texte agrandi. | `playwright.config.ts:25-44` | **Étendu** — branche `test/matrice-responsive` : projet `chromium-matrice`, 16 tailles + zoom 200 % + mouvement réduit + texte agrandi, 35 écrans ; tableau `docs/COUVERTURE-RESPONSIVE.md`. **Prouvé** le 01/01/2027 (`test/matrice-responsive` commit `b928d39`) : 53 tests passés sur serveur local, 0 débordement horizontal ; attente `networkidle` bornée à 3 s (elle ne se terminait jamais sur l'emploi du temps). Réserve : comptes enseignant/doctorant sans jeu UAM complet (états vides), pages partagées et écrans de détail à intégrer |
| D4 | Mineur | `prefers-reduced-motion` présent dans 2 fichiers seulement ; `viewport-fit`/zones sûres dans 1 fichier de configuration, `safe-area-inset` dans 10 fichiers ; `--sep` dans 4 fichiers. | comptage grep | À vérifier écran par écran |

### 2.5 Interface et ergonomie

| ID | Niveau | Constat | Preuve | État |
|---|---|---|---|---|
| U1 | Majeur | Une seule métadonnée `title` dans tout `src/app` (layout racine) : toutes les pages partagent le même titre d'onglet, critère WCAG 2.4.2 non satisfait. | `src/app/layout.tsx:14` avant correctif | **Corrigé** — branche `fix/titres-pages-metadata` : gabarit `%s — application` + `metadata.title` sur les 80 pages, 3 tests |
| U2 | En cours | Attributs `aria`/labels des champs et boutons-icônes, contraste, états vide/erreur/chargement, `prefers-reduced-motion` (présent dans 2 fichiers seulement), zones sûres, modales. | à faire écran par écran | En cours |
| U3 | Mineur | Cibles tactiles : 18 boutons/liens `h-8` (32 px), 5 `h-9` (36 px) sur téléphone/tablette, sous le seuil de 44 px demandé. | comptage des classes sur `<button>`/`<a>` | **Corrigé** — branche `fix/cibles-tactiles-44px` : règle `@media (pointer: coarse)` min-height/min-width 44 px, 3 tests |
| U4 | Majeur | Le `viewport` impose `maximumScale: 1` et `userScalable: false` : le zoom tactile est bloqué, contraire à WCAG 1.4.4 et à la cible « zoom 200 % ». | `src/app/layout.tsx:23-24` | **Corrigé** — branche `fix/zoom-mobile-acces` : options retirées (largeur, échelle initiale, `viewportFit: cover` conservés), 3 tests |
| U5 | Mineur | `prefers-reduced-motion` absent pour 3 animations : `.edt-week-menu`, `.ligne-deplacee` (globals.css), `.mailAttachSpinner` (messagerie-fixes.css). | `src/app/globals.css:722,951`, `src/app/messagerie-fixes.css:145` | **Corrigé** — branche `fix/mouvement-reduit` : `animation: none` en mouvement réduit, 3 tests |
| U6 | Mineur | 5 dialogues `role="dialog"` sans nom accessible (confirmations de notes doctorant/enseignant, modale de pièce jointe) ; la modale de pièce jointe ne se fermait pas avec Échap. | `doctorant-note-sheet.tsx:993,1031`, `teacher-note-sheet.tsx:1003,1040`, `mail-thread-screen.tsx:645` | **Corrigé** — branche `fix/dialogues-nom-accessible` : `aria-labelledby` vers le titre, fermeture Échap, test de scan global |
| U7 | Mineur | 3 pages doctorant (annonces, détail, supports) avaient un bloc `if (!estDoctorant(student)) { // fallback }` vide et chargeaient les données avant tout refus. | `doctorant/annonces/page.tsx:12`, `doctorant/annonces/[id]/page.tsx:14`, `doctorant/support-de-cours/page.tsx:15` | **Corrigé** — branche `fix/refus-doctorant-explicite` : `forbidden()` avant chargement, 2 tests |
| U8 | Majeur | Deux gris de texte secondaire sous le seuil WCAG 1.4.3 AA sur blanc : `#6b7b8c` (4,34:1) et `#68798b` (4,47:1). | 26 fichiers `tsx`/`css` | **Corrigé** — branche `fix/contraste-textes-secondaires` : remplacés par `#5f7083` (5,08:1 sur blanc, 4,86:1 sur `#f8fafc`), 2 tests (calcul + scan) |
| U9 | Majeur | `.mailPillField`, `.mailObjetInput`, `.mailEditor` supprimaient l'outline sans indicateur de remplacement : aucun repérage clavier dans le composeur de message. | `src/app/globals.css:4048,5225,5300` | **Corrigé** — branche `fix/focus-champs-messagerie` : `outline: 2px solid #1b4b82` au `:focus-visible`, 2 tests |

### 2.6 Parcours encadrement : document déposé par le doctorant et observations (priorité demandée par le propriétaire)

Constat signalé par le propriétaire le 01/01/2027 : quand un doctorant dépose un document,
l'enseignant qui clique sur ce document voit une fenêtre (modale) qui « ne devait pas être un
modal » ; elle doit devenir un écran où l'enseignant rédige ses observations et/ou renvoie sa
réponse par message avec le document joint, pour que le doctorant réponde dans le fil.

| ID | Niveau | Constat | Preuve | État |
|---|---|---|---|---|
| F1 | Majeur | Le détail d'un document déposé par le doctorant s'ouvre dans une modale étroite (statut + versions + commentaires + formulaire empilés), sans URL propre : impossible de revenir dessus, de partager ou d'actualiser. Le travail de relecture (lire les versions, rédiger des observations) n'est pas un dialogue secondaire. | `src/features/encadrement/components/document-detail-dialog.tsx:70`, ouverture `documents-view.tsx:669-686`, clic `documents-view.tsx:217,562` | **Corrigé** — branche `fix/encadrement-document-ecran` (`ca86e2d`) : page dédiée `/enseignant/encadres/[id]/documents/[docId]`, la liste et le menu y naviguent. L'ancien fichier `document-detail-dialog.tsx` n'est plus référencé (suppression non effectuée : blocage du classificateur auto) |
| F2 | Majeur | Les observations de relecture de l'enseignant ne sont pas consultables par le doctorant : `getDocumentsViewEtudiant` transmet bien `commentaires` (`documents-service.ts:767-771` → `documentView`), mais la vue doctorant n'affiche que `statut_label` (`src/app/doctorant/ma-these/documents/documents-view.tsx:222`). La notification envoyée est tronquée à 120 caractères sans le texte complet (`documents-service.ts:489`). La boucle dépôt → observation → correction est ouverte. | `documents-view.tsx` (doctorant) : aucune occurrence de « commentaire » ; `documents-service.ts:489,767` | **Corrigé** — branche `fix/encadrement-document-ecran` : bloc dépliable « Observations de l'enseignant (N) » sur chaque document du doctorant |
| F3 | Majeur | Aucun chemin « répondre par message » depuis le document : ni l'écran enseignant ni la messagerie ne permettent de joindre le document d'encadrement (une pièce jointe n'est qu'un fichier téléversé, `messaging-service.ts:534`). Le doctorant ne peut pas répondre dans le fil avec le document en pièce jointe. | `api/client.ts:294` (`televerserFichier`), `mail-service.ts:658-669` | **Corrigé** — branche `fix/encadrement-document-ecran` : action « Écrire à … avec le document joint » (page nouveau message : paramètres `objet` et `document`, `pieceJointeDocument` crée la pièce de messagerie depuis la version courante) |
| F4 | Mineur | La validation d'un document (action sensible, réservée au directeur, `documents-service.ts:430-438`) se fait par un simple clic sur un bouton segmenté dans la modale, sans confirmation ni récapitulatif de ce que le doctorant recevra. | `document-detail-dialog.tsx:90-113` | **Corrigé** — branche `fix/encadrement-document-ecran` : bouton « Validé » réservé au directeur, confirmation explicite avant validation |
| F5 | Mineur | « Déposer une nouvelle version » depuis la modale de détail ferme celle-ci pour en ouvrir une autre : empilement de dialogues (« Fermer » puis « Déposer »), et l'utilisateur perd le contexte du document consulté. | `documents-view.tsx:675-683` | **Corrigé** — branche `fix/encadrement-document-ecran` : « Déposer une nouvelle version » se fait depuis l'écran du document, sans fermer puis rouvrir un dialogue |
### 2.4 Modularité

- `docs/ARCHITECTURE-MODULES.md` est contrôlé par `tests/frontieres-modules.test.ts`
  (verts). Dette restante documentée : services `src/lib/*` qui lisent la base
  (point P1.1). Rien de nouveau signalé à ce stade.
- La duplication `cleValide` (S2) est un exemple de logique transversale
  recopiée entre routes : d'autres cas sont à chercher.

## 3. Correctifs livrés (branches dédiées depuis `main`, aucune fusion)

| Branche | Contenu | Contrôles |
|---|---|---|
| `audit/docs-workflow-main` | README aligné sur le workflow et sur PostgreSQL | documentation seule |
| `fix/securite-notifications-idor` | S1 : `markAllReadAction` liée à la session, retour `{ success }`, 3 tests | `tsc`, build, 32 tests ciblés |
| `fix/central-key-timing` | S2 : module unique `src/lib/central/auth.ts`, 7 routes migrées, `server-only`, 5 tests | `tsc`, build, tests ciblés |
| `fix/password-async` | S3 : hachage scrypt asynchrone (connexion, service, synchronisation) | `tsc`, build, `password-async` (4), `auth-actions`, `lot-central` (19), `sync-db` (52) |
| `fix/debit-memoire-borne` | S4 : structures en mémoire bornées, `try/finally` | `tsc`, build, `memoire-bornee` (6) |
| `audit/harmonisation-docs` | Inventaire 81 routes, hypothèses de charge 20 000 étudiants, pool Prisma documenté | documentation seule |
| `ci/captures-playwright` | P4 : job CI `captures` exécute réellement Playwright | YAML validé ; poussé (`d608656`) |
| `test/matrice-responsive` | D3 : matrice responsive 17 tailles × 3 espaces, mouvement réduit, texte agrandi, tableau de couverture ; attente `networkidle` bornée à 3 s ; preuve du 01/01/2027 consignée | `tsc`, build, **53 tests Playwright exécutés et passés** (serveur local, Chromium) |
| `fix/connexion-limite-ip` | S5 (partiel) + S7 : limite par IP (20 échecs / 10 min), `randomInt` | `tsc`, build, 20 tests ciblés (3 nouveaux) |
| `audit/pagination` | P2 (début) : file sortante paginée par curseur (`listerPageSortante`), route `GET /api/v1/central/sortant` avec `limite`/`apres`, 400 explicites, OpenAPI, 4 tests base réelle | `tsc`, build, `pagination-file-sortante-db` + `sync-db` (56 tests) |
| `fix/notes-feuilles-n-plus-1` | P2 : `getFeuillesEnseignant` ne fait plus une requête complète par feuille ; un seul `groupBy` par évaluation, repli liste JSON legacy, 2 tests | `tsc`, build, 47 tests notes/sync |
| `fix/etudiants-colonnes-minimales` | P2 : listes notes, registre de surveillance, doctorant ne chargent plus `Student` en entier (`passwordHash` compris) mais un `select` d'identité, 1 test de régression | `tsc`, build, 49 tests liés |
| `fix/rejeu-evenements-borne` | P2 : `rejouerEnAttente` lit la file `en_attente` par pages de 200 (curseur `idEvenement`), à sémantique égale, 2 tests | `tsc`, build, 73 tests sync/lot-central |
| `fix/listes-messagerie-bornees` | P2 : `listConversations` (500 plus récentes) et `listInterlocuteurs` (500, tri par nom) plafonnées, 3 tests | `tsc`, build, 13 tests messagerie |
| `fix/mail-listes-bornees` | P2 : fils chargés (500 plus récents), annuaire enseignant (500 triés par nom), `fichierAccessible` ciblé sur les pièces jointes au lieu de charger tous les messages, 4 tests | `tsc`, build, 14 tests messagerie |
| `fix/encadrements-liste-n-plus-1` | P2 : `listEncadrements` compte les non-lus en un `groupBy` (plus une requête par conversation) et ne charge que l'identité de l'étudiant, 1 test | `tsc`, build, 13 tests encadrement |
| `fix/encadrement-etudiant-colonnes-minimales` | P2 : détail d'un encadrement, création/mise à jour de réunion, réponse de l'étudiant ne chargent plus `Student` en entier (`passwordHash` compris) mais nom/prénom (et identité + formation pour le détail), 3 tests statiques | `tsc`, build, 3 tests |
| `fix/gardes-session-pages` | S9 : test statique verrouillant les gardes de session — layout `(app)` (`requireStudent` + renvoi doctorant), pages enseignant (`requireTeacher`), pages doctorant via `DoctorantAppShell` (`forbidden` si non doctorant), changement de mot de passe via session courte, 6 tests | `tsc`, build, 6 tests |
| `fix/gardes-session-api` | S9 : test statique sur les 104 routes `src/app/api` — session ou clé centrale exigée (seule `v1/niveaux` publique), routes `v1/central` contrôlées via `cleValide`/`cleCentraleValide`, 105 tests | `tsc`, build, 105 tests |
| `audit/securite-proxy-doc` | S6 : note `docs/SECURITE-COOKIES-PROXY.md` et commentaire `COOKIE_SECURE` dans `.env.example` | documentation seule |
| `fix/p5-checklist-ue-overflow` | P5 : suppression de `tests/ui-overflow.test.ts` (200 `it.todo` jamais exécutés), note de renvoi vers la matrice Playwright | retrait de tests non exécutés ; documentation |
| `fix/annonce-urgente-par-lots` | P2 : `notifyUrgentAnnouncement` écrit les notifications par lots de 1 000 (`createManyAndReturn`, `skipDuplicates`) et n'incrémente que les compteurs réellement créés ; identifiants seuls (plus de `Student` entier) ; 2 tests | `tsc`, build, 9 tests annonces |
| `fix/prisma-pool-explicite` | P1 : options de pool et délais explicites (`src/lib/db-pool.ts`), surchargeables par `PRISMA_*`, 3 tests | `tsc`, build, 55 tests (`db-pool-url` + `sync-db` base réelle) |
| `fix/supprimer-action-notification-libre` | S8 : retrait de `createNotificationAction` (aucun appelant, permettait de créer ses propres notifications), 1 test | `tsc`, build, 11 tests actions |
| `fix/login-attempt-borne` | S5 : purge des lignes `LoginAttempt` expirées ou anciennes (identifiants inconnus), 2 tests | `tsc`, build, 12 tests (`login-attempt-borne` + `auth-actions`) |
| `fix/titres-pages-metadata` | UI / accessibilité (WCAG 2.4.2) : gabarit de titre dans le layout racine et titre propre pour les 80 pages (avant : un seul titre commun), 3 tests | `tsc`, build sur 81 pages, 3 tests |
| `fix/cibles-tactiles-44px` | UI : sous `@media (pointer: coarse)`, boutons et liens `h-8`/`h-9`/`!h-9` portés à 44 px de haut et carrés `w-8`/`w-9` à 44 px de large (rendu souris inchangé), 3 tests | `tsc`, build, 3 tests |
| `fix/zoom-mobile-acces` | UI / accessibilité : zoom mobile autorisé (retrait de `maximumScale: 1` et `userScalable: false` du viewport), 3 tests | `tsc`, build, 3 tests |
| `fix/mouvement-reduit` | UI : `prefers-reduced-motion` couvre les 3 animations restantes (menu des semaines, ligne déplacée, spinner de pièce jointe), 3 tests | `tsc`, build, 3 tests |
| `fix/dialogues-nom-accessible` | UI : 5 dialogues nommés (`aria-labelledby`), modale de pièce jointe fermée par Échap, 2 tests | `tsc`, build, 2 tests |
| `fix/refus-doctorant-explicite` | UI : refus `forbidden()` explicite sur 3 pages doctorant au lieu de blocs fallback vides, 2 tests | `tsc`, build, 2 tests |
| `fix/contraste-textes-secondaires` | UI : contraste AA des textes secondaires (`#6b7b8c`, `#68798b` -> `#5f7083`), 26 fichiers, 2 tests | `tsc`, build, 2 tests |
| `fix/focus-champs-messagerie` | UI : focus clavier visible sur les champs de messagerie (Cc/Cci, objet, éditeur), 2 tests | `tsc`, build, 2 tests |
| `fix/encadrement-document-ecran` | Parcours encadrement (F1-F5) : écran dédié du document (statut avec confirmation, versions, observations, réponse par message avec le document joint), observations visibles par le doctorant, 11 tests | `tsc`, build, 32 tests encadrement/documents |
| `fix/mouvement-reduit-toast-encadrement` | UI / accessibilité (D4) : le toast d'encadrement (`encadrementToastIn`) reste statique en `prefers-reduced-motion: reduce` (sans être masqué), 2 tests | `tsc`, build, 2 tests |
| `feat/lecteur-documents` | Lecteur de documents intégré aux trois espaces (PDF page par page via pdfjs-dist, image sur fond sombre, Word via conversion centrale ou carte explicite, texte/CSV/Markdown en lecture sûre, sans HTML/SVG vivant, `nosniff`) ; lecteur exposé depuis la messagerie (`/enseignant/messages/lecteur/[fichierId]`, `/doctorant/messages/lecteur/[fichierId]`) et les documents étudiant (`/documents/lecteur/[id]`) ; demande de conversion centrale `docs/DEMANDE-CONVERSION-PDF-CENTRAL.md` ; captures 375/430/768/1456 px (`docs/CAPTURES-LECTEUR.md`, `scripts/captures-lecteur.mjs`) ; 3 fichiers de tests (`lecteur-domaine`, `lecteur-service`, `lecteur-integration`) | `tsc`, build, tests lecteur, captures sans débordement |
| `audit/messagerie-2027-01` | Audit de la messagerie des trois espaces avec preuves (constats M1-M7 : chargement complet des fils, pagination et recherche inexploitées, échecs silencieux, compteur non lu approximatif, option d'envoi programmé visible en doctorant, routes héritées) ; rapport `docs/AUDIT-MESSAGERIE-2027-01.md` | documentation seule (lectures de code et recherches reproductibles, aucune mesure de charge affirmée) |
| `fix/messagerie-actions-echecs` | Messagerie L1 (M4) : les actions de fil, de liste et de corbeille vérifient `res.ok` et affichent le message d'erreur au lieu de MASQUER l'échec ; échecs comptés dans les suppressions groupées et la vidage de corbeille ; `tests/messagerie-actions-echecs.test.ts` (10 tests) | `tsc`, build, 33 tests messagerie/frontières |
| `fix/messagerie-pagination-recherche` | Messagerie L2 (M2+M3) : recherche `q` transmise côté serveur par les pages, nouvelle route `GET /api/v1/messages/correspondants/[id]/messages`, boutons « Afficher plus de messages » / « Afficher plus de correspondants » branchés sur `pagination.suivant` ; `tests/messagerie-pagination-recherche.test.ts` (16 tests) | `tsc`, build, 39 tests messagerie/frontières |
| `fix/messagerie-charge-ciblee` | Messagerie L3 (M1) : requêtes ciblées pour la liste (filtre par correspondant), les compteurs de dossiers (`select` allégé, sans corps ni identités) et la position de fil (`SELECT_CONV_POSITION`, sans pièces jointes) ; `tests/messagerie-charge-ciblee.test.ts` (4 tests) | `tsc`, build, 36 tests messagerie/frontières/parcours |
| `fix/messagerie-non-lu-exact` | Messagerie L4 (M5) : « Marquer comme non lu » recharge le fil pour afficher le compteur exact ; `tests/messagerie-non-lu-exact.test.ts` (3 tests) | `tsc`, build, 26 tests messagerie/frontières |
| `fix/messagerie-envoi-programme` | Messagerie L5 (M6) : option « Programmer l'envoi » masquée côté doctorant (prop `envoiProgramme`, activée uniquement par les pages enseignant) ; `tests/messagerie-envoi-programme.test.ts` (7 tests) | `tsc`, build, 30 tests messagerie/frontières |
| `fix/messagerie-routes-heritees` | Messagerie L6 (M7) : retrait des routes héritées `/api/v1/conversations` non-flux et du code mort associé dans `messaging-service.ts`, flux SSE `/api/v1/conversations/flux` conservé, ligne messagerie de `docs/INTEGRATION-CENTRALE.md` alignée ; `tests/messagerie-routes-heritees.test.ts` (7 tests) | `tsc`, build, 39 tests messagerie/frontières/parcours |
| `audit/ecrans-2027-01` | Audit des écrans des trois espaces hors messagerie avec preuves (constats E1-E4 : dialogues sans Échap / modale sans nom, statistiques de cours en échec silencieux, rafraîchissement documents silencieux, marquage « lu » sans retour d'échec) ; rapport `docs/AUDIT-ECRANS-2027-01.md` | documentation seule |
| `fix/dialogues-echap-restants` | Écrans E-L1 (E1) : Échap ferme la confirmation d'abandon du formulaire de réunion et la modale « Tout télécharger » ; modale nommée (`aria-labelledby`) ; `tests/dialogues-echap-restants.test.ts` (4 tests) | `tsc`, build, 16 tests dialogues/messagerie/frontières |
| `fix/notes-stats-echec-visible` | Écrans E-L2 (E2) : échec du chargement des statistiques de cours signalé dans la fiche (`role="alert"`, « Impossible de charger les statistiques. Réessayez. ») dans les deux vues de notes ; `tests/notes-stats-echec-visible.test.ts` (8 tests) | `tsc`, build, 20 tests notes/frontières/gardes |
| `fix/documents-rafraichir-echec` | Écrans E-L3 (E3) : échec du rafraîchissement du dossier documents (doctorant) signalé (`role="alert"`) avec bouton « Réessayer » au lieu d'une liste périmée silencieuse ; `tests/documents-rafraichir-echec.test.ts` (3 tests) | `tsc`, build, 16 tests documents/messagerie/frontières |
| `fix/marques-lu-echec-visible` | Écrans E-L4 (E4) : le marquage « lu » des annonces signale son échec par un toast (helper `marquerLue`, « Tout marquer comme lu » compris) ; côté notifications, l'échec rétablit l'état non lu et le compteur et affiche une alerte `role="alert"` ; `tests/marques-lu-echec-visible.test.ts` (4 tests) | `tsc`, build, 16 tests annonces/notifications/frontières |
| `audit/code-mort-2027-01` | Audit du code mort (modules sans appelant) avec méthode reproductible : C1 `domain/messagerie.ts`, C2 `lib/central/configuration.ts` sans appelant ; C3 `lib/central/relais.ts` utilisé seulement par des tests (conservé) ; rapport `docs/AUDIT-CODE-MORT-2027-01.md` | documentation seule |
| `fix/code-mort-modules` (poussée) | Code mort C-L1 (C1+C2) : suppressions de `src/features/encadrement/domain/messagerie.ts` et `src/lib/central/configuration.ts` effectuées (commit `69b2c8c`, test `f12d6d7`) ; `tests/code-mort-modules.test.ts` (4 tests) | `tsc`, build, 4 tests |
| `audit/entetes-securite-2027-01` | Audit des en-têtes de sécurité HTTP : H1 aucun en-tête global dans `next.config.ts` (`nosniff` seulement sur les fichiers) ; rapport `docs/AUDIT-ENTETES-SECURITE-2027-01.md` | documentation seule |
| `fix/entetes-securite-globaux` | Sécurité H-L1 (H1) : `headers()` sur `/:path*` (`nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`), HSTS en production uniquement, pas de CSP dans ce lot ; `tests/entetes-securite-globaux.test.ts` (4 tests) | `tsc`, build, 4 tests |
| `integration/documents-lecteur-2027-01` | Intégration (sans fusion dans `main`) des branches `feat/lecteur-documents`, `fix/encadrement-document-ecran` et `fix/hydratation-champs-extension` : le lecteur et l'écran dédié de document d'encadrement (sans la modale « manuscrit, version de travail ») sont servis ensemble pour la recette | `tsc` 0, 39 tests lecteur/encadrement/hydratation, build OK, serveur de dev rechargé |
| `feat/lecteur-documents-encadrement` (`c973aeb`, depuis la branche d'intégration) | Lecteur pour les documents d'encadrement : service `lecteurDocumentsEncadrementEnseignant` (documents du dossier, version demandée `?v=` ou courante, route `/api/v1/documents/[docId]/versions/[n]/fichier`) et `lecteurDocumentsEncadrementEtudiant` (documents de thèse, route `/api/doctorant/encadrement/documents/[docId]/fichier`), sans copie ni conversion ; pages `/enseignant/encadres/[id]/documents/lecteur/[docId]` et `/doctorant/ma-these/documents/lecteur/[docId]` ; écran de détail enseignant : bouton « Ouvrir dans le lecteur » et lien « Ouvrir » par version ; liste doctorant : nom du fichier cliquable, bouton « Ouvrir », entrée de menu « Ouvrir » ; `tests/lecteur-encadrement.test.ts` (8 tests) | 8/8 puis 47 tests lecteur/encadrement/hydratation, `tsc` 0, build OK |
| `fix/hydratation-champs-extension` | Connexion : `suppressHydrationWarning` sur les champs identifiant, mot de passe et « se souvenir » (l'extension Grammarly injecte `__gcruniqueid` avant l'hydratation, ce qui déclenchait l'avertissement React affiché par l'indicateur de dev Next.js) ; `tests/hydratation-champs-extension.test.ts` (4 tests) | `tsc`, build, 4 tests |

## 4. Travaux suivants (ordre prévu)

0. ~~Audit de la messagerie et correctifs L1-L6~~ (fait, `audit/messagerie-2027-01`, `docs/AUDIT-MESSAGERIE-2027-01.md`). ~~Extension de l'audit aux autres écrans~~ (fait, `audit/ecrans-2027-01`, `docs/AUDIT-ECRANS-2027-01.md`, lots E-L1 à E-L3 livrés). Tous les constats E1-E4 sont corrigés (E-L1 à E-L4). Audits complémentaires : code mort (`docs/AUDIT-CODE-MORT-2027-01.md`, C-L1 corrigé, `69b2c8c`) et en-têtes de sécurité (`docs/AUDIT-ENTETES-SECURITE-2027-01.md`, H-L1 livré). Lecteur de documents : documents d'encadrement (enseignant et doctorant) ouverts dans le lecteur sur `feat/lecteur-documents-encadrement` (intégré à `integration/documents-lecteur-2027-01`, en attente de fusion dans `main`).

1. ~~S2~~ (terminé, `fix/central-key-timing`), ~~S3~~ (`fix/password-async`),
   ~~S4~~ (`fix/debit-memoire-borne`).
2. S5 : limite de débit par IP et globale sur la connexion ; S6 : confiance
   au proxy documentée ; S7 : `randomInt` pour séries et références.
3. P1 : réglage du pool Prisma selon la mesure ; P2 : inventaire et
   pagination des listes (123 `findMany`).
4. ~~Responsive : exécuter la matrice et renseigner la couverture~~ (fait le
   01/01/2027, `b928d39`, 53 tests passés, 0 débordement). Reste : rejouer la
   matrice sur le jeu UAM complet (enseignant et doctorant avec données), puis
   intégrer pages partagées et écrans de détail.
5. Charge : scénarios 20 000 étudiants, mesures réelles consignées dans
   `docs/CHARGE-HYPOTHESES.md`.
6. CI : ~~pousser `ci/captures-playwright`~~ (fait) ; retirer ou convertir les
   200 `it.todo` de `tests/ui-overflow.test.ts`.
7. Ouvrir les pull requests vers `harmonisation` après relecture ; aucune
   fusion sur `main` sans accord.

