# ENS-01 — Spécifications fonctionnelles de l’espace enseignant U-connect

- **Produit :** U-connect — profil `UNIVERSITE_LMD`
- **Établissement de référence :** Université Abdou Moumouni (UAM)
- **Périmètre :** application web responsive, espace enseignant uniquement
- **Statut :** spécification fonctionnelle initiale validée pour conception et développement
- **Dépendance institutionnelle :** plateforme centrale .NET, source de vérité
- **Document lié :** [ENS-02 — Matrice des permissions](./ENS-02-MATRICE-PERMISSIONS.md)

## 1. Objectif et principes directeurs

L’espace enseignant complète l’espace étudiant existant dans le même produit web U-connect. Il ne constitue ni un logiciel de scolarité parallèle, ni une interface d’administration universitaire.

Il permet à un enseignant authentifié de consulter ses activités pédagogiques, d'intervenir uniquement sur les enseignements et groupes qui lui sont attribués, de saisir et transmettre les éléments pédagogiques autorisés, puis de suivre le traitement effectué par la plateforme centrale.

Principes non négociables :

1. **La plateforme centrale est la source de vérité** pour les identités, comptes, rôles, permissions, affectations officielles, référentiels institutionnels et résultats officiels.
2. **U-connect est un client web** : il présente les données et transmet les opérations à la plateforme par API lorsque les modules centraux seront disponibles.
3. **Les bases locales actuelles restent des bases de développement/test.** Aucune donnée réelle d'enseignant ou d'étudiant ne doit y être introduite. Les modèles locaux doivent pouvoir être remplacés par l'API sans réécrire les écrans.
4. **L'espace enseignant est isolé** des routes, sessions et autorisations étudiantes : préfixe `/enseignant`, session enseignant distincte, contrôle serveur systématique.
5. **Le périmètre d'accès vient des affectations pédagogiques**, pas du seul rôle global `ENSEIGNANT`.
6. **Saisie, transmission, validation pédagogique, validation institutionnelle et publication sont des opérations distinctes.**
7. **Aucun enseignant ne publie directement une note officielle dans l'espace étudiant.** Seule la plateforme centrale, après application de ses contrôles et décisions de validation, autorise la publication.
8. La charte graphique U-connect existante est conservée : couleurs, typographie, composants, densité, navigation et comportements responsive. Les couleurs ne sont pas redéfinies par l'espace enseignant.
9. Les règles LMD, seuils d'absence, pondérations et formules sont des paramètres institutionnels. Une valeur de démonstration ne devient jamais une règle officielle par défaut.

## 2. Acteurs et organisation pédagogique

### 2.1 Compte enseignant

Un compte central porte le rôle système `ENSEIGNANT` et est lié à un profil enseignant institutionnel. Le compte est créé, activé, suspendu ou désactivé par les services habilités de la plateforme centrale.

Un compte enseignant peut posséder plusieurs affectations simultanées, sur plusieurs UE/ECUE, groupes, semestres et modalités.

### 2.2 Affectations pédagogiques

Une affectation doit au minimum identifier :

- l'enseignant et son compte central ;
- l'année académique et le semestre ;
- la formation, le niveau, le parcours et le groupe concernés ;
- l'UE et, lorsque pertinent, l'ECUE ;
- la modalité d'enseignement : CM, TD, TP ou autre modalité institutionnellement définie ;
- la responsabilité exercée : responsable d'UE, enseignant de CM, chargé de TD, chargé de TP, intervenant, surveillant ou membre de jury, selon les habilitations réellement attribuées ;
- les droits précis associés à l'affectation (consultation, émargement, saisie d'un type d'évaluation, transmission, etc.) ;
- les dates d'effet, l'état actif/inactif et, si nécessaire, les limites de période.

**Important :** CM, TD et TP décrivent des modalités pédagogiques, pas des rôles système. Un même enseignant peut assurer le CM d'une UE et les TD d'une autre, ou partager un ECUE avec plusieurs collègues. L'application doit représenter cette pluralité sans supposer qu'un seul enseignant assure toutes les modalités.

Une affectation à un CM ne confère pas automatiquement le droit de modifier les notes de TP, et une affectation à un TD ne confère pas automatiquement le droit de saisir une note d'examen final.

## 3. Navigation et modules fonctionnels

L'espace est accessible sous `/enseignant`. Il dispose d'une navigation dédiée, sans réutiliser la session étudiante.

### ENS-M01 — Tableau de bord enseignant

**Objectif :** donner une vue synthétique de l'activité de l'enseignant.

