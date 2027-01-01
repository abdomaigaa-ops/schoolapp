# Suivi de l'harmonisation de U-Connect

Branche de travail : `harmonisation` (dÃ©pÃ´t `abdomaigaa-ops/schoolapp`). Aucun push sur `main`.
Le miroir `Maiga227/projet-cot-enseignant` est gelÃ© (aucun push, aucune suppression).

Statuts : **Fait** (preuve : test, commit, capture) Â· **Partiel** Â· **Non fait** Â· **Non vÃ©rifiÃ©**.
Une ligne = un point. Mise Ã  jour aprÃ¨s chaque point. Si le travail s'arrÃªte, reprendre ici.

## A. Ã‰tapes 0 Ã  10

| ID | Point | Statut | Preuve / commit |
|---|---|---|---|
| 0.1 | ExÃ©cuter les tests existants (constat de dÃ©part) | Fait | 4 tests rouges constatÃ©s puis corrigÃ©s (commit baseline) |
| 0.2 | Corriger les 4 tests en Ã©chec sur `main` (menus doctorant) | Fait | tests/capacites-doctorant, co-encadrement : Â« Annonces & avis Â» |
| 0.3 | Tests des parcours par rÃ´le | Fait | tests/parcours-droits.test.ts (9 tests) |
| 0.4 | Tests des droits (accÃ¨s croisÃ©s) | Fait | tests/parcours-droits.test.ts |
| 0.5 | Tests des calculs de notes | Fait | tests/modules.test.ts (41 tests) |
| 0.6 | Captures de rÃ©fÃ©rence (mobile + ordinateur) avant et aprÃ¨s | Fait | workflow `captures-reference.yml` : captures avant (commit 3036679) et aprÃ¨s (branche), mobile 375 + ordinateur 1456, upload-artifact, Ã©chec si aucune capture |
| 1.1 | Session Ã©tudiante opaque, expirable, rÃ©vocable | Fait | src/lib/session.ts + StudentSession + actions.ts |
| 1.2 | ContrÃ´le de propriÃ©tÃ© cÃ´tÃ© web sur chaque fichier et PDF, mÃªme en mode http | Fait | le web vÃ©rifie lui-mÃªme l'accÃ¨s avant tout relais : annonces, piÃ¨ces jointes, supports ; chemin portÃ© par la session ; test `tests/droits-web-http.test.ts` (central qui accepte tout â†’ refus 403) |
| 1.3 | Test : un utilisateur n'accÃ¨de pas aux donnÃ©es d'un autre | Fait | tests/parcours-droits.test.ts |
| 1.4 | Retirer les mots de passe des seeds (variables d'environnement) | Fait | prisma/*.mjs lisent DEMO_PASSWORD / DEMO_TEACHER_PASSWORD |
| 1.5 | Signaler les mots de passe prÃ©sents dans l'historique Git | Fait | mots de passe de dÃ©mo dans commits antÃ©rieurs, Ã  rÃ©voquer/rotater |
| 2.1 | PostgreSQL en dÃ©veloppement | Fait | datasource postgresql + CI service postgres:16 + captures |
| 2.2 | Migrations versionnÃ©es | Fait | `prisma/migrations` ; CI sur `prisma migrate deploy` + contrÃ´le de dÃ©rive |
| 2.3 | Index et contraintes d'unicitÃ© | Fait | migration `20261226000300_indexes_unicite` ; contrÃ´le de dÃ©rive sans Ã©cart |
| 3.1 | FrontiÃ¨res de modules dÃ©finies | Fait | `docs/ARCHITECTURE-MODULES.md` + `tests/frontieres-modules.test.ts` |
| 3.2 | Pages sans lecture directe de la base (domaine par domaine) | Fait | dette `src/app` Ã  0 fichier, BASELINE vide ; services de domaine ; CI run 52032280276, captures 52032280323 |
| 4.1 | Configuration, marque, calendrier, rÃ¨gles en base | Fait | table `ConfigurationEtablissement` + migration ; `configuration-locale.ts` ; `prisma/configuration-demo.mjs` appelÃ© par `seed.mjs` ; `getBrand` lit la base ; `brand-base.ts` ; `calendrier.ts` + `calendrier-server.ts` ; `teacher-schedule.ts` sans date en dur ; `encadrement-service.ts` charge le calendrier lui-mÃªme (conflits et salles) avec test d'appel direct sous un autre calendrier (`tests/encadrement-calendrier.test.ts`) ; `tests/configuration-locale.test.ts` (4 tests) ; CI run 52041328189, captures 52041328243 ; CI 52046839266 et captures 52046839236 vertes aprÃ¨s clÃ´ture |
| 4.2 | Options, sÃ©ances, surveillances en base | Fait | options d'accueil dans `ConfigurationEtablissement.extra.optionsAccueil` lues par `optionsAccueilPour()` ; table `SeanceDoctorant` + migration `20261227000200_seance_doctorant` ; seed `prisma/seances-doctorant-demo.mjs` ; `getSeancesMoi` lit la base ; tests `tests/options-seances-doctorant.test.ts` (4) ; CI 52058142871, captures 52058142909 |
| 4.3 | Comptes en base (aucun compte en dur) | Fait | `src/app/enseignant/notes/demo-data.ts` alignÃ© sur les seeds ; test Â« aucun compte en dur Â» dans `tests/auth-actions.test.ts` ; commit `f099ab1` ; CI 52059442082 |
| 4.4 | Valeurs identiques en dÃ©mo | Fait | codes MAT3014, INF302, INF-303-1, PHY-302-1 alignÃ©s sur `prisma/seed-uam.mjs` ; test `tests/demo-valeurs-identiques.test.ts` (2) ; commit `f099ab1` ; CI 52059442082 |
| 5.1 | API entrante authentifiÃ©e | Fait | route `src/app/api/v1/central/sync/route.ts` (clÃ© Bearer/X-Central-Key) + service `src/features/synchronisation/server/sync-service.ts` ; tests `tests/sync-db.test.ts` (clÃ© invalide, POST acceptÃ©) |
| 5.2 | Identifiant central, version, date ; import sans doublon | Fait | table `SyncEvenementEntrant` + service `recevoirEvenement`/`lireEntite` ; dÃ©duplication par `idEvenement` ; tests `tests/sync-db.test.ts` (doublon, simultanÃ©) |
| 5.3 | Annulations et ordre d'arrivÃ©e | Fait | service persistÃ© : obsolÃ¨te ignorÃ©, annulation persistÃ©e, mise Ã  jour tardive obsolÃ¨te ; tests `tests/sync-db.test.ts` |
| 5.4 | Journal des synch}eŠw¬ß]:íÈZ®Ç.µ8^¶Š%jZŞiÜ«jtè­æ¶¦­æ¶Š%¢ëiºØ¿{Ôí=o25‰é]²×hºÚ~Ç­ëŸ6\Ë]]™HÛİ\0ªÈÛ\ÜÙ[Y[0­È™\İH0®ÈÈ]H[Z]HÛÛœÙ\°êYHÚHÛ\ÜÙ[Y[˜[Y0êH
‘T’TÑK›Y
HŸ›İ]ÛœÈ]ZHÚ]˜]XÚ[˜Z][•]T[İXˆÜš[H]™XÈÛÛÛ›™H°ê\Ù\°êYH]H›İ]Ûˆ0è›Ú]HÈ]Xİ[ˆÚ]˜]XÚ[Y[0èÌŒÍÍH]M
‘T’TÑK›Y
HŸœ›İZ[Ûˆ]H™]İ\ˆ˜Z]XZ[XÛÛ\ÜÙ\‹ŞˆÛ˜XÚØ[œ™YÚ\İ™HHœ›İZ[ÛˆÈÛÛ\ÜÚ]]\ˆ]™XÈXZ[›Ûİ\˜
‘T’TÑK›Y
HŸ™XÚ\˜Ú\È˜Z]Y\ÜØYÙ\šYHˆ™XÚ\˜ÚH[œÈ	Ù[‹]0êH
ÜÜÚY\œËÛÜœ™\ÜÛ™[Ëš[ÊHÈ[˜ØY™[Y[ˆ™XÚ\˜ÚH\ˆ›ÛKÛX]šXİ[H[œÈ	Ù[‹]0êH
[˜ØY™\Ë]šY]ËŞ
HŸX›X]^\Èİ\™Z[[˜Ù\È0èÌŒ˜Z]İ\™Z[[˜Ù\Ë]ZKŞˆÛÙH[Y\‹0ªÈ^[Y[ˆ0®Èİ\ˆ[™HYÛ™KÜ˜Z\™HØ[œÈ0êX›Ü™[Y[ÈÔÔÈ˜Ù[ÛÙXØ˜Ù[\XÛÜœšYğê\ÈÈØ\\™\È[Øš[HÍÍH
ÈÌŒŸÛÛÛ›™H0ªÈ0êXÚ\Ú[Ûˆ0®È˜Z]›İ\È0ê]YX[ˆ]Xİ[™HÛİ\\™HH[İ
\[œÈ›Û™KÛÜ™Xœ™XZÈÙY\X[
H[œÈ˜ÛÛ\İ]\ØÈÔÔÈÛÜœšYğêHŸ›ØÈ0ªÈ]Z›İ\™	ÚZH0®È˜Z]X›X]HH›Ü™0ê]YX[ˆ›ØÈš\ÚX›H]KY\Üİ\ÈHYYHYÙK0êYš[[Y[\Üİ\°êH
\ÜXÙ\È›^°êYZ]ÊHŸÛ›°êY\ÈH0ê[[ÈHØİÜ˜[\Y[‹ŒÈˆY™—ÌŒÈ]İ\—ÌÌZ›İ]0ê\Èİ\ˆULŒŒÌHÈ[ÚKÈˆXÛÛWÙØİÜ˜[H]]˜[İÌH^˜Z]È[ˆÛÛœİ[\ÈØİ[Y[0êY\ÈŸÈ[œÙZYÛ™[Y[ÈÛÛ™HˆX]pê™\È˜Z]ÈY™™Xİ][ÛœÈ›Ü›Y[\ÈZ›İ]0êY\Èİ\ˆYX]ÙY[™‹ÙYH0èXXÚ\ŒH[œÈš\ÛXKÜÙYY]X[K›ZœÈÈİ\Ü][œÙZYÛ™[Y[ÈY™šXÚ[ˆÈÛÛ[Z]0èİ\ÜÙ\ˆŸ™XÙ]H
0ê]\HLŒJH›Ûˆ˜Z]›İØÛÛH0êXÜš][œÈØÜËÔ‘PÑUKQUTLL›YÈ™XÙ]H°êY[H0è˜Z\™HŸY\İ\™\ÈHÚ\™ÙH
0ê]\HLŒÊH\Y[ØÜËĞÒT‘ÑKRTÕTÑTË›Y0êXÜš]ÈY\İ\™\È°êY[\È™\İ[\È‚ˆÈÈÈ›ÜÜÚ][Ûˆ	ÛÜ™™Hİ\ˆHİZ]H
Ø[œÈ\Ú[Û‹šY[ˆİ\ˆXZ[ŠB‚ŒKˆ°ê\šYšY\ˆ	Ú[\™˜XÙH\ÜXÙH\ˆ\ÜXÙH
0ê]\HJHˆ0ê]YX[Z\È[œÙZYÛ˜[Z\ÈØİÜ˜[ÈÛÜœšYÙ\ˆ\ÈÚ[È™[]°ê\È
ÛÛÛ›™\Ë›ØÜË0ê]]ÈšY\ËØÚ\™Ù[Y[Ù\œ™]\ŠH]Ø\\™\ˆ0èÌŒÌÍÍKÌMMˆ‚Œ‹ˆÛÜœšYÙ\ˆHÛÛÛ›™H0ªÈ0êXÚ\Ú[Ûˆ0®È]H›ØÈ0ªÈ]Z›İ\™	ÚZH0®È
Ûİ\Ë\Ú[HJK‚ŒËˆ\›[Ûš\Ù\ˆ\ÈÛ™ğêY\ÈH0ê[[ÈHØİÜ˜[
È[œÙZYÛ™[Y[ÈœÈˆX]pê™\ÊH]XÚ]™\ˆ‹ŒÈ
[ÚKØ
K‚ˆ™XÙ]H\È›Ú\È\ÜXÙ\È
0ê]\HLŒJHÙ[ÛˆØÜËÔ‘PÑUKQUTLL›Y‚KˆY\İ\™\ÈHÚ\™ÙH°êY[\È
0ê]\HLŒÊH]Z\ÙH0è›İ\ˆ\È\İ0êÙ\Ë‚‹ˆ0â]\\ÈË
Øİ[Y[ÊH]
™]˜Z]H™[Z\ÊHÚH›ÛˆÛ0í\°êY\ËZ\ÈLš[˜[‚‚\œ°êXÚHÈ]Xİ[™H\Ú[Û‹]Xİ[ˆ\Úİ\ˆXZ[ˆšHZ\›Ú\‹‚