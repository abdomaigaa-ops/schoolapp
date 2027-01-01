# Audit des écrans des trois espaces (hors messagerie) — janvier 2027

État : **constats livrés**, lots E-L1 à E-L4 corrigés sur branches dédiées
(aucune fusion dans `main` sans accord).
Toutes les références `fichier:ligne` sont prises sur `main` = `e68687e`.
Aucune mesure de charge n'est affirmée : seules les lectures de code et des
recherches reproductibles (commandes citées) fondent ce rapport.
La messagerie a fait l'objet d'un audit séparé : `docs/AUDIT-MESSAGERIE-2027-01.md`.

## 1. Périmètre

Écrans des trois espaces en dehors de la messagerie :

- **Étudiant `(app)`** (17 pages) : tableau de bord, notes, absences, emploi
  du temps, documents, annonces, notifications, support de cours, choix de
  filière, profil, sanctions, etc.
- **Enseignant** (31 pages) : tableau de bord, enseignements, notes (feuilles,
  imports), emploi du temps, appel, encadrement, surveillances, annonces,
  notifications, support de cours, etc.
- **Doctorant** (28 pages) : tableau de bord, ma thèse (documents, versions),
  notes, emploi du temps, appel, signalements, encadrement, annonces,
  notifications, support de cours, etc.

Méthode : lecture des fichiers clients (`"use client"`, 58 fichiers), des
actions serveur (`src/app/actions.ts`, `actions-lmd.ts`, `enseignant/actions.ts`,
`doctorant/actions.ts`, `enseignant/notes/actions.ts`,
`enseignant/surveillances/actions.ts`, `choix-filiere/server/actions.ts`) et
des services serveur. Recherches reproductibles :

- `grep -rn "student: true\b" src` → 9 occurrences (dont `src/lib/session.ts:52`, légitime : session) ;
- `grep -rnE "<button" src/app src/features --include=*.tsx` : aucun bouton
  réduit à une icône sans nom accessible (recherche par script sur chaque
  élément `<button>…</button>`) ;
- inventaire `role="dialog"` : 16 fichiers, 15 avec nom accessible et
  fermeture par Échap, 2 sans Échap (voir E1) ;
- `grep -rn "!res.success\|!r.success\|!result.success" src/app src/features --include=*.tsx` → 4 occurrences, dont 2 en échec silencieux (voir E2).

## 2. Constats

### E1 — Mineur — Dialogues sans fermeture par Échap, et une modale sans nom

- `src/features/encadrement/components/reunion-form.tsx:396-404` : la
  confirmation « Abandonner la saisie ? » (`role="dialog"`,
  `aria-modal="true"`, `aria-labelledby="reunion-leave-title"`) ne se ferme
  pas avec Échap (aucun écouteur `keydown` dans le fichier ; seuls le clic
  sur le fond et les boutons la ferment).
- `src/features/encadrement/components/mail-thread-screen.tsx:645` : la
  modale « Tout télécharger » (`role="dialog"`, `aria-modal="true"`) n'a ni
  `aria-labelledby` ni `aria-label` (nom accessible absent) et le fichier n'a
  aucun écouteur Échap, contrairement aux 14 autres dialogues nommés
  (`fix/dialogues-nom-accessible`).

Conséquence : un utilisateur clavier ne peut pas fermer ces dialogues avec
Échap ; un lecteur d'écran annonce seulement « dialogue » pour la modale de
pièces jointes.

### E2 — Mineur — Statistiques de cours : échec silencieux

- `src/app/(app)/notes/notes-view.tsx:66-76` et
  `src/app/(app)/notes/notes-modules-view.tsx:137-147` : au clic sur une note,
  `courseStatsAction(year, semester, code)` est appelé ; si l'appel échoue
  (`!res.success`), le code fait `return` sans message. Le chargement se
  termine (`setLoading(false)` dans `finally`) et la fiche reste vide, sans
  explication ni possibilité de réessayer explicitement (le cache
  `statsByCourse` n'est pas rempli, donc un nouveau clic relance l'appel, mais
  rien ne le signale).

Conséquence : en cas d'erreur serveur ou réseau, l'étudiant voit une fiche
vide et ne sait pas que le chargement a échoué.

### E3 — Mineur — Rafraîchissement silencieux du dossier documents (doctorant)

- `src/app/doctorant/ma-these/documents/documents-view.tsx:459-463` :
  `rafraichir` fait `if (res.ok) setData(...)` sans branche d'échec. Après
  une création/renommage/suppression réussie, si le rechargement échoue, la
  liste affichée reste périmée sans aucun message.

### E4 — Mineur — Marquage « lu » sans retour en cas d'échec (annonces, notifications)