Contenu :
- identité et informations professionnelles disponibles ;
- année académique et semestre actifs ;
- prochaines séances et changements d'emploi du temps ;
- nombre d'UE/ECUE et groupes affectés ;
- évaluations à préparer ou à saisir ;
- saisies en brouillon, transmissions en attente et retours à traiter ;
- séances d'appel à effectuer ou feuilles d'appel incomplètes ;
- dernières notifications et demandes administratives suivies.

Les indicateurs sont calculés sur les affectations de l'enseignant connecté. Aucun chiffre d'un autre enseignant ne doit être exposé.

### ENS-M02 — Emploi du temps

**Consultation :**
- vue semaine et, si disponible, vue liste ;
- date, heure, durée, salle, campus/site, UE/ECUE, groupe et modalité CM/TD/TP ;
- indication des séances déplacées, annulées ou modifiées ;
- accès au détail d'une séance.

L'enseignant consulte son emploi du temps attribué. Il ne le modifie pas directement dans U-connect, sauf si la plateforme centrale lui délègue explicitement une opération de proposition. Une demande de changement passe sinon par le module de communication/demandes.

### ENS-M03 — Mes enseignements et affectations

**Consultation :**
- liste des UE et ECUE affectés ;
- code, intitulé, crédits à titre informatif, semestre, niveau, parcours et groupes ;
- modalités assurées (CM, TD, TP, autres) ;
- responsabilité et droits attachés à chaque affectation ;
- période de validité et état de l'affectation.

Les crédits et intitulés sont des données de référentiel central. L'enseignant ne les modifie pas.

### ENS-M04 — Groupes et listes d'étudiants

**Consultation limitée :**
- listes des étudiants appartenant aux groupes explicitement affectés ;
- matricule institutionnel, nom, prénom et informations strictement nécessaires à l'activité pédagogique ;
- rattachement au groupe, parcours, niveau et statut d'inscription lorsque l'API les fournit ;
- filtre par UE/ECUE, groupe et séance.

L'enseignant ne dispose pas d'un annuaire global de l'université. Les données personnelles non nécessaires (coordonnées privées, pièces de dossier, données disciplinaires ou médicales) ne sont pas affichées.

### ENS-M05 — Notes et évaluations

Le module distingue les éléments d'évaluation et les états du workflow.

Fonctions :
- consulter les évaluations associées à ses affectations ;
- consulter les étudiants du groupe autorisé ;
- saisir les notes des évaluations pour lesquelles son affectation lui donne explicitement le droit ;
- enregistrer un brouillon et reprendre ultérieurement ;
- contrôler les valeurs (format, plage configurée, doublons, étudiants attendus, complétude) ;
- transmettre un lot à la plateforme centrale ;
- consulter le statut du lot, les erreurs, demandes de correction et décisions de validation ;
- corriger une saisie uniquement si le workflow central autorise la correction et conserve la traçabilité.

Workflow fonctionnel minimal :

`BROUILLON` → `TRANSMIS` → `RECU` → `EN_VALIDATION` → `VALIDE` → `PUBLIE`

États de retour possibles : `A_CORRIGER`, `REJETE`, `ANNULE`. Les noms définitifs seront alignés sur le contrat API central ENS-03.

- `BROUILLON` : visible par l'enseignant habilité uniquement.
- `TRANSMIS/RECU/EN_VALIDATION` : visible dans le suivi enseignant et les services centraux, jamais comme résultat officiel étudiant.
- `VALIDE` : validation enregistrée par l'autorité compétente ; ne signifie pas automatiquement publication.
- `PUBLIE` : état explicite émis/confirmé par la plateforme centrale ; seul cet état rend la note visible côté étudiant.
- Une désactivation du compte enseignant bloque les nouvelles opérations. Elle ne doit ni effacer les transmissions déjà reçues, ni publier ou invalider silencieusement des résultats.

La validation pédagogique, la validation institutionnelle (scolarité/jury selon le processus central) et la publication sont des responsabilités distinctes. Le rôle exact de chaque valideur est défini par la plateforme centrale, pas inventé dans U-connect.

Les notes sont rattachées à une évaluation, une UE/ECUE, une session, une période, un groupe et un étudiant. La formule finale, les coefficients, le report de notes, la compensation, les seuils et la défaillance ne sont pas calculés comme règles officielles par le navigateur. Ils sont fournis ou confirmés par le service central.

### ENS-M06 — Présences et absences

