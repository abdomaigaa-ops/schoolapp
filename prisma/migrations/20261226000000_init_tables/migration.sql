-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Student" (
    "id" TEXT NOT NULL,
    "studentNumber" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "program" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "profilDonnees" TEXT NOT NULL DEFAULT 'ECOLE_INGENIEUR',
    "group" TEXT NOT NULL,
    "enrollmentStatus" TEXT NOT NULL,
    "startYear" TEXT NOT NULL,
    "photoUrl" TEXT,
    "unreadNotifs" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Course" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "teacher" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "semester" TEXT NOT NULL,
    "year" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resource" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "url" TEXT NOT NULL,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Grade" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "cc" DOUBLE PRECISION,
    "tp" DOUBLE PRECISION,
    "value" DOUBLE PRECISION,
    "retake" DOUBLE PRECISION,
    "jury" DOUBLE PRECISION,
    "coefficient" DOUBLE PRECISION NOT NULL,
    "credits" INTEGER NOT NULL,
    "semester" TEXT NOT NULL,
    "year" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "statutDefaillance" TEXT NOT NULL DEFAULT 'NORMAL',
    "motifDefaillance" TEXT,
    "sourceDefaillance" TEXT,

    CONSTRAINT "Grade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleSlot" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "week" INTEGER NOT NULL DEFAULT 12,
    "day" INTEGER NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "teacher" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "semester" TEXT NOT NULL,
    "year" TEXT NOT NULL,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "modified" BOOLEAN NOT NULL DEFAULT false,
    "oldRoom" TEXT,
    "oldDay" INTEGER,
    "oldStart" TEXT,
    "oldEnd" TEXT,
    "oldKind" TEXT,
    "creneauId" TEXT,
    "changeOrigin" TEXT,
    "makeupInfo" TEXT,
    "teacherId" TEXT,
    "publicLabel" TEXT,
    "conductedAt" TIMESTAMP(3),
    "conductedById" TEXT,

    CONSTRAINT "ScheduleSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionAttendance" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "recordedById" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleChangeRequest" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "motif" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "proposedRoom" TEXT,
    "proposedDay" INTEGER,
    "proposedStart" TEXT,
    "proposedEnd" TEXT,
    "makeupInfo" TEXT,
    "validatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduleChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentRequest" (
    "id" TEXT NOT NULL,
    "reference" TEXT,
    "studentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "academicYear" TEXT,
    "scope" TEXT,
    "semesterCode" TEXT,
    "stageStart" TIMESTAMP(3),
    "stageEnd" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "serialNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),

    CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentDownload" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentDownload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'GENERAL',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "targetWeek" TEXT,
    "targetSemester" TEXT,
    "important" BOOLEAN NOT NULL DEFAULT false,
    "dedupeKey" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Absence" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "courseCode" TEXT,
    "ecueCode" TEXT,
    "modalite" TEXT,
    "statutLmd" TEXT,
    "enregistreeLe" TIMESTAMP(3),
    "justificatifCode" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "justified" BOOLEAN NOT NULL DEFAULT false,
    "pending" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,

    CONSTRAINT "Absence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditJustificatif" (
    "id" TEXT NOT NULL,
    "absenceId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "ancienStatut" TEXT,
    "nouveauStatut" TEXT NOT NULL,
    "motif" TEXT,
    "par" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditJustificatif_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Convocation" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "location" TEXT NOT NULL,
    "object" TEXT NOT NULL DEFAULT 'Conseil de discipline',
    "reference" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Programmée',
    "origin" TEXT,
    "convenedBy" TEXT,
    "notifiedAt" TIMESTAMP(3),
    "deadline" TIMESTAMP(3),
    "autoFromAbsences" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Convocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sanction" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "motif" TEXT NOT NULL,
    "reference" TEXT,
    "decision" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "detailedMotif" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "appealDelay" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sanction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campagne" (
    "id" TEXT NOT NULL,
    "ouvertureLe" TIMESTAMP(3) NOT NULL,
    "clotureLe" TIMESTAMP(3) NOT NULL,
    "niveauxConcernes" TEXT NOT NULL,

    CONSTRAINT "Campagne_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Filiere" (
    "id" TEXT NOT NULL,
    "campagneId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "Filiere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Announcement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "category" TEXT NOT NULL DEFAULT 'INFORMATION',
    "audience" TEXT NOT NULL DEFAULT 'STUDENT',
    "program" TEXT,
    "level" TEXT,
    "group" TEXT,
    "attachmentName" TEXT,
    "attachmentSize" INTEGER,
    "attachmentUrl" TEXT,
    "actionLabel" TEXT,
    "actionUrl" TEXT,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnouncementRead" (
    "id" TEXT NOT NULL,
    "announcementId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnouncementRead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnouncementReadTeacher" (
    "id" TEXT NOT NULL,
    "announcementId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnouncementReadTeacher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnouncementReadDoctorant" (
    "id" TEXT NOT NULL,
    "announcementId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnouncementReadDoctorant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassementValide" (
    "campagneId" TEXT NOT NULL,
    "etudiantId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "ordre" TEXT NOT NULL,
    "valideLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassementValide_pkey" PRIMARY KEY ("campagneId","etudiantId","version")
);

-- CreateTable
CREATE TABLE "CompteurAbsence" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "ecueCode" TEXT NOT NULL,
    "codeModule" TEXT NOT NULL,
    "modalite" TEXT NOT NULL,
    "tolerance" INTEGER,
    "nonJustifiees" INTEGER NOT NULL DEFAULT 0,
    "comptees" INTEGER NOT NULL DEFAULT 0,
    "enAttente" INTEGER NOT NULL DEFAULT 0,
    "justifiees" INTEGER NOT NULL DEFAULT 0,
    "refusees" INTEGER NOT NULL DEFAULT 0,
    "consequence" TEXT,
    "defaillant" BOOLEAN NOT NULL DEFAULT false,
    "bloqueValidationMatiere" BOOLEAN NOT NULL DEFAULT false,
    "bloqueModule" BOOLEAN NOT NULL DEFAULT false,
    "bloqueCompensation" BOOLEAN NOT NULL DEFAULT false,
    "echeanceJustif" TIMESTAMP(3),
    "delaiDepasse" BOOLEAN NOT NULL DEFAULT false,
    "niveau" TEXT NOT NULL DEFAULT 'VERT',
    "majLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompteurAbsence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HoraireGrille" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "fuseau" TEXT NOT NULL DEFAULT 'Africa/Niamey',
    "etablissement" TEXT,
    "faculte" TEXT,
    "departement" TEXT,
    "periode" TEXT,
    "valideDu" TEXT NOT NULL,
    "valideAu" TEXT NOT NULL,
    "jours" TEXT NOT NULL DEFAULT '[1,2,3,4,5,6]',
    "elements" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HoraireGrille_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Teacher" (
    "id" TEXT NOT NULL,
    "teacherNumber" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "roleCode" TEXT NOT NULL DEFAULT 'ENSEIGNANT',
    "gradeCode" TEXT,
    "accountStatus" TEXT NOT NULL DEFAULT 'ACTIF',
    "profileDonnees" TEXT NOT NULL DEFAULT 'UNIVERSITE_LMD',
    "etablissement" TEXT,
    "faculte" TEXT,
    "departement" TEXT,
    "periode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "unreadNotifs" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Teacher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherSession" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "TeacherSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentSession" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "StudentSession_pkey" PRIMARY KEY ("id")
);

