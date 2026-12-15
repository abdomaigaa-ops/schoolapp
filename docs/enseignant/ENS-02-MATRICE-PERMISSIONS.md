# ENS-02 — Matrice des permissions de l’espace enseignant U-connect

- **Produit :** U-connect — profil `UNIVERSITE_LMD`
- **Document parent :** [ENS-01 — Spécifications fonctionnelles](./ENS-01-SPECIFICATIONS-FONCTIONNELLES.md)
- **Statut :** matrice de référence à faire correspondre aux permissions réellement émises par la plateforme centrale
- **Principe :** un seul rôle système initial `ENSEIGNANT` ; les droits effectifs sont calculés par ressource, affectation, modalité, période et workflow.

## 1. Légende

| Code | Signification |
|---|---|
| L | Lecture/consultation |
| C | Création ou saisie |
| M | Modification |
| T | Transmission au système central |
| S | Soumission/proposition soumise à décision |
| H | Historique et suivi |
| — | Aucun droit par défaut |
| Délégation | Droit accordé uniquement si la plateforme centrale le prévoit explicitement |

Les droits sont évalués côté serveur. Masquer un bouton dans l'interface n'est pas un contrôle d'accès.

## 2. Modèle d'autorisation

Le droit effectif résulte de l'intersection suivante :

`Compte actif × rôle ENSEIGNANT × affectation active × ressource dans le périmètre × permission explicite × période ouverte × workflow autorisant l'action`

Si une condition manque, l'action est refusée par défaut.

### Dimensions de l'affectation

- année académique et semestre ;
- composante, formation, niveau et parcours ;
- UE et ECUE ;
- groupe ou sous-groupe ;
- modalité : CM, TD, TP ou autre modalité configurée ;
- responsabilité : responsable UE, chargé CM, chargé TD, chargé TP, intervenant, surveillant, membre de jury ;
- type d'évaluation et droits associés ;
- période de validité, statut et éventuel verrouillage.

Ces responsabilités sont des attributs d'affectation ou des habilitations fonctionnelles, pas des rôles système autonomes par défaut.

## 3. Matrice fonctionnelle

| Domaine / opération | Enseignant affecté | Responsable UE | Service central habilité | Étudiant |
|---|---:|---:|---:|---:|
| Consulter son tableau de bord | L | L | Selon fonction | — |
| Consulter son emploi du temps | L | L | L/M central | — |
| Modifier officiellement l'emploi du temps | — | — | Délégation centrale | — |
| Consulter ses affectations | L | L | L/M central | — |
| Créer/modifier les UE, ECUE et groupes | — | — | L/C/M central | — |
| Consulter les listes des groupes affectés | L | L | L selon fonction | — |
| Consulter les listes d'autres enseignants | — | — | Selon fonction | — |
| Saisir une note d'évaluation qui lui est attribuée | C/M | C/M si attribuée | L/M selon workflow | — |
| Saisir une note d'une autre modalité/évaluation | — | Seulement si droit explicite | Selon fonction | — |
| Enregistrer un brouillon de notes | C/M | C/M | L/H | — |
| Transmettre un lot de notes | T | T si responsable du lot | L/H | — |
| Modifier un lot déjà transmis | — par défaut | — par défaut | Décision centrale | — |
| Demander la réouverture/correction d'un lot | S | S | Traite la demande | — |
| Valider officiellement un lot | — | — sauf délégation formelle | Délégation centrale | — |
| Publier les notes officielles | — | — | Plateforme centrale uniquement | Lecture après publication |
| Consulter l'état de validation/publication | H | H | L/M | — |
| Consulter les notes officielles de ses étudiants | L si besoin pédagogique et autorisé | L | L selon fonction | L après publication |
| Ouvrir une feuille d'appel de sa séance | L/C | L/C si affecté | L/H | — |
| Saisir présence/absence/retard | C/M avant verrouillage | C/M si affecté | L/M selon procédure | — |
| Transmettre une feuille d'appel | T | T si affecté | L/H | — |
| Modifier une feuille verrouillée | — | — | Délégation après demande | — |
| Accepter/refuser un justificatif étudiant | — | — sauf délégation formelle | Service compétent | Dépôt/suivi selon espace étudiant |
| Déclarer une défaillance institutionnelle | — | — sauf décision de jury | Autorité compétente | — |
| Déposer un document pédagogique dans son enseignement | C/M si autorisé | C/M | L/H | Lecture si publié |
| Publier un document à destination des étudiants | S ou délégation | S ou délégation | Validation/délégation | Lecture si publié |
| Consulter les communications qui lui sont destinées | L | L | Selon fonction | — |
| Envoyer un message à un service | C/T | C/T | L/T | — |
| Créer et suivre ses demandes | C/H | C/H | Traitement | — |
| Traiter les demandes des enseignants | — | — | Délégation centrale | — |
| Consulter ses notifications | L/M lecture | L/M lecture | L/H | — |
| Consulter son profil | L | L | L/M central | — |
| Modifier rôle, statut, affectations ou identité maîtresse | — | — | Central uniquement | — |