Fonctions :
- ouvrir la feuille d'appel d'une séance réellement affectée ;
- identifier la séance, la date, la modalité, le groupe et les étudiants attendus ;
- enregistrer présent, absent, retard ou statut complémentaire si le référentiel central le prévoit ;
- enregistrer l'appel en brouillon puis le transmettre ;
- consulter l'état de prise en compte et l'historique de ses propres séances ;
- demander une correction après verrouillage selon le processus prévu.

Règle de séparation : l'enseignant constate et transmet la présence/absence. Il ne décide pas de l'acceptation administrative d'un justificatif, d'une dérogation, d'une sanction, d'une exclusion ou d'une défaillance institutionnelle, sauf délégation centrale explicite et documentée.

Les règles de tolérance, les seuils et conséquences sont configurables au niveau central et ne sont pas codés en dur dans l'interface.

### ENS-M07 — Documents pédagogiques

Fonctions possibles :
- déposer des supports associés à une UE/ECUE ou un groupe ;
- classer par type (cours, TD, TP, consigne, bibliographie, autre) ;
- consulter et télécharger les documents autorisés ;
- gérer le statut brouillon/publié/archivé si cette responsabilité est déléguée ;
- voir la date et l'auteur de mise à disposition.

La visibilité aux étudiants dépend de l'état publié et des règles centrales. Les fichiers doivent être contrôlés côté serveur (taille, type réel, droits, stockage, accès), jamais rendus publics par simple URL devinable.

### ENS-M08 — Communications

Fonctions :
- recevoir les communications institutionnelles destinées aux enseignants ou à ses affectations ;
- envoyer un message ou une réponse à un service destinataire autorisé ;
- joindre une référence de cours, séance, lot de notes ou demande ;
- consulter l'historique de ses échanges et leur statut.

Ce module ne donne pas accès à une boîte d'administration générale et ne permet pas à l'enseignant de traiter les dossiers de scolarité.

### ENS-M09 — Demandes aux services et suivi

Exemples de demandes, selon le catalogue réellement ouvert par l'administration :
- correction/proposition de modification d'emploi du temps ;
- signalement d'une affectation manquante ou erronée ;
- demande de réouverture d'une saisie ou d'un lot ;
- demande de correction d'une feuille d'appel ;
- demande de support technique ou administratif.

Chaque demande possède une référence, un type, un objet, une date de création, un statut, un historique horodaté et des réponses. L'enseignant crée et suit ses demandes ; le traitement relève du service central compétent.

### ENS-M10 — Notifications

Notifications relatives aux affectations, séances, changements d'emploi du temps, échéances, retours sur les notes, validations, publications, feuilles d'appel et demandes.

Une notification ne remplace jamais l'état faisant foi dans le module concerné. Les liens profonds doivent être validés côté serveur.

### ENS-M11 — Profil enseignant

Consultation des informations professionnelles transmises par la plateforme : identité, identifiant, statut du compte, établissement, composante, grade/fonction si disponible et coordonnées professionnelles.

Les informations maîtresses et le statut du compte sont gérés dans la plateforme centrale. U-connect ne permet pas de changer localement le rôle, le rattachement institutionnel ou les habilitations.

## 4. États de disponibilité et désactivation

Les opérations sont conditionnées par plusieurs niveaux :

1. compte central actif ;
2. rôle `ENSEIGNANT` présent ;
3. session valide ;
4. affectation active et dans sa période de validité ;
5. droit d'action précis accordé pour la ressource ;
6. période de saisie ouverte et ressource non verrouillée ;
7. service central disponible et opération acceptée.

La désactivation ou suspension centrale du compte bloque l'accès enseignant et les nouvelles écritures dès que l'état est connu/confirmé par le mécanisme d'authentification ou de révocation. Une affectation retirée bloque uniquement les opérations sur le périmètre concerné. Les données et événements déjà transmis restent historisés.

## 5. Exigences transversales

- **Responsive :** mobile, tablette et ordinateur ; aucune fonctionnalité essentielle ne doit être réservée à l'ordinateur.
- **Accessibilité :** navigation clavier, libellés explicites, focus visible, contrastes et états compréhensibles.
- **Traçabilité :** auteur, horodatage, action, ressource, état précédent/nouveau, identifiant de corrélation central lorsque disponible.
- **Sécurité :** autorisations contrôlées côté serveur à chaque lecture et écriture ; ne jamais se fier à un identifiant fourni par le navigateur.
- **Confidentialité :** minimisation des données étudiant et séparation stricte des enseignants.
- **Résilience :** erreurs API compréhensibles, prévention des doubles transmissions, reprise sûre et affichage des états réels.
- **Cohérence :** les données de démonstration portent un marqueur explicite et ne sont jamais confondues avec des données officielles.
- **Compatibilité :** l'espace étudiant existant ne doit subir aucune régression.

