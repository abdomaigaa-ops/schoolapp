# Audit de la messagerie — janvier 2027

État : **constats livrés**, corrections livrées par lots L1 à L6 sur branches dédiées (chacune cite sa branche et son commit ; aucune n'est fusionnée dans `main` sans accord).
Toutes les références `fichier:ligne` sont prises sur `main` = `e68687e`.
Aucune mesure de charge n'est affirmée : seules les lectures de code et des
recherches reproductibles (commandes citées) fondent ce rapport.

## 1. Périmètre

- Espaces qui portent la messagerie : **enseignant** (`src/app/enseignant/messages/*`)
  et **doctorant** (`src/app/doctorant/messages/*`). L'espace étudiant `(app)` n'a
  pas de route messagerie (`ls "src/app/(app)"` : aucune entrée `messages`) ; la
  messagerie de l'étudiant est celle de l'espace doctorant.
- Écrans et composants :
  - `src/features/encadrement/components/mail-correspondents-screen.tsx` — liste des correspondants / dossier (S6)
  - `src/features/encadrement/components/mail-threads-screen.tsx` — messages échangés avec un correspondant
  - `src/features/encadrement/components/mail-thread-screen.tsx` — lecture d'un fil
  - `src/features/encadrement/components/mail-composer.tsx` — rédaction, réponse, transfert, brouillons, pièces jointes, envoi programmé
  - `src/features/encadrement/components/mail-drafts-screen.tsx` — brouillons
  - `src/features/encadrement/components/mail-folders-screen.tsx`, `mail-folder-nav.tsx` — dossiers, recherche, navigation
- Services : `src/features/encadrement/server/mail-service.ts` (2204 lignes),
  `src/features/encadrement/server/messaging-service.ts`, `client.ts`, `http.ts`, `auth-route.ts`.
- Routes API : `src/app/api/v1/messages/*`, `src/app/api/v1/conversations/*`,
  `src/app/api/v1/fichiers/*`.
- Pièces jointes : upload `messaging-service.ts`, téléchargement
  `src/app/api/v1/fichiers/[id]/contenu/route.ts`, ouverture dans le lecteur
  intégré (branche `feat/lecteur-documents`, commits `c801a0a` et `404e797`).

## 2. Constats

Niveaux : **majeur** (risque réel ou cible non tenue), **mineur** (qualité, dette).

### M1 — Majeur — Charge : toutes les conversations et tous les messages chargés en mémoire

- `chargerFilsActeur` (`mail-service.ts:1159-1181`) exécute
  `db.conversation.findMany({ where, include: INCLUDE_FIL, orderBy })` avec
  `INCLUDE_FIL` = **tous les messages** de chaque conversation (`mail-service.ts:198-201`),
  puis filtre et trie en mémoire (`:1171-1180`).
- Appelé par `listThreads` (`:1183`, `:1191`), `listMessagesCorrespondant`
  (`:1238`, `:1243`), `listCorrespondants` (`:1300`, `:1305`), `getThread`
  (calcul de position, `:1433-1435`).
- `getDossiers` (`:1471-1479`) recharge lui aussi **toutes** les conversations avec
  tous les messages pour compter les dossiers.
- `fichierAccessible` (`:2187-2203`) charge toutes les conversations de l'acteur
  avec toutes les pièces jointes de tous les messages à chaque vérification d'accès.
- La pagination est appliquée **après** le chargement complet (`:1282-1284`).
- Corrections déjà poussées mais **non fusionnées** : branche `fix/mail-listes-bornees`
  (`5259b49` : `chargerFilsActeur` borné à 500 fils, `fichierAccessible` ciblé par
  contenance) et branche `fix/listes-messagerie-bornees` (`ed0f522` : plafond de
  `listConversations` / `listInterlocuteurs` dans `messaging-service.ts`).
  Restent sans correctif : `getDossiers`, `listMessagesCorrespondant`,
  `listCorrespondants`, le calcul de position de `getThread`.
- Écran concerné : toutes les listes (S6) et le fil (compteurs, position).

### M2 — Majeur — `pagination.suivant` jamais exploité : au-delà du plafond serveur, l'historique est inaccessible

- Le serveur borne : fils 30 par défaut / 100 max (`mail-service.ts:1190`),
  messages d'un correspondant 200 / 500 max (`:1282`), correspondants 100 / 200 max
  (`:1342`), et calcule `pagination: { total, suivant }` (`:1283-1284`, `:1294-1295`).
- L'écran des messages n'utilise pas `list.pagination` : il affiche 5 lignes
  (`mail-threads-screen.tsx:76` `LIMITE_LISTE = 5`, `:92` `slice(0, LIMITE_LISTE)`,
  `:375` « Afficher plus ») sur le premier lots déjà reçu ; `grep -rn "suivant"
  src/features/encadrement/components/mail-*.tsx` ne renvoie que `thread.suivant`
  (navigation entre fils, `mail-thread-screen.tsx:290`), aucun usage de
  `pagination.suivant`.
- Conséquence : au-delà de 500 messages avec un correspondant, ou de 200
  correspondants, les lignes plus anciennes sont inatteignables ; « Afficher plus »
  ne prolonge que le lot local.

### M3 — Majeur — Recherche limitée au lot déjà chargé

- Les pages lisent `q` (`enseignant/messages/[dossier]/[correspondantId]/page.tsx:36`,
  `doctorant/.../[correspondantId]/page.tsx:34`, `[dossier]/page.tsx:47` etc.) mais
  ne le transmettent **pas** aux listes :
  - `enseignant/messages/[dossier]/[correspondantId]/page.tsx:39` et `:41`
    (`listMessagesCorrespondant`, `listCorrespondants` sans `q`) ;
  - `doctorant/messages/[dossier]/[correspondantId]/page.tsx:37` et `:39` ;
  - `enseignant/messages/[dossier]/page.tsx:62` ; `doctorant/messages/[dossier]/page.tsx:36`.
- `q` n'arrive aux écrans que comme `initialSearch` (`[correspondantId]/page.tsx:73`
  enseignant, `:62` doctorant ; `[dossier]/page.tsx:77` et `:87` enseignant,
  `:49` et `:60` doctorant) et le filtrage est fait côté client sur le lot reçu :
  `mail-threads-screen.tsx:82-88` (`messagesFiltres` sur `list.donnees`),
  `mail-correspondents-screen.tsx:70-77` (`correspondantsFiltres`).
