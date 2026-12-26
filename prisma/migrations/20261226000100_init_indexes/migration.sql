-- CreateIndex
CREATE UNIQUE INDEX "Student_studentNumber_key" ON "Student"("studentNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Course_code_key" ON "Course"("code");

-- CreateIndex
CREATE INDEX "Grade_studentId_year_idx" ON "Grade"("studentId", "year");

-- CreateIndex
CREATE INDEX "Grade_studentId_year_semester_idx" ON "Grade"("studentId", "year", "semester");

-- CreateIndex
CREATE INDEX "ScheduleSlot_teacherId_year_week_idx" ON "ScheduleSlot"("teacherId", "year", "week");

-- CreateIndex
CREATE INDEX "SessionAttendance_studentId_idx" ON "SessionAttendance"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "SessionAttendance_slotId_studentId_key" ON "SessionAttendance"("slotId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleChangeRequest_reference_key" ON "ScheduleChangeRequest"("reference");

-- CreateIndex
CREATE INDEX "ScheduleChangeRequest_teacherId_createdAt_idx" ON "ScheduleChangeRequest"("teacherId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRequest_reference_key" ON "DocumentRequest"("reference");

-- CreateIndex
CREATE INDEX "DocumentRequest_studentId_createdAt_idx" ON "DocumentRequest"("studentId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "DocumentDownload_requestId_at_idx" ON "DocumentDownload"("requestId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

-- CreateIndex
CREATE INDEX "Notification_studentId_createdAt_idx" ON "Notification"("studentId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Notification_studentId_readAt_createdAt_idx" ON "Notification"("studentId", "readAt", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Absence_studentId_date_idx" ON "Absence"("studentId", "date");

-- CreateIndex
CREATE INDEX "Absence_studentId_ecueCode_modalite_idx" ON "Absence"("studentId", "ecueCode", "modalite");

-- CreateIndex
CREATE INDEX "AuditJustificatif_absenceId_creeLe_idx" ON "AuditJustificatif"("absenceId", "creeLe");

-- CreateIndex
CREATE INDEX "AuditJustificatif_studentId_creeLe_idx" ON "AuditJustificatif"("studentId", "creeLe");

-- CreateIndex
CREATE UNIQUE INDEX "Convocation_reference_key" ON "Convocation"("reference");

-- CreateIndex
CREATE INDEX "Convocation_studentId_date_idx" ON "Convocation"("studentId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Sanction_reference_key" ON "Sanction"("reference");

-- CreateIndex
CREATE INDEX "Sanction_studentId_date_idx" ON "Sanction"("studentId", "date");

-- CreateIndex
CREATE INDEX "Announcement_publishedAt_idx" ON "Announcement"("publishedAt");

-- CreateIndex
CREATE INDEX "Announcement_audience_publishedAt_idx" ON "Announcement"("audience", "publishedAt");

-- CreateIndex
CREATE INDEX "Announcement_program_level_group_idx" ON "Announcement"("program", "level", "group");

-- CreateIndex
CREATE INDEX "AnnouncementRead_studentId_idx" ON "AnnouncementRead"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "AnnouncementRead_announcementId_studentId_key" ON "AnnouncementRead"("announcementId", "studentId");

-- CreateIndex
CREATE INDEX "AnnouncementReadTeacher_teacherId_idx" ON "AnnouncementReadTeacher"("teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "AnnouncementReadTeacher_announcementId_teacherId_key" ON "AnnouncementReadTeacher"("announcementId", "teacherId");

-- CreateIndex
CREATE INDEX "AnnouncementReadDoctorant_studentId_idx" ON "AnnouncementReadDoctorant"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "AnnouncementReadDoctorant_announcementId_studentId_key" ON "AnnouncementReadDoctorant"("announcementId", "studentId");

-- CreateIndex
CREATE INDEX "CompteurAbsence_studentId_ecueCode_idx" ON "CompteurAbsence"("studentId", "ecueCode");

-- CreateIndex
CREATE UNIQUE INDEX "CompteurAbsence_studentId_ecueCode_modalite_key" ON "CompteurAbsence"("studentId", "ecueCode", "modalite");

-- CreateIndex
CREATE INDEX "HoraireGrille_etablissement_faculte_departement_periode_val_idx" ON "HoraireGrille"("etablissement", "faculte", "departement", "periode", "valideDu", "valideAu");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_teacherNumber_key" ON "Teacher"("teacherNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_email_key" ON "Teacher"("email");

-- CreateIndex
CREATE INDEX "Teacher_profileDonnees_accountStatus_idx" ON "Teacher"("profileDonnees", "accountStatus");

-- CreateIndex
CREATE UNIQUE INDEX "TeacherSession_tokenHash_key" ON "TeacherSession"("tokenHash");

-- CreateIndex
CREATE INDEX "TeacherSession_teacherId_expiresAt_idx" ON "TeacherSession"("teacherId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudentSession_tokenHash_key" ON "StudentSession"("tokenHash");

-- CreateIndex
CREATE INDEX "StudentSession_studentId_expiresAt_idx" ON "StudentSession"("studentId", "expiresAt");

-- CreateIndex
CREATE INDEX "Encadrement_teacherId_niveau_idx" ON "Encadrement"("teacherId", "niveau");

-- CreateIndex
CREATE INDEX "Encadrement_studentId_idx" ON "Encadrement"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "Encadrement_teacherId_studentId_key" ON "Encadrement"("teacherId", "studentId");

-- CreateIndex
CREATE INDEX "EncadrementMembre_teacherId_idx" ON "EncadrementMembre"("teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "EncadrementMembre_encadrementId_teacherId_key" ON "EncadrementMembre"("encadrementId", "teacherId");

-- CreateIndex
CREATE INDEX "AuditEncadrement_cibleId_creeLe_idx" ON "AuditEncadrement"("cibleId", "creeLe");

-- CreateIndex
CREATE INDEX "EncadrementJalon_encadrementId_ordre_idx" ON "EncadrementJalon"("encadrementId", "ordre");

-- CreateIndex
CREATE UNIQUE INDEX "ReunionEncadrement_idempotencyKey_key" ON "ReunionEncadrement"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ReunionEncadrement_encadrementId_date_idx" ON "ReunionEncadrement"("encadrementId", "date");

-- CreateIndex
CREATE INDEX "ReunionEncadrement_teacherId_date_idx" ON "ReunionEncadrement"("teacherId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_encadrementId_key" ON "Conversation"("encadrementId");

-- CreateIndex
CREATE INDEX "Conversation_teacherId_lastMessageAt_idx" ON "Conversation"("teacherId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "Conversation_studentId_lastMessageAt_idx" ON "Conversation"("studentId", "lastMessageAt");

-- CreateIndex
CREATE UNIQUE INDEX "Message_idempotencyKey_key" ON "Message"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Message_conversationId_creeLe_idx" ON "Message"("conversationId", "creeLe");

-- CreateIndex
CREATE INDEX "BrouillonMessage_teacherId_updatedAt_idx" ON "BrouillonMessage"("teacherId", "updatedAt");

-- CreateIndex
CREATE INDEX "BrouillonMessage_supprimeLe_idx" ON "BrouillonMessage"("supprimeLe");

-- CreateIndex
CREATE INDEX "EnvoiProgramme_teacherId_statut_envoyerLe_idx" ON "EnvoiProgramme"("teacherId", "statut", "envoyerLe");

-- CreateIndex
CREATE INDEX "FichierMessage_createdAt_idx" ON "FichierMessage"("createdAt");

-- CreateIndex
CREATE INDEX "EncadrementDossier_encadrementId_idx" ON "EncadrementDossier"("encadrementId");

-- CreateIndex
CREATE UNIQUE INDEX "EncadrementDossier_encadrementId_nom_key" ON "EncadrementDossier"("encadrementId", "nom");

-- CreateIndex
CREATE INDEX "EncadrementDocument_dossierId_createdAt_idx" ON "EncadrementDocument"("dossierId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EncadrementDocumentVersion_documentId_numero_key" ON "EncadrementDocumentVersion"("documentId", "numero");

-- CreateIndex
CREATE INDEX "EncadrementDocumentCommentaire_documentId_createdAt_idx" ON "EncadrementDocumentCommentaire"("documentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TeacherNotification_dedupeKey_key" ON "TeacherNotification"("dedupeKey");

-- CreateIndex
CREATE INDEX "TeacherNotification_teacherId_createdAt_idx" ON "TeacherNotification"("teacherId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "TeacherNotification_teacherId_readAt_createdAt_idx" ON "TeacherNotification"("teacherId", "readAt", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "SupportItem_courseId_parentId_idx" ON "SupportItem"("courseId", "parentId");

-- CreateIndex
CREATE INDEX "SupportItem_createdById_idx" ON "SupportItem"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "SupportItem_courseId_parentKey_kind_nameKey_key" ON "SupportItem"("courseId", "parentKey", "kind", "nameKey");

-- CreateIndex
CREATE INDEX "TeachingAssignment_teacherId_status_academicYear_semester_idx" ON "TeachingAssignment"("teacherId", "status", "academicYear", "semester");

-- CreateIndex
CREATE INDEX "TeachingAssignment_courseId_groupCode_academicYear_semester_idx" ON "TeachingAssignment"("courseId", "groupCode", "academicYear", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "TeachingAssignment_teacherId_courseId_groupCode_modality_ac_key" ON "TeachingAssignment"("teacherId", "courseId", "groupCode", "modality", "academicYear", "semester");

-- CreateIndex
CREATE INDEX "AffectationCentrale_studentId_statut_idx" ON "AffectationCentrale"("studentId", "statut");

-- CreateIndex
CREATE INDEX "SurveillanceCentrale_studentId_date_idx" ON "SurveillanceCentrale"("studentId", "date");

-- CreateIndex
CREATE INDEX "EvaluationCentrale_ue_groupe_idx" ON "EvaluationCentrale"("ue", "groupe");

-- CreateIndex
CREATE UNIQUE INDEX "NoteEvaluation_evaluationId_etudiantId_key" ON "NoteEvaluation"("evaluationId", "etudiantId");

-- CreateIndex
CREATE INDEX "AuditNote_evaluationId_creeLe_idx" ON "AuditNote"("evaluationId", "creeLe");

-- CreateIndex
CREATE UNIQUE INDEX "PresenceSurveillance_surveillanceId_etudiantId_key" ON "PresenceSurveillance"("surveillanceId", "etudiantId");

-- CreateIndex
CREATE INDEX "IncidentSurveillance_surveillanceId_idx" ON "IncidentSurveillance"("surveillanceId");

-- CreateIndex
CREATE INDEX "PresenceSeanceDoctorant_seanceId_idx" ON "PresenceSeanceDoctorant"("seanceId");

-- CreateIndex
CREATE INDEX "PresenceSeanceDoctorant_etudiantId_idx" ON "PresenceSeanceDoctorant"("etudiantId");

-- CreateIndex
CREATE UNIQUE INDEX "PresenceSeanceDoctorant_seanceId_etudiantId_key" ON "PresenceSeanceDoctorant"("seanceId", "etudiantId");