## 6. Critères d'acceptation métier

1. Un compte enseignant actif peut se connecter sur une route et une session distinctes des étudiants.
2. Un compte étudiant ne peut pas ouvrir les routes enseignant.
3. Un enseignant ne voit que ses affectations et les groupes qui lui sont attribués.
4. L'accès direct à l'identifiant d'un autre groupe, d'un autre lot ou d'une autre séance est refusé côté serveur.
5. Un enseignant chargé de TD ne peut pas modifier une évaluation réservée au responsable de CM, sauf droit explicite.
6. Un enseignant peut enregistrer un brouillon de notes sans rendre ces notes visibles aux étudiants.
7. La transmission d'un lot ne déclenche jamais à elle seule sa publication.
8. Seul un état de publication confirmé par la plateforme centrale rend les notes visibles dans l'espace étudiant.
9. Une absence enregistrée par l'enseignant ne vaut pas décision sur le justificatif.
10. La désactivation centrale empêche les nouvelles opérations sans supprimer l'historique.
11. Les interfaces restent cohérentes avec la charte U-connect et fonctionnent sur mobile et ordinateur.
12. Les tests de non-régression de l'espace étudiant restent verts.

## 7. Hors périmètre explicite

- création, activation, désactivation et gestion administrative des comptes enseignants ;
- gestion centrale des rôles et permissions ;
- création officielle des UE/ECUE, groupes et affectations ;
- validation administrative/pédagogique institutionnelle et publication officielle des résultats ;
- décision sur justificatifs, sanctions, défaillances et délibérations ;
- édition de l'emploi du temps institutionnel ;
- administration des services et traitement des demandes.

Ces fonctions appartiennent à la plateforme centrale et à ses acteurs habilités.

## 8. Références et points à confirmer

### Références institutionnelles consultées

- Université Abdou Moumouni, « Système LMD » : organisation par semestres, UE, crédits, CM/TD/TP, évaluations, sessions, absences et jurys. https://www.uam.edu.ne/systeme.php
- UAM, même contenu sur le domaine institutionnel secondaire : https://mail.uam.edu.ne/systeme.php
- Présentation de la mise en place du LMD à l'UAM, exemple de maquette faisant apparaître CM, TD, TP, TPE et CCT : https://haqaa3.obreal.org/wp-content/uploads/2025/06/Mise-en-place-LMD-a-UAM-Pr-Bisso1.pdf
- Arrêté nigérien modificatif relatif au cycle Licence (extrait indexé dans la stratégie régionale EMIG) : https://www.cea-emig.ne/wp-content/uploads/2023/12/Strategie_Regionale_EMIG_06_12_2023.pdf

### Réserve réglementaire et divergence à résoudre

Les sources publiques UAM et les textes nationaux consultés donnent des principes utiles, mais ne remplacent pas les textes consolidés, décisions de faculté, maquettes pédagogiques approuvées ni règles de l'année académique concernée.

Une divergence doit être explicitement résolue avant de paramétrer les crédits : la page publique UAM indique 25 heures par crédit (norme REESAO), tandis que l'extrait de l'arrêté nigérien modificatif de 2019, reproduit dans la stratégie régionale EMIG, indique 20 heures par crédit. **Aucune valeur ne doit être codée en dur sur la base de cette seule lecture.** La plateforme centrale et les autorités pédagogiques doivent confirmer la règle applicable par cycle, diplôme et texte en vigueur.

Les valeurs précises (pondérations, seuils, délais, conséquences d'absence, report en session 2, compensation et circuit de validation) doivent être confirmées par les responsables UAM et par les contrats de la plateforme centrale avant activation en production.

## 9. Dépendances à fournir par l'équipe plateforme centrale

- mécanisme JWT, audience/issuer, renouvellement, révocation et état du compte ;
- rôle `ENSEIGNANT` et lien compte ↔ profil enseignant ;
- modèle et endpoints d'affectation UE/ECUE/groupe/modalité/période/droits ;
- référentiels de formation, groupes, étudiants et inscriptions ;
- emploi du temps et séances ;
- évaluations, notes, états de workflow, validation et publication ;
- feuilles d'appel, statuts et verrouillage ;
- documents, stockage et politique d'accès ;
- notifications, messagerie et demandes ;
- identifiants de corrélation et journal d'audit.

Ces éléments seront détaillés dans ENS-03 — Contrat de données et API.
