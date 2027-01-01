"use server";

import { randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { enregistrerHorodatage } from "@/lib/memoire-bornee";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentStudent, SESSION_COOKIE, isSecureRequest, createStudentSession, revokeCurrentStudentSession } from "@/lib/session";
import {
  chercherComptesConnexion,
  effacerTentativeConnexion,
  enregistrerTentativeConnexion,
  getTentativeConnexion,
  marquerToutesNotificationsLues,
} from "@/features/comptes/server/comptes-service";
import {
  creerDemandeDocument,
  getAbsenceEtudiant,
  getDemandesDocumentEnAttente,
  getEtudiantParId,
  mettreAJourJustificatifAbsence,
  referenceDocumentExiste,
} from "@/features/etudiants/server/etudiant-service";
import { createTeacherSession, getCurrentTeacher, revokeCurrentTeacherSession } from "@/lib/teacher-session";
import { verifyPassword } from "@/lib/password";
import { creerSessionChangement } from "@/features/mot-de-passe/server/session-changement";
import { provisoireValide } from "@/features/mot-de-passe/server/service";
import { adapter, type CourseStats } from "@/lib/adapter";
import { cached } from "@/lib/cache";
import {
  getDoctorantAnnouncements,
  getStudentAnnouncements,
  getTeacherAnnouncements,
  markAllAnnouncementsRead,
  markAnnouncementRead,
  markDoctorantAnnouncementRead,
  markTeacherAnnouncementRead,
} from "@/lib/announcements";
import type { LoginState } from "@/lib/login-state";
import {
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  documentDetail,
  toDocumentRow,
  type DocumentRow,
} from "@/lib/documents";

/** Limitation des tentatives : 5 essais, puis 60 s d'attente. Persistée en base (table LoginAttempt) pour survivre à un redémarrage ; repli en mémoire si la table est absente (tests). */
const MAX_ATTEMPTS = 5;
const LOCK_MS = 60_000;

/**
 * Limitation par adresse cliente (en plus du verrou par identifiant) :
 * 20 échecs en 10 minutes bloquent la connexion depuis cette adresse.
 * En mémoire et par instance (voir docs/AUDIT-QUALITE-2027-01.md) ; lue dans
 * X-Forwarded-For (première valeur) ou X-Real-IP, à ne croire que derrière un
 * proxy de confiance. Sans en-tête d'adresse, seule la limite par identifiant
 * s'applique.
 */
const ECHECS_IP = new Map<string, number[]>();
const FENETRE_IP_MS = 10 * 60_000;
const MAX_ECHECS_IP = 20;

async function adresseClient(): Promise<string> {
  try {
    const h = await headers();
    const forwarded = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim();
    return forwarded || (h.get("x-real-ip") ?? "").trim() || "inconnue";
  } catch {
    return "inconnue";
  }
}

function echecsRecentsIp(ip: string, maintenant: number): number[] {
  if (ip === "inconnue") return [];
  const tous = ECHECS_IP.get(ip) ?? [];
  const recents = tous.filter((t) => maintenant - t < FENETRE_IP_MS);
  if (recents.length !== tous.length) {
    enregistrerHorodatage(ECHECS_IP, ip, recents, maintenant, FENETRE_IP_MS);
  }
  return recents;
}

function tropDEssaisPourIp(ip: string, maintenant: number): boolean {
  return echecsRecentsIp(ip, maintenant).length >= MAX_ECHECS_IP;
}

function enregistrerEchecIp(ip: string, maintenant: number): void {
  if (ip === "inconnue") return;
  const recents = echecsRecentsIp(ip, maintenant);
  enregistrerHorodatage(ECHECS_IP, ip, [...recents, maintenant], maintenant, FENETRE_IP_MS);
}