- Le serveur sait filtrer sur `q` (`filCorrespond`, `mail-service.ts:414`, `:407`) ;
  seul `getThread` reçoit `q` (page fil enseignant, options `:38`).
- Conséquence : une recherche ne trouve que ce qui est dans les 200/100 premiers
  éléments chargés.

### M4 — Majeur — Échecs silencieux des actions de messagerie

- `appelApi` (`src/features/encadrement/api/client.ts:39-74`) **ne lève jamais** :
  tout échec HTTP ou réseau renvoie `{ ok: false, status, message }`.
- Les écrans suivants `await api.actionFil(...)` sans vérifier `res.ok`, dans un
  `try/catch` qui ne se déclenche donc jamais ; la navigation ou le message de
  succès s'affichent malgré l'échec :
  - `mail-thread-screen.tsx` : `archiver` (`:234`), `corbeille` (`:244`),
    `restaurer` (`:254`), `marquerNonLu` (`:265`), `supprimerDefinitif` (`:277`) ;
  - `mail-threads-screen.tsx` : `supprimerFilDefinitif` (`:130`), donc aussi
    `supprimerSelection` (`:136-148`) et `viderCorbeille` (`:150-160`) ;
  - `mail-correspondents-screen.tsx` : `viderCorbeille` (`:95-117`), boucle
    `actionFil` avec `catch` vide (`:103-107`).
- Contraste : `toggleSuivi` vérifie `res.ok` (`mail-threads-screen.tsx:112-113`,
  `mail-thread-screen.tsx:225-226`) ; `mail-composer.tsx` vérifie `res.ok` à
  l'envoi (`:331`, `:383`) et `mail-drafts-screen.tsx:138-139`, `:174-175`, `:223-225`.

### M5 — Mineur — Compteur « non lu » approximatif après « Marquer comme non lu »

- `mail-thread-screen.tsx:266` fixe `non_lus: Math.max(t.messages.length, 1)`
  alors que le serveur ne remet en non lu que **le dernier message** du
  correspondant (`mail-service.ts:1590-1594`). L'affichage local diverge tant que
  le fil n'est pas rechargé.

### M6 — Mineur — « Programmer l'envoi » proposé dans l'espace doctorant, refusé en 401

- Le composeur est partagé enseignant/doctorant (`doctorant/messages/nouveau/page.tsx:60`,
  `doctorant/messages/fil/[filId]/repondre/page.tsx`) et rend le menu
  « Programmer l'envoi » sans condition de rôle (`mail-composer.tsx:740`), le
  bouton chevron (`:896-908`) et la boîte de dialogue (`:989`).
