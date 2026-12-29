# Reprise â€” Harmonisation des en-tÃªtes U-Connect

## Ã‰tat
- Branche de travail : `fix/sync-conflict-preserves-db`. Jamais de push sur main ni miroir.
- CI verte (typecheck, build, tests) vÃ©rifiÃ©e sur le commit de report et les lots.
- Composant partagÃ© `EnTetePilote` (`src/components/en-tete-pilote.tsx`) avec prop `backHref`.
- `retourHref` renommÃ© en `backHref` partout.
- FlÃ¨che : icÃ´ne 24 px, trait 2,25, visible Ã  12 px du bord gauche, titre Ã  30 px.
- En-tÃªte : 60 px, box-sizing border-box, padding 8 px 16 px 4 px.
- Emploi du temps : un seul trait sous l'en-tÃªte, sans espace en double.
- `surveillances-ui.tsx` : vÃ©rifiÃ© complet par rapport Ã  sa derniÃ¨re version complÃ¨te de la branche (32b80c62) ; seul l'en-tÃªte change.

## GÃ©nÃ©ralisation de l'en-tÃªte

### Espace Ã©tudiant â€” TERMINÃ‰ ET VALIDÃ‰
- annonces (liste + dÃ©tail), documents, emploi du temps (liste + dÃ©tail du crÃ©neau)
- notes, historique, cours
- absences (Ã©cole + LMD), notifications
- profil, sanctions (liste + dÃ©tail), support de cours (liste + vue), choix de filiÃ¨re
- Reste : rien cÃ´tÃ© Ã©tudiant (accueil et connexion exclus).

### Retouches Ã©tudiant â€” FAITES
- Choix de filiÃ¨re : sous-titre court (`Classement Â· reste`) sans la date quand le pied de page ou le corps l'affiche ; la date limite reste dans le sous-titre quand le classement est validÃ©.
- `EnTetePilote` : grille avec colonne rÃ©servÃ©e au bouton Ã  droite ; le titre et le sous-titre restent dans leur colonne et s'ellipsent avec Â« â€¦ Â». Hauteur 60 px inchangÃ©e. Aucun chevauchement Ã  320, 375 et 414 px.