function effacerEchecsIp(ip: string): void {
  if (ip !== "inconnue") ECHECS_IP.delete(ip);
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const identifiant = String(formData.get("identifiant") ?? "").trim();
  const motDePasse = String(formData.get("motDePasse") ?? "");
  const remember = formData.get("remember") === "on";

  if (!identifiant) {
    return {
      error: "Saisissez votre identifiant, votre e-mail ou votre matricule.",
      field: "identifiant",
    };
  }
  if (!motDePasse) {
    return { error: "Saisissez votre mot de passe.", field: "motDePasse" };
  }
  if (identifiant.length > 160 || motDePasse.length > 256) {
    return { error: "Identifiant ou mot de passe incorrect.", field: null };
  }
  const key = identifiant.toLowerCase();
  const keyUpper = identifiant.toUpperCase();
  const now = Date.now();
  const ip = await adresseClient();
  if (tropDEssaisPourIp(ip, now)) {
    return {
      error: "Trop de tentatives depuis cette connexion. Réessayez dans quelques minutes.",
      field: null,
    };
  }
  const record = await getTentativeConnexion(key);
  if (record && record.until > now) {
    const seconds = Math.ceil((record.until - now) / 1000);
    return {
      error: `Trop de tentatives. Réessayez dans ${seconds} seconde${seconds > 1 ? "s" : ""}.`,
      field: null,
    };
  }

  // Portail unique : on cherche le compte étudiant et le compte enseignant.
  let student: {
    id: string;
    passwordHash: string;
    enrollmentStatus: string;
    level: string;
    mustChangePassword?: boolean;
    passwordExpiresAt?: Date | null;
  } | null = null;
  let teacher: {
    id: string;
    teacherNumber: string;
    passwordHash: string;
    mustChangePassword?: boolean;
    passwordExpiresAt?: Date | null;
  } | null = null;
  try {
    [student, teacher] = await chercherComptesConnexion(identifiant, key, keyUpper);
  } catch (error) {
    console.error("loginAction: erreur base de données", error);
    return {
      error: "Le service de connexion est momentanément indisponible. Réessayez dans un instant.",
      field: null,
      retry: true,
    };
  }

  let studentValid = false;
  let teacherValid = false;
  try {
    studentValid = student ? verifyPassword(motDePasse, student.passwordHash) : false;
    teacherValid = teacher ? verifyPassword(motDePasse, teacher.passwordHash) : false;
  } catch (error) {
    console.error("loginAction: erreur de vérification", error);
    return {
      error: "Le service de connexion est momentanément indisponible. Réessayez dans un instant.",
      field: null,
      retry: true,
    };
  }

  if (!studentValid && !teacherValid) {
    const expired = Boolean(record && record.until > 0 && record.until <= now);
    const count = (expired || !record ? 0 : record.count) + 1;
    const until = count >= MAX_ATTEMPTS ? now + LOCK_MS : 0;
    await enregistrerTentativeConnexion(key, count, until);
    enregistrerEchecIp(ip, now);
    return { error: "Identifiant ou mot de passe incorrect.", field: null };
  }
  effacerEchecsIp(ip);

  // Le numéro enseignant (ex. ENS240001) désigne toujours l'espace enseignant.
  const isTeacher =
    teacherValid && teacher && (!studentValid || teacher.teacherNumber.toUpperCase() === keyUpper);

  if (isTeacher && teacher) {
    await effacerTentativeConnexion(key);
    // F2/F5 : mot de passe provisoire → changement obligatoire avant toute session complète.
    if (teacher.mustChangePassword) {
      if (!provisoireValide(teacher.passwordExpiresAt ?? null)) {
        return {
          error: "Votre mot de passe provisoire a expiré. Utilisez « Mot de passe oublié ? » pour demander une réinitialisation.",
          field: null,
        };
      }
      try {
        await revokeCurrentStudentSession();
        await revokeCurrentTeacherSession();
        await creerSessionChangement("ENSEIGNANT", teacher.id);
      } catch (error) {
        console.error("loginAction: erreur de session de changement", error);
        return {
          error: "Le service de connexion est momentanément indisponible. Réessayez dans un instant.",
          field: null,
          retry: true,
        };
      }
      redirect("/mot-de-passe/changer");
    }
    try {
      await revokeCurrentStudentSession();
      await createTeacherSession(teacher.id, remember);
    } catch (error) {
      console.error("loginAction: erreur de création de session enseignant", error);
      return {
        error: "Le service de connexion est momentanément indisponible. Réessayez dans un instant.",
        field: null,
        retry: true,
      };
    }
    redirect("/enseignant");
  }

  if (!student || !studentValid) {
    return { error: "Identifiant ou mot de passe incorrect.", field: null };
  }

  if (student.enrollmentStatus !== "INSCRIT") {
    return {
      error: "Votre compte est en attente de validation par la scolarité. Contactez le service des inscriptions.",
      field: null,
    };
  }

  // F2/F5 : mot de passe provisoire → changement obligatoire avant toute session complète.
  if (student.mustChangePassword) {
    if (!provisoireValide(student.passwordExpiresAt ?? null)) {
      return {
        error: "Votre mot de passe provisoire a expiré. Utilisez « Mot de passe oublié ? » pour demander une réinitialisation.",
        field: null,
      };
    }
    await effacerTentativeConnexion(key);
    try {
      await revokeCurrentTeacherSession();
      await revokeCurrentStudentSession();
      await creerSessionChangement("ETUDIANT", student.id);
    } catch (error) {
      console.error("loginAction: erreur de session de changement", error);
      return {
        error: "Le service de connexion est momentanément indisponible. Réessayez dans un instant.",
        field: null,
        retry: true,
      };
    }
    redirect("/mot-de-passe/changer");
  }

  await effacerTentativeConnexion(key);
  try {
    await revokeCurrentTeacherSession();
    await revokeCurrentStudentSession();
    await createStudentSession(student.id, remember);
  } catch (error) {
    console.error("loginAction: erreur de création de session", error);
    return {
      error: "Le service de connexion est momentanément indisponible. Réessayez dans un instant.",
      field: null,
      retry: true,
    };
  }
  redirect(/^doctorat/i.test(student.level.trim()) ? "/doctorant" : "/tableau-de-bord");
}