- Or `POST /api/v1/messages/envois-programmes` passe par `enseignantConnecte()`
  (`src/app/api/v1/messages/envois-programmes/route.ts:10`), qui lève
  `401 NON_AUTHENTIFIE` « Session expirée. Reconnectez-vous. »
  (`auth-route.ts:5-8`) pour un compte étudiant. Le doctorant voit donc une action
  qui échoue avec un message trompeur.

### M7 — Mineur — Routes héritées et code mort

- `/api/v1/conversations` (GET/POST, `route.ts`), `[id]/route.ts`, `[id]/lu/route.ts`,
  `[id]/messages/route.ts` : aucun appelant dans l'interface ni test
  (`grep -rn "api/v1/conversations" src tests` ne renvoie que
  `src/app/enseignant/teacher-live-bridge.tsx:14` pour `/api/v1/conversations/flux`).
  Ces routes restent authentifiées par `acteurConnecte`, donc sans faille connue,
  mais elles doublonnent l'API `/api/v1/messages/*` réellement utilisée.
  `docs/INTEGRATION-CENTRALE.md:294` les cite encore (`/messages…`, `/conversations…`).
- `/api/v1/fichiers/[id]/cloud` : toujours `501 DRIVE_NON_CONFIGURE`
  (`cloud/route.ts:18`), couvert par `tests/cloud-route-disabled.test.ts`.
  Aucun lien d'interface vers Drive/cloud n'a été trouvé (`grep` dans `src`).

## 3. Points vérifiés conformes

| Point | Preuve |
|---|---|
| Authentification de toutes les routes de messagerie | `acteurConnecte` / `enseignantConnecte` (`auth-route.ts:5-15`), utilisé dans `api/v1/messages/*`, `api/v1/conversations/*`, `api/v1/fichiers/*` |
| Propriété d'un fil avant action | `chargerConv` (`mail-service.ts:1370`), 404 `FIL_INTROUVABLE`, 403 `ACCES_REFUSE` |
| Accès aux pièces jointes | `fichierAccessible` (`mail-service.ts:2187`) ; route contenu 404 / 403 / 503 `COPIE_ABSENTE`, `nosniff` conservé |
| Contenu HTML du fil | `sanitizeHtml` avant `dangerouslySetInnerHTML` (`mail-thread-screen.tsx:602-604`, `domain/sanitize.ts`) |
| Upload | 10 Mo max (`messaging-service.ts:538-539`), type refusé 415 (`:541-542`) |
| Débit d'envoi | `verifierDebit` (`mail-service.ts:1102-1109`), 429 `TROP_DE_MESSAGES` |
| Notifications | `dedupeKey: message:<id>` (`mail-service.ts:1755`, `:1827`, `:1964`, `:1974`) ; liens normalisés (`src/lib/notifications.ts`) ; espace doctorant (`notifications-view.tsx:140-147`) |
| Brouillons | portée `etudiant:<id>` / enseignant (`scopeBrouillon`), vérification `res.ok` (`mail-drafts-screen.tsx:138-139`, `:174-175`, `:223-225`) |
| États vides | « Aucun message avec ce correspondant. » / « Aucun message ne correspond à votre recherche. » (`mail-threads-screen.tsx:285-288`), « Aucun correspondant… » / « Aucun message dans ce dossier. » (`mail-correspondents-screen.tsx:251`), brouillons (`:219`) |
| Pièces jointes dans le lecteur intégré | carte pièce jointe → `${basePath}/lecteur/<id>` (`mail-thread-screen.tsx`), téléchargement unitaire et « Tout télécharger » conservés ; lecteur dans les trois espaces (`feat/lecteur-documents`) |

## 4. Lots de correction (à remplir au fur et à mesure)