- `src/app/(app)/annonces/annonces-view.tsx:142` (`void
  markAnnouncementReadAction(firstUrgent.id)`), `:288-289` (`void
  markReadAction(a.id)` / `void markAnnouncementReadAction(a.id)`) : l'échec
  n'est jamais signalé.
- `src/app/(app)/notifications/notifications-view.tsx:286-290` :
  `markNotificationReadAction(n.id).then(...)` ne traite que le succès.

Conséquence : sans perte de données, l'état « lu » peut ne pas être
enregistré sans que l'utilisateur le sache (le compteur reste alors
inchangé au prochain chargement). Sévérité mineure.

### Points vérifiés conformes

| Point | Preuves |
|---|---|
| Erreurs des actions affichées | `absences-view.tsx:297`, `absences-lmd-view.tsx:266-277`, `documents-view.tsx:135-143` (étudiant), `documents-view.tsx` doctorant (`callApi` 25-44, branches `res.ok` / 401 / 404), `course-view.tsx` (`callApi` 30-60, branches 404/401/409) |
| Boutons icône nommés | aucune occurrence sans `aria-label`/`aria-labelledby`/`title` (script sur les 58 composants clients) |
| Dialogues | 16 fichiers `role="dialog"` ; 15 nommés + Échap ; exceptions en E1 |
| Zoom, cibles tactiles, mouvement réduit, contraste | couverts par les lots antérieurs (`fix/zoom-mobile-acces`, `fix/cibles-tactiles-44px`, `fix/mouvement-reduit`, `fix/contraste-textes-secondaires`) |
| Titres de pages | gabarit racine + titre par page (`fix/titres-pages-metadata`) |
| Colonnes sensibles (`Student` entier) | occurrences restantes déjà traitées par des branches non fusionnées : `fix/etudiants-colonnes-minimales` (`central-client.ts`, `notes-service.ts`, `registre.ts`), `fix/encadrement-etudiant-colonnes-minimales` et `fix/encadrements-liste-n-plus-1` (`encadrement-service.ts`), `fix/annonce-urgente-par-lots` (`announcements.ts`) ; `src/lib/session.ts:52` est légitime |

## 3. Lots de correction

| Lot | Constat | Branche | État |
|---|---|---|---|
| E-L1 | E1 — Échap et nom accessible sur les dialogues restants | `fix/dialogues-echap-restants` (`ea3e909`) | **Corrigé** — `reunion-form.tsx` : écouteur `keydown` actif uniquement quand `confirmLeave` est vrai, Échap ferme la confirmation ; `mail-thread-screen.tsx` : Échap ferme la modale « Tout télécharger » (`modalToutTelecharger`), la modale porte `aria-labelledby="mail-tout-telecharger-titre"` vers son titre ; `tests/dialogues-echap-restants.test.ts` (4 tests) ; tsc, 16 tests dialogues/messagerie/frontières et `next build` verts |
| E-L2 | E2 — signaler l'échec du chargement des statistiques de cours | `fix/notes-stats-echec-visible` (`b575101`) | **Corrigé** — `notes-view.tsx` et `notes-modules-view.tsx` : état `statsErreur` remis à zéro avant chaque chargement, l'échec de `courseStatsAction` affiche « Impossible de charger les statistiques. Réessayez. » dans la fiche (`role="alert"`) au lieu d'une fiche vide ; `tests/notes-stats-echec-visible.test.ts` (8 tests) ; tsc, 20 tests notes/frontières/gardes et `next build` verts |
| E-L3 | E3 — signaler l'échec du rafraîchissement du dossier documents (doctorant) | `fix/documents-rafraichir-echec` (`abcc6ce`) | **Corrigé** — `documents-view.tsx` (doctorant) : état `erreurRafraichir`, `rafraichir` distingue succès (`setData` + efface l'erreur) et échec (`setErreurRafraichir(res.message || "Impossible d'actualiser la liste des documents. Réessayez.")`) ; message affiché avec `role="alert"` et bouton « Réessayer » ; `tests/documents-rafraichir-echec.test.ts` (3 tests) ; tsc, 16 tests documents/messagerie/frontières et `next build` verts |
| E-L4 | E4 — marquage « lu » sans retour d'échec (annonces, notifications) | `fix/marques-lu-echec-visible` (`1281033`) | **Corrigé** — `annonces-view.tsx` : helper `marquerLue` (`then`/`catch` → toast « L'annonce n'a pas pu être marquée comme lue. »), utilisé par l'annonce urgente et les lignes ; « Tout marquer comme lu » signale son échec par un toast ; `notifications-view.tsx` : état `erreurLecture` (`role="alert"`), l'échec de `markNotificationReadAction` rétablit l'état non lu et le compteur ; `tests/marques-lu-echec-visible.test.ts` (4 tests) ; tsc, 16 tests annonces/notifications/frontières et `next build` verts |