### Espace enseignant â€” TERMINÃ‰
- Tableau de bord, annonces (liste + dÃ©tail), emploi du temps (liste, dÃ©tail du crÃ©neau, appel, signalement)
- enseignements (liste + dÃ©tail du groupe), notes (liste + fiche de notes)
- surveillances (liste, consignes, appel, incident) : `SurveillancesListeView` accepte `backHref`/`backParent`
- encadrement : liste, dÃ©tail, jalons, rÃ©unions (nouvelle), documents, notifications (filtre dans l'en-tÃªte)
- messagerie : dossiers, correspondants, fils (recherche dans l'en-tÃªte), brouillons, composeur (`onBack` enregistre le brouillon), fil de messages (barre d'actions sous l'en-tÃªte), Â« Message introuvable Â»
- support de cours : liste et vue cours (`rootBackHref="/enseignant/support-de-cours"`, `rootBackParent="Supports de cours"`)
- profil
- Retouches du composant partagÃ© : `EnTetePilote` et `BoutonRetour` acceptent `onBack` optionnel (retour personnalisÃ© tu composeur).
- Reste : rien cÃ´tÃ© enseignant (accueil et connexion exclus).

### Espace doctorant â€” TERMINÃ‰
- Tableau de bord : cartes et hÃ©ros inchangÃ©s (pas d'en-tÃªte de page).
- annonces (liste + dÃ©tail), emploi du temps (liste, dÃ©tail du crÃ©neau, appel, signalement)
- affectations, ma thÃ¨se (accueil, jalons, rÃ©unions, documents + vue dossiers), notes (liste + feuille de notes)
- surveillances (liste, consignes, appel, incident) : `backHref`/`backParent` passÃ©s Ã  `SurveillancesListeView`
- support de cours : liste et vue cours (`rootBackHref="/doctorant/support-de-cours"`, `rootBackParent="Supports de cours"`)
- messagerie : dossiers, correspondants, fils (recherche dans l'en-tÃªte), brouillons, composeur, fil de messages, Â« Message introuvable Â»
  - `MailFoldersScreen` dÃ©duit la racine du retour de `basePath` (`/doctorant/messages` â†’ `/doctorant`, `/enseignant/messages` â†’ `/enseignant`).
- notifications, profil
- Retouches du composant partagÃ© : aucune de plus pour le doctorant.
- Reste : rien cÃ´tÃ© doctorant (accueil et connexion exclus).

## Tests
- `tests/retour-pilote.test.ts`, `tests/retour-annonces.test.ts`, `tests/retour-doctorant*.test.ts`, `tests/retour-notifications.test.ts` adaptÃ©s Ã  `EnTetePilote` / `backHref`.
- ContrÃ´le CI : `REAL_CONTENT`, `PLACEHOLDER`, `FULL_SURVEILLANCES` ajoutÃ©s Ã  l'anti-placeholder.
- VÃ©rification locale du lot doctorant : `tsc --noEmit` et tests `retour-doctorant*` (15 tests) passÃ©s.

## RÃ¨gles
- Un seul retour par Ã©cran, vers le parent logique.
- Ne pas modifier le contenu sous l'en-tÃªte.
- Aucun contenu provisoire.

## Corrections messagerie et notes (2026-12-28)
- `mail-folders-screen.tsx` : retour calculÃ© avec `basePath.replace(/\/messages\/?$/, "")` (plus uàslash final).
- `mail-composer.tsx` : mention Â« Brouillon enregistrÃ© Â» Â« retirÃ© de l'en-tÃªte ; seule la ligne du corps reste.
- `doctorant-note-sheet.tsx` et `teacher-note-sheet.tsx` : boÃ®tes sombres `bg-[#1e293b]` retirÃ©es ; modal Â« âœ“ Brouillon enregistrÃ© Â» retirÃ© ; alertes d'erreur conservÃ©es.
- `globals.css` : rangÃ©e de recherche mobile rendue statique sous l'en-tÃªte (plus de position absolue).
- `sync-service.ts` : `enqueuerSortant` rÃ©Ã©crit avec `upsert` pour Ã©viter l'annulation de transaction sur P2002.
- VÃ©rifications : `npx tsc --noEmit` OK, `tests/sync-db.test.ts` (38) et `tests/retour-doctorant*.test.ts` (15) verts.

## Corrections notes et emplois du temps (2026-12-28, lot 2)
- LibellÃ© sous Â« Notes et Ã©valuations Â» : Â« Consultation des Ã©valuations et aperÃ§u des feuilles de notes. Â» â†’ Â« Liste des Ã©valuations. Â» (enseignant et doctorant).
- Codes de matiÃ¨re sans tirets Ã  l'affichage (`.replace(/-/g, "")`) : liste des Ã©valuations, en-tÃªte de la feuille de notes, modales d'import/transmission, emplois du temps (grille, hors grille, liste mobile, dÃ©tails), surveillances, cours, enseignements, tableaux de bord.
- Compositeur de message : ajout du pied de page gÃ©nÃ©rique (`MailFooter`, espace selon le chemin) en bas de `mail-composer.tsx`.
- VÃ©rifications : `npx tsc --noEmit` OK.

## Point de situation (28/12/2026) â€” sauvegarde et CI

- Branche distante : `fix/sync-conflict-preserves-db`, pointe sur `bb6d262fc1659d3aee3d5d43183e6c02ea769524` (push du 28/12/2026, Â« wip: save local changes â€¦ - encadres-view delta Â»). Parent : `bf1cf7a45f941fd962843f7eaca337faeae5aa0e`.
- Seul fichier dont le contenu local diffÃ¨re du distant avant le push : `src/features/encadrement/components/encadres-view.tsx` (recherche dans l'en-tÃªte, sÃ©lecteur Â« Tous Â», colonne Â« Niveau Â» empilÃ©e bleu `#1c3552`). Tous les autres fichiers vÃ©rifiÃ©s par hash (`en-tete-pilote.tsx`, `globals.css`, `sync-service.ts`, `surveillances-ui.tsx`, `EnTete.tsx`, `bouton-retour.tsx`, docs, tests) sont identiques au distant.
- CI sur `bb6d262` : **verte**. `Harmonisation CI` (checks + captures) et `Captures des trois espaces` : conclusion `success` (runs 52404598397 et 52404589350). 3 check runs terminÃ©s avec succÃ¨s (captures, checks, captures-espaces).
- Captures : artifact `captures-espaces` rÃ©gÃ©nÃ©rÃ© sur le nouveau commit (mobile 375 + ordinateur 1456, trois espaces).
- Ã‰cart avec `harmonisation` (PR #2) : PR ouverte, base `harmonisation` @ `57090bb942c09adf9a5982221f82250318b94c81`, head `fix/sync-conflict-preserves-db` @ `bb6d262`. `mergeable: true`, `mergeable_state: clean` (aucun conflit). +7894 / -4291, 168 fichiers, 183 commits. Aucune fusion effectuÃ©e, rien sur `main`.
- Remarque : le fichier poussÃ© diffÃ¨re de la copie locale de 2 espaces d'indentation sur une ligne (`className={styles.btnSecondary}` dans `EncadrementJalonsView`), sans effet fonctionnel. Le code est identique par ailleurs (similaritÃ© 99,8 %).
- Aucun nouveau travail commencÃ© ; arrÃªt aprÃ¨s ce point de situation.

## Point de situation (28/12/2026) â€” affichage et Ã©tapes 7/8

- Ã‰tapes 7 et 8 vÃ©rifiÃ©es livrÃ©es : `src/lib/relais.ts` supprimÃ©, consultation via base locale, copies locales, accÃ¨s aux PDF contrÃ´lÃ© (`tests/routes-consultation-copies.test.ts`, `tests/consultation-sans-central.test.ts`). Suivi mis Ã  jour (7.3, 7.4, 8.1, 8.2 â†’ Fait).
- Affichage Ã  320/375/414 px corrigÃ© :
  - Surveillances (enseignant et doctorant) : code entier (plus d'ellipse), sÂ« Examen Â» sur une ligne (`white-space: nowrap`), horaire sans dÃ©bordement.
  - Notes etudiant, colonne Â« DÃ©cision Â» : aucune coupure de mot (`hyphens: none`, `word-break: keep-all`).
  - Tableau de bord Ã©tudiant : bloc sÂ« Aujourd'hui Â» visible au-dessus du pied de page avec dÃ©filement (espaces flex rÃ©sduits).
- Tests ajoutÃ©s : `tests/e2e/affichage-cibles.spec.ts` (3 points ì(€Ì±…É•ÕÉÌ¤¸(´[¥É¥™¥…Ñ¥½¹Ì€è¹ÁàÑÍŒ€´µ¹½µ¥Ñ€=,°¹Á´ÉÕ¸‰Õ¥±‘€=,°¹ÁàÙ¥Ñ•ÍĞÉÕ¹€€ ĞÈÜ¡½ÉÌ¤Ù•ÉÑÌ¸(´ÕÕ¹”™ÕÍ¥½¸°É¥•¸ÍÕÈµ…¥¸¸((ŒŒA½¥¹Ğ‘”Í¥ÑÕ…Ñ¥½¸€ Èä¼ÄÈ¼ÈÀÈØ¤ƒŠP±½ÑÌ€Äƒ€€Ì((ŒŒŒ1=P€ÄƒŠP‘½¹»¥•Ì‘”“¥µ¼½£¥É•¹Ñ•Ì(´¹Í•¥¹…¹Ğ€è•áÁ±¥…Ñ¥½¸½¹™¥É·¥”‘…¹ÌÍÉŒ½™•…ÑÕÉ•Ì½ÍÕÁÁ½ÉĞµ½ÕÉÌ½Í•ÉÙ•È½ÍÕÁÁ½ÉĞµÍ•ÉÙ¥”¹ÑÍ€€¡•ÑQ•…¡•ÉMÕÁÁ½ÉÑ½ÕÉÍ•Í€±¥Ğ…ÕÍÍ¤±•ÌM¡•‘Õ±•M±½Ñ€¤¸½ÉÉ•Ñ¥½¸Á…È‘½¹Ÿ¥•Ì€è€Ì…™™•Ñ…Ñ¥½¹Ì™½Éµ•±±•Ì…©½ÕÓ¥•Ì‘…¹ÌÁÉ¥Íµ„½Í••µÕ…´¹µ©Í€€¡Ñ•…¡•ÈÄ°•‘Ñ5…Ğ½•‘Ñ%¹˜½•‘ÑA¡ä¤¸ƒ
¬5•Ì•¹Í•¥¹•µ•¹ÑÌƒ
ì…™™¥¡”€Ø½µµ”±”ÍÕÁÁ½ÉĞ¸(´½Ñ½É…¹Ğ€è…™™|ÈÀÌ•ĞÍÕÉÙ|ÌÀ…©½ÕÓ¥ÌÁ½ÕÈQTÈÈÀÀÀÌÄ€¡…Ñ½Õµ„¤‘…¹ÌÁÉ¥Íµ„½Í••µÕ…´¹µ©Í€¸(´ÍÉŒ½™•…ÑÕÉ•Ì½‘½Ñ½É…¹Ğ½Í•ÉÙ•È½µ½¤¹ÑÍ€€è•½±•}‘½Ñ½É…±•€•Ğ•Ù…±}ÑÁ|Å€•áÑÉ…¥ÑÌ•¸½¹ÍÑ…¹Ñ•Ì‘½Õµ•¹Ó¥•Ì€¡=1}=Q=I1}U5€°Y1}QA}5=}%€¤¸7©µ”•áÑÉ…Ñ¥½¸‘…¹ÌÍÉŒ½™•…ÑÕÉ•Ì½ÍÕÉÙ•¥±±…¹•Ì½Í•ÉÙ•È½ÍÕÉÙ•¥±±…¹•Ì¹ÑÍ€¸(´½µÁÑ•ÕÉÌ…Õ•¥°€è¹½¸Û¥É¥™§¥Ì…ÕÑ½µ…Ñ¥ÅÕ•µ•¹Ğ€¡Á…Ì‘”½µÁÑ•ÕÈ…±Õ³¤‘•ÁÕ¥Ì±•Ì±¥ÍÑ•Ì‘…¹Ì±•ÌÁ…•Ì…Õ•¥°¤€ìƒ€Ù…±¥‘•Èµ…¹Õ•±±•µ•¹Ğ¸((ŒŒŒ1=P€ÈƒŠPÁÉ½ÁÉ•Ó¤(´…™™¥¡…”µ¥‰±•Ì¹ÍÍ€“¥«€Ë¥¥¹Ó¥Ë¤‘…¹Ì±½‰…±Ì¹ÍÍ€€¡½µµ¥Ğ€äá……ˆÑ”¤€ì¥µÁ½ÉĞÉ•Ñ¥Ë¤‘”±…å½ÕĞ¹ÑÍá€•Ğ™¥¡¥•ÈÍÕÁÁÉ¥·¤€¡½µµ¥Ğ€ÉŒÜá…”ØÀ¤¸½¹™¥É·¤±½…±•µ•¹Ğ€è…ÕÕ¸™¥¡¥•È°…ÕÕ¸¥µÁ½ÉĞ¸(´ÁÁ•±Ì…Ô•¹ÑÉ…°É•ÍÑ…¹ÑÌ‘…¹ÌÍÉŒ½±¥ˆ½•¹ÑÉ…°½€€è½¹™¥œ¹ÑÍ€€¡•Ñ½¹™¥•¹ÑÉ…±”°µ½‘••¹ÑÉ…°¤°½¹™¥ÕÉ…Ñ¥½¸¹ÑÍ€€¡•Ñ½¹™¥ÕÉ…Ñ¥½¹•¹ÑÉ…±”°µ½‘”¡ÑÑÀÕ¹¥ÅÕ•µ•¹Ğ¤°¡ÑÑÀ¹ÑÍ€€¡Ñ•ÍÑÌ¤°É•±…¥Ì¹ÑÍ€€¡Ñ•ÍÑÌÕ¹¥ÅÕ•µ•¹Ğ¤¸I…¥Í½¹Ì‘½Õµ•¹Ó¥•Ì‘…¹Ì‘½Ì½AA1Lµ9QI0µIMQ9QL¹µ‘€¸ÕÕ¸…ÁÁ•°•¸½¹ÍÕ±Ñ…Ñ¥½¸¸((ŒŒŒ1=P€ÌƒŠPÉ••ÑÑ”•Ğ¡…É”(´AÉ½Ñ½½±”‘½Ì½IQQµQAÄÀ¹µ‘€•Ğ¡åÁ½Ñ£¡Í•Ì‘½Ì½!Iµ!eA=Q!ML¹µ‘€•á¥ÍÑ…¹ÑÌ¸5•ÍÕÉ•ÌË¥•±±•Ì€¡¬Ø½…ÕÑ½…¹¹½¸¤¹½¸•ã¥ÕÓ¥•Ì‘…¹Ì•Ğ•¹Ù¥É½¹¹•µ•¹Ğ€èÁ…Ì½ÕÑ¥°‘”¡…É”¥¹ÍÑ…±³¤°ÉÕ¹¹•È¥Ñ!ÕˆÑ¥½¹Ì¹½¸…•ÍÍ¥‰±”¸ƒ •ã¥ÕÑ•È•¸$¸(´[¥É¥™¥…Ñ¥½¹Ì±½…±•Ì€èÑÍŒ€´µ¹½µ¥Ñ€=,°¹Á´ÉÕ¸‰Õ¥±‘€=,°Ù¥Ñ•ÍĞÉÕ¹€€è€ĞÄ™¥¡¥•ÉÌ°€ĞÈÜÑ•ÍÑÌÁ…ÍÏ¥Ì°€ÈÀÀÑ½‘¼¸((´ÕÕ¹”™ÕÍ¥½¸°É¥•¸ÍÕÈµ…¥¸¸