| Lot | Constat | Branche | État |
|---|---|---|---|
| L1 | M4 — vérifier `res.ok` dans les actions de fil, liste et corbeille | `fix/messagerie-actions-echecs` (`48eb65c`) | **Corrigé** — `mail-thread-screen.tsx` (`archiver`, `corbeille`, `restaurer`, `marquerNonLu`, `supprimerDefinitif`), `mail-threads-screen.tsx` (`supprimerFilDefinitif` retourne un booléen, échecs comptés dans `supprimerSelection` / `viderCorbeille`), `mail-correspondents-screen.tsx` (`viderCorbeille` : `r.ok` contrôlé, `actionFil` contrôlé, message `role="alert"`) ; `tests/messagerie-actions-echecs.test.ts` (10 tests) ; tsc, 33 tests messagerie/frontières et `next build` verts |
| L2 | M2 + M3 — pagination serveur et recherche `q` transmises aux listes | `fix/messagerie-pagination-recherche` (`4c3489d`) | **Corrigé** — les 6 pages enseignant/doctorant transmettent `q` à `listMessagesCorrespondant` / `listCorrespondants` ; route `GET /api/v1/messages/correspondants/[id]/messages` (`acteurConnecte`) + client `messagesCorrespondant` (curseur, q) ; `mail-threads-screen.tsx` charge la suite via `pagination.suivant` (« Afficher plus de messages ») et ne refiltre plus localement quand `list.q` vient du serveur ; `mail-correspondents-screen.tsx` reçoit `pagination`, charge la suite via `api.correspondants` (curseur), affiche le total réel et signale l'échec ; `tests/messagerie-pagination-recherche.test.ts` (16 tests) ; tsc, 39 tests messagerie/frontières et `next build` verts |
| L3 | M1 — charger uniquement le nécessaire (dossiers, messages d'un correspondant, position de fil) | `fix/messagerie-charge-ciblee` (`3ff4c6a`) | **Corrigé (partiel)** — `whereFilsActeur` restreint `chargerFilsActeur` au correspondant demandé (administration / encadré par `studentId` / enseignant par `teacherId`) ; `getDossiers` lit un `select` allégé (`SELECT_CONV_COMPTEURS`) sans corps ni identités ; `getThread` calcule la position via `chargerPositionActeur` (`SELECT_CONV_POSITION`, sans pièces jointes). `listCorrespondants` charge toujours toutes les conversations de l'acteur (nécessaire au regroupement) et `listThreads`/`listMessagesCorrespondant` chargent encore tous les messages du correspondant ; `fichierAccessible` traité sur la branche `fix/mail-listes-bornees` (`5259b49`, non fusionnée). `tests/messagerie-charge-ciblee.test.ts` (4 tests) ; tsc, 36 tests messagerie/frontières et `next build` verts |
| L4 | M5 — compteur non lu exact après « Marquer comme non lu » | `fix/messagerie-non-lu-exact` (`fad3b6b`) | **Corrigé** — `marquerNonLu` (`mail-thread-screen.tsx`) vérifie `res.ok`, recharge le fil via `api.fil(thread.id, paramsActuels)` puis `setThread(r.data)` avant le toast ; `tests/messagerie-non-lu-exact.test.ts` (3 tests) ; tsc, 26 tests messagerie/frontières et `next build` verts |
| L5 | M6 — masquer « Programmer l'envoi » en doctorant | `fix/messagerie-envoi-programme` (`9166577`) | **Corrigé** — `mail-composer.tsx` : prop `envoiProgramme` (défaut `false`) ; l'entrée de menu « Programmer l'envoi », le chevron `mailSendCaret` et la boîte de dialogue sont rendus uniquement si `envoiProgramme` ; les deux pages enseignant (`enseignant/messages/nouveau`, `enseignant/messages/fil/[filId]/repondre`) activent `envoiProgramme` ; les pages doctorant ne le transmettent pas, l'option disparaît (l'API `POST /api/v1/messages/envois-programmes` reste réservée à l'enseignant) ; `tests/messagerie-envoi-programme.test.ts` (7 tests) ; tsc, 30 tests messagerie/frontières et `next build` verts |
| L6 | M7 — routes héritées `/api/v1/conversations` non-flux et référence documentaire | `fix/messagerie-routes-heritees` (`dc9726e`) | **Corrigé** — suppression de `GET/POST /api/v1/conversations`, `/api/v1/conversations/[id]`, `/[id]/lu`, `/[id]/messages` (aucun appelant : l'application utilise `/api/v1/messages…`) ; le flux SSE `/api/v1/conversations/flux` est conservé (pont `teacher-live-bridge.tsx:14`) ; `messaging-service.ts` réduit à `getUnreadCounter`, `uploadFichier` et `canauxActeur` (fonctions héritées et helpers associés retirés : `listConversations`, `getConversation`, `sendMessage`, `markConversationRead`, `createOrGetConversation`, `listInterlocuteurs`) ; `docs/INTEGRATION-CENTRALE.md:294` cite désormais `/messages…` et `/conversations/flux` (SSE) ; `tests/messagerie-routes-heritees.test.ts` (7 tests) ; tsc, 39 tests messagerie/frontières/parcours et `next build` verts |