**Précision :** la colonne « Responsable UE » n'accorde pas automatiquement des droits de validation institutionnelle. Elle décrit une responsabilité pédagogique. Les validations et publications restent centralisées tant qu'une délégation écrite et vérifiable ne dit pas le contraire.

## 4. Règles détaillées par domaine

### 4.1 Cloisonnement des données

- Un enseignant ne voit que les UE/ECUE, groupes, séances, évaluations et étudiants rattachés à ses affectations actives.
- Un responsable UE ne voit pas automatiquement toutes les données d'une faculté : son périmètre reste celui des UE dont il est responsable.
- L'accès à une fiche étudiant est limité aux informations utiles à l'enseignement.
- Les identifiants transmis par le client sont toujours revalidés contre la session et les affectations côté serveur.
- Les requêtes de liste, recherche, export et téléchargement appliquent le même filtre de périmètre que la consultation unitaire.
- Les exports ne doivent pas contourner les restrictions appliquées à l'écran.

### 4.2 CM, TD et TP

Les droits sont attribués au niveau le plus précis possible :

- un enseignant CM peut consulter les groupes prévus pour son cours et saisir uniquement les évaluations qui lui sont attribuées ;
- un chargé TD peut consulter le ou les sous-groupes affectés, effectuer l'appel de ses séances et saisir les notes de TD/contrôles continus qui lui sont attribués ;
- un chargé TP peut effectuer les opérations autorisées pour ses séances et évaluations pratiques ;
- un responsable UE peut coordonner ou consulter les contributions de l'UE uniquement dans la limite de ses habilitations ;
- un membre de jury n'obtient des droits qu'à partir d'une désignation explicite et limitée à la session/délibération concernée.

Un enseignant qui cumule plusieurs modalités dispose de l'union de ses droits explicites, sans élargissement implicite à tout le module.

### 4.3 Notes : séparation des pouvoirs et états

| État | Qui peut agir ? | Visibilité côté étudiant |
|---|---|---|
| Brouillon local | Enseignant auteur et personnes explicitement habilitées | Non |
| Transmis | Enseignant : suivi uniquement ; plateforme : réception | Non |
| Reçu / en validation | Enseignant : suivi ; valideurs centraux : traitement | Non |
| À corriger | Enseignant : correction seulement après réouverture/consigne autorisée | Non |
| Validé | Autorité compétente centrale | Non, tant que non publié |
| Publié | Plateforme centrale | Oui, selon périmètre de publication |
| Rejeté / annulé | Selon décision centrale et procédure d'audit | Non |

- L'enseignant ne peut jamais appeler une action de publication.
- Un retour en correction doit conserver la version précédente, le motif, l'auteur et les horodatages.
- Une correction après transmission exige une opération explicite et tracée ; elle ne remplace pas silencieusement les données déjà reçues.
- La publication côté étudiant est déclenchée exclusivement par l'état central confirmé `PUBLIE`.
- Si le compte enseignant est désactivé après transmission, le lot reste conservé dans la plateforme et poursuit le circuit décidé par les autorités compétentes.

### 4.4 Présences et absences

- Saisie limitée à la séance, au groupe et à la modalité de l'affectation.
- Modification libre uniquement pendant la fenêtre ouverte et avant verrouillage.
- Après verrouillage : demande de correction, décision centrale et trace d'audit.
- Le justificatif est traité par le service compétent ; l'enseignant ne change pas son statut administratif.
- Les conséquences pédagogiques ou disciplinaires ne sont pas déduites par U-connect à partir d'un simple compteur local.

### 4.5 Documents et communication

- Les documents sont rattachés à un enseignement/groupe autorisé.
- La publication vers les étudiants dépend d'un droit et d'un statut central.
- Les messages sont adressés à des services ou destinataires autorisés, pas à une liste arbitraire d'utilisateurs.
- Un enseignant ne peut pas lire les demandes ou pièces privées d'un autre enseignant.

## 5. Désactivation, suspension et retrait d'affectation