export async function logoutAction() {
  await revokeCurrentStudentSession();
  redirect("/connexion");
}

/**
 * Demande de document (prompt Documents & Historique, étapes 1 et 2).
 * - type, année et période validés côté serveur ;
 * - convention de stage : dates obligatoires, fin >= début ;
 * - attestation d'inscription : délivrée tout de suite, date figée ;
 * - demande identique déjà en attente : refusée (409) ;
 * - double tap : la deuxième demande est refusée par le test des doublons.
 */
export async function requestDocumentAction(
  formData: FormData,
): Promise<{ success: boolean; status?: number; request?: DocumentRow; error?: string }> {
  const session = await getCurrentStudent();
  if (!session) return { success: false, status: 401, error: "Session expirée. Reconnectez-vous." };
  const student = await getEtudiantParId(session.id);
  if (!student) return { success: false, status: 401, error: "Session expirée. Reconnectez-vous." };

  const type = String(formData.get("type") ?? "").trim();
  const academicYear = String(formData.get("academicYear") ?? "").trim();
  const scopeRaw = String(formData.get("scope") ?? "").trim();
  const semesterRaw = String(formData.get("semesterCode") ?? "").trim();
  const stageStartRaw = String(formData.get("stageStart") ?? "").trim();
  const stageEndRaw = String(formData.get("stageEnd") ?? "").trim();

  if (!(DOCUMENT_TYPES as readonly string[]).includes(type)) {
    return { success: false, status: 400, error: "Type de document inconnu." };
  }

  const years = await adapter.getYears(student.id);
  if (!/^\d{4}\/\d{4}$/.test(academicYear) || !years.includes(academicYear)) {
    return { success: false, status: 400, error: "Choisissez une année où vous étiez inscrit(e)." };
  }

  // Portée : seulement pour un relevé de notes.
  const scope: string | null =
    type === "RELEVE_NOTES" ? (scopeRaw === "ANNEE" ? "ANNEE" : "SEMESTRE") : null;
  let semesterCode: string | null = null;
  if (type === "RELEVE_NOTES" && scope === "SEMESTRE") {
    const grades = await adapter.getGrades(student.id, academicYear);
    const semesters = [...new Set(grades.map((g) => g.semester))];
    if (!semesters.includes(semesterRaw)) {
      return { success: false, status: 400, error: "Choisissez un semestre de cette année." };
    }
    semesterCode = semesterRaw;
  }

  // Convention de stage : les deux dates sont obligatoires.
  let stageStart: Date | null = null;
  let stageEnd: Date | null = null;
  if (type === "CONVENTION_STAGE") {
    stageStart = isoDay(stageStartRaw);
    stageEnd = isoDay(stageEndRaw);
    if (!stageStart || !stageEnd) {
      return { success: false, status: 400, error: "Indiquez le début et la fin du stage." };
    }
    if (stageEnd.getTime() < stageStart.getTime()) {
      return { success: false, status: 400, error: "La fin du stage doit suivre le début." };
    }
  }

  // Limitation de débit : 10 demandes par heure et par étudiant.
  if (!allowDocRequest(student.id)) {
    return {
      success: false,
      status: 429,
      error: "Trop de demandes. Réessayez dans une heure.",
    };
  }

  const signature = docSignature({ academicYear, scope, semesterCode, stageStart, stageEnd });
  const lockKey = `${student.id}:${type}:${signature}`;
  if (inflightDocRequests.has(lockKey)) {
    return { success: false, status: 409, error: "Une demande identique est déjà en attente." };
  }
  inflightDocRequests.add(lockKey);

  const pending = await getDemandesDocumentEnAttente(student.id, type);
  if (pending.some((p) => docSignature(p) === signature)) {
    inflightDocRequests.delete(lockKey);
    return { success: false, status: 409, error: "Une demande identique est déjà en attente." };
  }

  const detail = documentDetail(
    { type, academicYear, scope, semesterCode, stageStart, stageEnd },
    new Date(),
  );

  // Attestation d'inscription : délivrée immédiatement pour un étudiant inscrit.
  const auto = type === "ATTESTATION_INSCRIPTION" && student.enrollmentStatus === "INSCRIT";
  const now = new Date();
  const serial = auto
    ? `SA-${now.getUTCFullYear()}-${String(100000 + randomInt(900000))}`
    : null;

  // Référence unique de type DOC-xxx.
  let reference = `DOC-${100 + randomInt(900)}`;
  for (let i = 0; i < 5; i++) {
    if (!(await referenceDocumentExiste(reference))) break;
    reference = `DOC-${100 + randomInt(900)}`;
  }

  const created = await creerDemandeDocument({
    reference,
    studentId: student.id,
    type,
    period: detail,
    academicYear,
    scope,
    semesterCode,
    stageStart,
    stageEnd,
    status: auto ? "DISPONIBLE" : "EN_ATTENTE",
    serialNumber: serial,
    processedAt: auto ? now : null,
    deliveredAt: auto ? now : null,
  });

  inflightDocRequests.delete(lockKey);

  await createNotification({
    studentId: student.id,
    type: "DOCUMENT",
    title: auto ? "Document prêt" : "Demande enregistrée",
    body: auto
      ? `${DOCUMENT_TYPE_LABELS[type] ?? "Document"} : votre document est disponible au téléchargement.`
      : `${DOCUMENT_TYPE_LABELS[type] ?? "Document"} : votre demande a été transmise à la scolarité.`,
    link: "/documents",
  });

  revalidatePath("/documents");
  revalidatePath("/historique");
  revalidatePath("/notifications");

  return { success: true, request: toDocumentRow(created) };
}

