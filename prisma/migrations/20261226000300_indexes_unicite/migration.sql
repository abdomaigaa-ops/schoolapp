-- CreateIndex
CREATE UNIQUE INDEX "Student_email_key" ON "Student"("email");

-- CreateIndex
CREATE INDEX "Resource_courseId_idx" ON "Resource"("courseId");

-- CreateIndex
CREATE INDEX "DocumentDownload_studentId_idx" ON "DocumentDownload"("studentId");

-- CreateIndex
CREATE INDEX "Filiere_campagneId_idx" ON "Filiere"("campagneId");

