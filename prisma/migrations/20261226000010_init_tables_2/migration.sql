-- CreateTable
CREATE TABLE "LoginAttempt" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "until" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "Encadrement" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "niveau" TEXT NOT NULL,
    "annee" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'en_cours',
    "coEncadrants" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Encadrement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EncadrementMembre" (
    "id" TEXT NOT NULL,
    "encadrementId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'co_encadrant',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EncadrementMembre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEncadrement" (
    "id" TEXT NOT NULL,
    "cible" TEXT NOT NULL,
    "cibleId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "acteurId" TEXT NOT NULL,
    "acteurRole" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEncadrement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EncadrementJalon" (
    "id" TEXT NOT NULL,
    "encadrementId" TEXT NOT NULL,
    "intitule" TEXT NOT NULL,
    "echeance" TIMESTAMP(3),
    "libelleDate" TEXT,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "fait" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "EncadrementJalon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReunionEncadrement" (
    "id" TEXT NOT NULL,
    "encadrementId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "debut" TEXT NOT NULL,
    "fin" TEXT NOT NULL,
    "lieuType" TEXT NOT NULL DEFAULT 'salle',
    "lieuLibelle" TEXT NOT NULL,
    "ordreDuJour" TEXT NOT NULL DEFAULT '',
    "statut" TEXT NOT NULL DEFAULT 'proposee',
    "motifAnnulation" TEXT,
    "participants" TEXT NOT NULL DEFAULT '[]',
    "reponses" TEXT NOT NULL DEFAULT '{}',
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReunionEncadrement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "studentId" TEXT,
    "encadrementId" TEXT,
    "adminLabel" TEXT,
    "objet" TEXT NOT NULL DEFAULT '',
    "teacherFolder" TEXT NOT NULL DEFAULT 'reception',
    "studentFolder" TEXT NOT NULL DEFAULT 'reception',
    "teacherStarred" BOOLEAN NOT NULL DEFAULT false,
    "studentStarred" BOOLEAN NOT NULL DEFAULT false,
    "teacherLastReadAt" TIMESTAMP(3),
    "studentLastReadAt" TIMESTAMP(3),
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "auteurRole" TEXT NOT NULL,
    "auteurId" TEXT,
    "texte" TEXT NOT NULL,
    "objet" TEXT NOT NULL DEFAULT '',
    "corpsHtml" TEXT,
    "destinataires" TEXT NOT NULL DEFAULT '[]',
    "copie" TEXT NOT NULL DEFAULT '[]',
    "copieCachee" TEXT NOT NULL DEFAULT '[]',
    "piecesJointes" TEXT NOT NULL DEFAULT '[]',
    "statut" TEXT NOT NULL DEFAULT 'envoye',
    "idempotencyKey" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrouillonMessage" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "filId" TEXT,
    "mode" TEXT NOT NULL DEFAULT 'nouveau',
    "objet" TEXT NOT NULL DEFAULT '',
    "destinataires" TEXT NOT NULL DEFAULT '[]',
    "copie" TEXT NOT NULL DEFAULT '[]',
    "copieCachee" TEXT NOT NULL DEFAULT '[]',
    "corpsHtml" TEXT NOT NULL DEFAULT '',
    "piecesJointes" TEXT NOT NULL DEFAULT '[]',
    "supprimeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrouillonMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnvoiProgramme" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "filId" TEXT,
    "mode" TEXT NOT NULL DEFAULT 'nouveau',
    "objet" TEXT NOT NULL DEFAULT '',
    "destinataires" TEXT NOT NULL DEFAULT '[]',
    "copie" TEXT NOT NULL DEFAULT '[]',
    "copieCachee" TEXT NOT NULL DEFAULT '[]',
    "corpsHtml" TEXT NOT NULL DEFAULT '',
    "piecesJointes" TEXT NOT NULL DEFAULT '[]',
    "envoyerLe" TIMESTAMP(3) NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'programme',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnvoiProgramme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FichierMessage" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "version" TEXT,
    "content" BYTEA,
    "uploadedPar" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EncadrementDossier" (
    "id" TEXT NOT NULL,
    "encadrementId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EncadrementDossier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EncadrementDocument" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'a_relire',
    "noteVersion" TEXT,
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EncadrementDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EncadrementDocumentVersion" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "nomFichier" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "noteVersion" TEXT,
    "content" BYTEA,
    "deposePar" TEXT NOT NULL,
    "deposeParId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EncadrementDocumentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EncadrementDocumentCommentaire" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "auteur" TEXT NOT NULL,
    "auteurRole" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EncadrementDocumentCommentaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherNotification" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'GENERAL',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "important" BOOLEAN NOT NULL DEFAULT false,
    "dedupeKey" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeacherNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportItem" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "parentId" TEXT,
    "parentKey" TEXT NOT NULL DEFAULT 'ROOT',
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER,
    "content" BYTEA,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeachingAssignment" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "groupCode" TEXT NOT NULL,
    "modality" TEXT NOT NULL,
    "responsibility" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "semester" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "permissionCodes" TEXT NOT NULL DEFAULT '[]',
    "evaluationScopes" TEXT NOT NULL DEFAULT '[]',
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeachingAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffectationCentrale" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "ue" TEXT NOT NULL,
    "ueTitre" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "groupes" TEXT NOT NULL DEFAULT '[]',
    "responsableId" TEXT NOT NULL,
    "responsableNom" TEXT NOT NULL,
    "du" TEXT NOT NULL,
    "au" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AffectationCentrale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SurveillanceCentrale" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL DEFAULT '',
    "teacherId" TEXT,
    "intitule" TEXT NOT NULL,
    "ue" TEXT NOT NULL,
    "ueTitre" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "debut" TEXT NOT NULL,
    "fin" TEXT NOT NULL,
    "salle" TEXT NOT NULL,
    "effectif" INTEGER NOT NULL,
    "surveillants" TEXT NOT NULL DEFAULT '[]',
    "consignes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SurveillanceCentrale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvaluationCentrale" (
    "id" TEXT NOT NULL,
    "responsableId" TEXT NOT NULL,
    "ue" TEXT NOT NULL,
    "ueTitre" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'TP',
    "groupe" TEXT NOT NULL,
    "intitule" TEXT NOT NULL,
    "etudiants" TEXT NOT NULL DEFAULT '[]',
    "statut" TEXT NOT NULL DEFAULT 'a_saisir',
    "enregistreLe" TIMESTAMP(3),
    "enregistrePar" TEXT,
    "soumisLe" TIMESTAMP(3),
    "soumisPar" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EvaluationCentrale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NoteEvaluation" (
    "id" TEXT NOT NULL,
    "evaluationId" TEXT NOT NULL,
    "etudiantId" TEXT NOT NULL,
    "valeur" DOUBLE PRECISION,
    "updatedBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NoteEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditNote" (
    "id" TEXT NOT NULL,
    "evaluationId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "acteurId" TEXT NOT NULL,
    "acteurRole" TEXT NOT NULL,
    "affectationId" TEXT,
    "details" TEXT NOT NULL DEFAULT '',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PresenceSurveillance" (
    "id" TEXT NOT NULL,
    "surveillanceId" TEXT NOT NULL,
    "etudiantId" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "enregistrePar" TEXT NOT NULL,
    "enregistreLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PresenceSurveillance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentSurveillance" (
    "id" TEXT NOT NULL,
    "surveillanceId" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "pieceJointeId" TEXT,
    "creePar" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentSurveillance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PresenceSeanceDoctorant" (
    "id" TEXT NOT NULL,
    "seanceId" TEXT NOT NULL,
    "etudiantId" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "enregistrePar" TEXT NOT NULL,
    "enregistreLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PresenceSeanceDoctorant_pkey" PRIMARY KEY ("id")
);