| Événement central | Effet attendu dans U-connect |
|---|---|
| Compte enseignant désactivé | Refus de nouvelle session et de toute nouvelle écriture ; accès bloqué dès expiration/révocation de la session selon le protocole central |
| Rôle ENSEIGNANT retiré | Refus de l'espace enseignant, même si un profil local de test existe |
| Affectation retirée | Refus des opérations sur cette affectation ; les autres affectations actives restent accessibles |
| Affectation arrivée à échéance | Lecture historique éventuellement permise selon politique centrale ; aucune nouvelle saisie |
| Fenêtre de saisie fermée | Refus de création/modification/transmission pour le lot concerné |
| Lot transmis | Pas de modification directe ; correction par workflow central |
| Lot validé mais non publié | Toujours invisible côté étudiant |
| Lot publié par le central | Lecture étudiant autorisée selon les règles de diffusion |
| API centrale indisponible | Aucune fausse confirmation ; afficher l'état connu et empêcher les transitions non confirmées |

Les données historiques et les preuves de transmission ne sont pas supprimées à la désactivation d'un compte.

## 6. Contrôles de sécurité obligatoires

1. Autorisation serveur sur chaque action et chaque lecture de ressource.
2. Vérification du compte actif, du rôle et de l'identité enseignant à partir de la session/JWT validé.
3. Contrôle d'affectation côté serveur avec UE/ECUE, groupe, modalité, période et permission.
4. Protection contre l'IDOR : changer un ID dans l'URL ou le corps de requête ne donne jamais accès à un autre groupe.
5. Séparation des cookies/sessions étudiant et enseignant ; aucun privilège hérité d'une session étudiante.
6. Vérification des transitions d'état côté serveur, pas dans le seul composant React.
7. Journal d'audit append-only pour saisies, transmissions, corrections, retours et opérations centrales.
8. Protection contre double soumission par identifiant d'idempotence ou mécanisme équivalent.
9. Validation stricte des notes, statuts, dates, fichiers et tailles côté serveur.
10. Pas de jeton central exposé au JavaScript client si le modèle retenu exige un cookie HttpOnly.
11. Pas de données sensibles d'étudiants dans les logs applicatifs.
12. Les bases locales de test ne sont jamais considérées comme source d'autorité ni alimentées avec des dossiers réels.

## 7. Matrice de tests d'autorisation

| ID | Scénario | Résultat attendu |
|---|---|---|
| PERM-001 | Étudiant connecté ouvre `/enseignant` | Refus/redirect connexion enseignant |
| PERM-002 | Enseignant non connecté ouvre une page enseignant | Refus/redirect |
| PERM-003 | Enseignant A consulte son affectation active | Autorisé |
| PERM-004 | Enseignant A consulte une affectation de B en changeant l'ID | Refus serveur |
| PERM-005 | Enseignant A demande les étudiants du groupe de B | Refus serveur |
| PERM-006 | Chargé TD tente de modifier une note d'examen non attribuée | Refus serveur |
| PERM-007 | Enseignant saisit une note dans un brouillon autorisé | Autorisé, non visible étudiant |
| PERM-008 | Enseignant transmet un lot | Lot reçu/état réel, non publié |
| PERM-009 | Enseignant appelle une action de publication | Refus serveur |
| PERM-010 | Lot central validé mais non publié | Note non visible étudiant |
| PERM-011 | Lot marqué publié par le central | Note visible côté étudiant selon règles |
| PERM-012 | Compte désactivé puis réutilisation d'une session | Refus selon révocation/expiration |
| PERM-013 | Affectation retirée mais autre affectation active | Accès conservé uniquement à l'autre périmètre |
| PERM-014 | Appel sur séance non affectée | Refus serveur |
| PERM-015 | Modification d'une feuille d'appel verrouillée | Refus ; demande de correction possible |
| PERM-016 | Tentative d'accepter un justificatif | Refus |
| PERM-017 | Téléchargement d'un document d'un autre groupe | Refus |
| PERM-018 | Double clic/double envoi de transmission | Une seule opération métier |
| PERM-019 | API centrale indisponible pendant transmission | Pas de statut « transmis » fictif |
| PERM-020 | Régression espace étudiant après ajout routes enseignant | Parcours étudiant inchangé |

## 8. Données et décisions attendues de la plateforme centrale

À confirmer dans ENS-03 :

- noms exacts des permissions centrales ;
- identifiants et schémas des affectations ;
- granularité des droits par CM/TD/TP et type d'évaluation ;
- états officiels du workflow de notes ;
- acteur habilité à valider pédagogiquement, valider institutionnellement et publier ;
- mécanisme de désactivation/révocation JWT ;
- verrouillage des appels et des campagnes de notes ;
- journal d'audit et identifiants de corrélation ;
- règles de consultation des listes et données minimales des étudiants.

## 9. Règle de décision en cas d'incertitude

**Refus par défaut.** Si une permission, une affectation, une période, une règle de publication ou un état central n'est pas explicitement connu, U-connect n'accorde pas le droit par supposition. Il affiche une explication et, si pertinent, propose une demande au service compétent.