/** Demandes en cours : bloque le double tap le temps de la création. */
const inflightDocRequests = new Set<string>();

/** Compteur de demandes par étudiant sur une heure glissante. */
const docRequestTimes = new Map<string, number[]>();

function allowDocRequest(studentId: string): boolean {
  const now = Date.now();
  const recent = (docRequestTimes.get(studentId) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= 10) {
    docRequestTimes.set(studentId, recent);
    return false;
  }
  recent.push(now);
  docRequestTimes.set(studentId, recent);
  return true;
}

/** Signature d'une demande : deux demandes de même signature sont identiques. */
function docSignature(d: {
  academicYear: string | null;
  scope: string | null;
  semesterCode: string | null;
  stageStart: Date | string | null;
  stageEnd: Date | string | null;
}): string {
  const day = (v: Date | string | null | undefined) => {
    if (!v) return "";
    const date = v instanceof Date ? v : new Date(v);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
  };
  return [d.academicYear ?? "", d.scope ?? "", d.semesterCode ?? "", day(d.stageStart), day(d.stageEnd)].join("|");
}

/** « 2026-07-01 » → Date UTC, sinon null. */
function isoDay(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Statistiques de promotion : calculées une fois par (année, semestre, matière)
 * et chargées seulement au tap sur une cellule.
 */
export async function courseStatsAction(
  year: string,
  semester: string,
  courseCode: string,
): Promise<{ success: boolean; stats?: CourseStats }> {
  const student = await getCurrentStudent();
  if (!student) return { success: false };
  if (!/^[\w/\-]{1,12}$/.test(year) || !/^S\d{1,2}$/.test(semester) || !/^[A-Za-z0-9\-]{1,16}$/.test(courseCode)) {
    return { success: false };
  }
  const stats = await cached(`stats:${student.id}:${year}:${semester}:${courseCode}`, 5 * 60_000, () =>
    adapter.getCourseStats(student.id, year, semester, courseCode),
  );
  return { success: true, stats };
}

/** Clés d'idempotence déjà traitées (par instance de serveur). */
const justifieSent = new Set<string>();

export async function justifyAbsenceAction(formData: FormData) {
  const studentId = String(formData.get("studentId") ?? "");
  const absenceId = String(formData.get("absenceId") ?? "");
  const motif = String(formData.get("motif") ?? "").trim();
  const comment = String(formData.get("comment") ?? "").trim();
  const session = await getCurrentStudent();
  if (!studentId || !absenceId || !session || session.id !== studentId) {
    return { success: false, error: "Absence introuvable." };
  }
  const absence = await getAbsenceEtudiant(absenceId, studentId);
  if (!absence) {
    return { success: false, error: "Absence introuvable." };
  }
  // Pièces jointes : liste blanche de formats, 10 Mo max, 5 fichiers max.
  const ALLOWED_EXT = ["png", "jpg", "jpeg", "webp", "heic", "heif", "pdf", "doc", "docx", "odt"];
  const MAX_FILES = 5;
  const MAX_BYTES = 10 * 1024 * 1024;
  const entries = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (entries.length > MAX_FILES) {
    return { success: false, error: `Maximum ${MAX_FILES} fichiers.` };
  }
  for (const f of entries) {
    const ext = f.name.toLowerCase().split(".").pop() ?? "";
    if (!ALLOWED_EXT.includes(ext)) {
      return { success: false, error: `Format non accepté : ${f.name}` };
    }
    if (f.size > MAX_BYTES) {
      return { success: false, error: `Fichier trop lourd : ${f.name}` };
    }
  }

  // Idempotence : une même demande envoyée deux fois ne crée qu'un envoi.
  const idempotencyKey = String(formData.get("idempotencyKey") ?? "");
  const guardKey = idempotencyKey ? `justifie:${studentId}:${idempotencyKey}` : null;
  if (guardKey && justifieSent.has(guardKey)) {
    return { success: true, files: entries.length };
  }

  await mettreAJourJustificatifAbsence(absenceId, {
    pending: true,
    justified: false,
    reason: motif ? (comment ? `${motif} — ${comment}` : motif) : comment || absence.reason,
  });
  await createNotification({
    studentId,
    type: "ABSENCE",
    title: "Justificatif déposé",
    body: `Votre justificatif pour l'absence du ${absence.date.toLocaleDateString("fr-FR")} a été transmis à la scolarité.${
      entries.length > 0
        ? ` Pièces jointes : ${entries.map((f) => f.name).join(", ")}.`
        : ""
    }`,
    link: "/absences",
  });
  if (guardKey) justifieSent.add(guardKey);
  revalidatePath("/absences");
  revalidatePath("/notifications");
  return { success: true, files: entries.length };
}

export async function markAllReadAction(formData: FormData) {
  const studentId = String(formData.get("studentId") ?? "");
  if (!studentId) redirect("/connexion");
  await marquerToutesNotificationsLues(studentId);
  revalidatePath("/notifications");
  revalidatePath("/tableau-de-bord");
}

// ---------------------------------------------------------------------------
// Notifications (étape 4) : actions de l'écran « Notifications ».
// Le compteur dénormalisé est tenu par src/lib/notifications.ts.
// ---------------------------------------------------------------------------

import {
  createNotification,
  markAllNotificationsRead,
  markNotificationRead,
  restoreNotificationsRead,
  type NotificationType,
} from "@/lib/notifications";

/** Charge la page suivante de notifications (curseur), pour le défilement. */
export async function loadNotificationsPageAction(cursorId: string | null) {
  const student = await getCurrentStudent();
  if (!student) return { success: false as const, items: [], nextCursor: null as string | null };
  const { getNotificationsPage } = await import("@/lib/notifications");
  const page = await getNotificationsPage(student.id, cursorId);
  return { success: true as const, items: page.items, nextCursor: page.nextCursor };
}

/** Marque UNE notification comme lue (tap sur une ligne). Idempotent. */
export async function markNotificationReadAction(notificationId: string) {
  const student = await getCurrentStudent();
  if (!student) return { success: false, unread: 0 };
  const unread = await markNotificationRead(student.id, notificationId);
  revalidatePath("/notifications");
  revalidatePath("/doctorant/notifications");
  return { success: true, unread };
}

/**
 * « Tout marquer comme lu » (bas de page). Retourne les ids touchés pour que
 * le toast puisse annuler pendant 6 s.
 */
export async function markAllNotificationsReadAction() {
  const student = await getCurrentStudent();
  if (!student) return { success: false, ids: [] as string[], unread: 0 };
  const res = await markAllNotificationsRead(student.id);
  revalidatePath("/notifications");
  revalidatePath("/doctorant/notifications");
  revalidatePath("/tableau-de-bord");
  return { success: true, ids: res.ids, unread: res.unread };
}

/** Annulation du toast : remet non lues les notifications du lot. */
export async function undoMarkAllReadAction(ids: string[]) {
  const student = await getCurrentStudent();
  if (!student) return { success: false, unread: 0 };
  const unread = await restoreNotificationsRead(student.id, ids);
  revalidatePath("/notifications");
  revalidatePath("/doctorant/notifications");
  revalidatePath("/tableau-de-bord");
  return { success: true, unread };
}

/**
 * Crée une notification typée (événements 4.6). Idempotent par dedupeKey.
 * Le lien profond est validé dans createNotification (liste blanche).
 */
export async function createNotificationAction(input: {
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
  targetWeek?: string | null;
  targetSemester?: string | null;
  important?: boolean;
  dedupeKey?: string | null;
}) {
  const student = await getCurrentStudent();
  if (!student) return { success: false };
  const created = await createNotification({ ...input, studentId: student.id });
  if (created) revalidatePath("/notifications");
  return { success: true, created };
}

/** Marque une annonce comme lue (ouverture) : écriture légère, idempotente. */
export async function markAnnouncementReadAction(announcementId: string) {
  const student = await getCurrentStudent();
  if (!student) return { success: false };
  const ok = await markAnnouncementRead(student, announcementId);
  if (ok) revalidatePath("/annonces");
  return { success: ok };
}

/** Marque toutes les annonces ciblées de l'étudiant comme lues. */
export async function markAllAnnouncementsReadAction() {
  const student = await getCurrentStudent();
  if (!student) return { success: false };
  await markAllAnnouncementsRead(student);
  revalidatePath("/annonces");
  const items = await getStudentAnnouncements(student);
  return { success: true, unread: items.filter((a) => !a.read).length };
}

/** Marque une annonce enseignant comme lue. */
export async function markTeacherAnnouncementReadAction(announcementId: string) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return { success: false };
  const ok = await markTeacherAnnouncementRead(teacher.id, announcementId);
  if (ok) revalidatePath("/enseignant/annonces");
  return { success: ok };
}

/** Marque une annonce doctorant comme lue. */
export async function markDoctorantAnnouncementReadAction(announcementId: string) {
  const student = await getCurrentStudent();
  if (!student) return { success: false };
  const ok = await markDoctorantAnnouncementRead(student.id, announcementId);
  if (ok) revalidatePath("/doctorant/annonces");
  return { success: ok };
}
