import { NextResponse } from "next/server";
import { recevoirEvenement } from "@/features/synchronisation/server/sync-service";
import type { EvenementEntrantInput } from "@/features/synchronisation/server/sync-service";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_ID_LENGTH = 200;
const MAX_AUTHOR_LENGTH = 160;

const ENTITES = [
  "configuration",
  "etudiant",
  "compte",
  "inscription",
  "cours",
  "affectation",
  "emploiDuTemps",
  "resultat",
  "absence",
  "convocation",
  "sanction",
  "annonce",
  "note",
  "appel",
  "message",
  "signalement",
  "affectationCentrale",
  "surveillance",
  "presence",
  "incident",
] as const;

type Entite = (typeof ENTITES)[number];
type Operation = EvenementEntrantInput["operation"];

const CHAMPS_REQUIS: Record<Entite, readonly string[]> = {
  configuration: ["document"],
  etudiant: ["studentNumber", "firstName", "lastName", "email", "program", "level", "group", "startYear", "enrollmentStatus"],
  compte: ["studentNumber", "firstName", "lastName", "email", "program", "level", "group", "startYear", "enrollmentStatus"],
  inscription: ["enrollmentStatus"],
  cours: ["code", "title", "teacher", "credits", "semester", "year", "description"],
  affectation: ["teacherId", "courseId", "groupCode", "modality", "academicYear", "semester"],
  emploiDuTemps: ["courseId", "week", "day", "start", "end", "kind", "room", "teacher", "group", "semester", "year"],
  resultat: ["studentId", "courseId", "year", "semester"],
  absence: ["studentId", "date", "start", "end", "kind"],
  convocation: ["studentId", "date", "location", "object", "status"],
  sanction: ["studentId", "date", "motif", "decision", "status"],
  annonce: ["title", "body", "category", "audience"],
  note: ["teacherId", "code", "course", "group", "evaluation", "statut", "notes"],
  appel: ["slotId", "teacherId", "entries"],
  message: ["conversationId", "texte"],
  signalement: ["slotId", "teacherId", "type", "motif"],
  affectationCentrale: ["studentId", "ue", "ueTitre", "type", "groupes", "responsableId", "responsableNom", "du", "au", "statut"],
  surveillance: ["intitule", "ue", "ueTitre", "date", "debut", "fin", "salle", "effectif", "surveillants", "consignes"],
  presence: ["surveillanceId", "etudiantId", "statut"],
  incident: ["surveillanceId", "texte", "creePar"],
};

const CHAMPS_ANNULATION_REQUIS: Partial<Record<Entite, readonly string[]>> = {
  affectation: ["teacherId", "courseId", "groupCode", "modality", "academicYear", "semester"],
  resultat: ["studentId", "courseId", "year", "semester"],
  absence: ["studentId", "date"],
};

const ENTITES_ANNULABLES = new Set<Entite>([
  "etudiant",
  "compte",
  "inscription",
  "affectation",
  "emploiDuTemps",
  "resultat",
  "absence",
  "convocation",
  "sanction",
  "annonce",
]);

const CHAMPS_TEXTE: Partial<Record<Entite, readonly string[]>> = {
  configuration: ["id"],
  etudiant: ["studentNumber", "firstName", "lastName", "email", "program", "level", "group", "startYear", "enrollmentStatus", "profilDonnees", "passwordHash"],
  compte: ["studentNumber", "firstName", "lastName", "email", "program", "level", "group", "startYear", "enrollmentStatus", "profilDonnees", "passwordHash"],
  inscription: ["enrollmentStatus", "program", "level", "group", "startYear"],
  cours: ["code", "title", "teacher", "semester", "year", "description"],
  affectation: ["teacherId", "courseId", "groupCode", "modality", "academicYear", "semester", "status", "responsibility"],
  emploiDuTemps: ["courseId", "kind", "room", "teacher", "group", "semester", "year", "teacherId"],
  resultat: ["studentId", "courseId", "year", "semester", "statutDefaillance", "motifDefaillance", "sourceDefaillance"],
  absence: ["studentId", "courseCode", "ecueCode", "modalite", "statutLmd", "justificatifCode", "kind", "reason"],
  convocation: ["studentId", "reference", "location", "object", "status", "origin", "convenedBy"],
  sanction: ["studentId", "reference", "motif", "decision", "status", "detailedMotif", "appealDelay"],
  annonce: ["title", "body", "category", "audience", "program", "level", "group", "attachmentName", "attachmentUrl", "actionLabel", "actionUrl"],
  note: ["teacherId", "code", "course", "group", "evaluation", "statut"],
  appel: ["slotId", "teacherId"],
  message: ["conversationId", "auteurRole", "auteurId", "texte"],
  signalement: ["slotId", "teacherId", "type", "motif", "status", "proposedRoom", "proposedStart", "proposedEnd", "makeupInfo"],
  affectationCentrale: ["studentId", "ue", "ueTitre", "type", "responsableId", "responsableNom", "du", "au", "statut"],
  surveillance: ["studentId", "teacherId", "intitule", "ue", "ueTitre", "date", "debut", "fin", "salle", "consignes"],
  presence: ["surveillanceId", "etudiantId", "statut", "enregistrePar"],
  incident: ["surveillanceId", "texte", "pieceJointeId", "creePar"],
};

const CHAMPS_DATE: Partial<Record<Entite, readonly string[]>> = {
  emploiDuTemps: ["conductedAt"],
  absence: ["date", "enregistreeLe"],
  convocation: ["date", "deadline"],
  sanction: ["date", "startDate", "endDate"],
  annonce: ["publishedAt"],
  appel: ["recordedAt"],
  message: ["creeLe"],
};

const CHAMPS_NOMBRE: Partial<Record<Entite, readonly string[]>> = {
  cours: ["credits"],
  emploiDuTemps: ["week", "day"],
  resultat: ["cc", "tp", "value", "retake", "jury", "coefficient", "credits"],
  annonce: ["attachmentSize"],
  surveillance: ["effectif"],
  absence: [],
};

const CHAMPS_BOOLEEN: Partial<Record<Entite, readonly string[]>> = {
  emploiDuTemps: ["cancelled", "modified"],
  absence: ["justified", "pending"],
};

function estObjet(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function dateIsoValide(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const datePart = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return false;
  const calendarDate = new Date(`${datePart}T00:00:00.000Z`);
  if (!Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== datePart) {
    return false;
  }
  if (value.length === 10) return true;
  return /^T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value.slice(10))
    && Number.isFinite(Date.parse(value));
}

function heureValide(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function cleValide(request: Request): boolean {
  const envKey = process.env.CENTRAL_API_KEY || process.env.CENTRAL_SYNC_KEY;
  if (!envKey) return false;
  const auth = request.headers.get("authorization") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  const headerKey = request.headers.get("x-central-key");
  const fournie = bearer || headerKey;
  return fournie === envKey;
}

async function lireJsonLimite(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413 | 415; erreur: string }> {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return { ok: false, status: 415, erreur: "TYPE_CONTENU_INVALIDE" };
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return { ok: false, status: 400, erreur: "LONGUEUR_INVALIDE" };
    }
    if (Number(contentLength) > MAX_BODY_BYTES) {
      return { ok: false, status: 413, erreur: "CORPS_TROP_VOLUMINEUX" };
    }
  }

  if (!request.body) return { ok: false, status: 400, erreur: "CORPS_INVALIDE" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, status: 413, erreur: "CORPS_TROP_VOLUMINEUX" };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400, erreur: "CORPS_INVALIDE" };
  }
}

function validerEvenement(value: unknown): value is EvenementEntrantInput {
  if (!estObjet(value)) return false;
  const keysPermises = new Set([
    "idEvenement",
    "entite",
    "idCentral",
    "version",
    "date",
    "operation",
    "donnees",
    "auteur",
    "annule",
  ]);
  if (Object.keys(value).some((key) => !keysPermises.has(key))) return false;
  if (
    typeof value.idEvenement !== "string" ||
    !value.idEvenement.trim() ||
    value.idEvenement.length > MAX_ID_LENGTH ||
    typeof value.idCentral !== "string" ||
    !value.idCentral.trim() ||
    value.idCentral.length > MAX_ID_LENGTH ||
    !Number.isSafeInteger(value.version) ||
    (value.version as number) < 1 ||
    !dateIsoValide(value.date) ||
    typeof value.entite !== "string" ||
    !ENTITES.includes(value.entite as Entite) ||
    typeof value.operation !== "string" ||
    !["creer", "mettre_a_jour", "annuler"].includes(value.operation) ||
    !estObjet(value.donnees)
  ) {
    return false;
  }
  if (value.auteur !== undefined && (typeof value.auteur !== "string" || value.auteur.length > MAX_AUTHOR_LENGTH)) {
    return false;
  }
  if (value.annule !== undefined && typeof value.annule !== "boolean") return false;

  const entite = value.entite as Entite;
  const operation = value.operation as Operation;
  const annulation = operation === "annuler";
  if (value.annule !== undefined && value.annule !== annulation) return false;
  if (annulation && !ENTITES_ANNULABLES.has(entite)) return false;

  const donnees = value.donnees;
  if (Object.keys(donnees).length > 512) return false;
  const requis = annulation
    ? (CHAMPS_ANNULATION_REQUIS[entite] ?? [])
    : CHAMPS_REQUIS[entite];
  if (
    requis.some(
      (key) =>
        !(key in donnees) ||
        donnees[key] === null ||
        (typeof donnees[key] === "string" && !donnees[key].trim()),
    )
  ) return false;

  for (const key of CHAMPS_TEXTE[entite] ?? []) {
    if (
      key in donnees &&
      donnees[key] !== null &&
      (typeof donnees[key] !== "string" || donnees[key].length > 100_000)
    ) return false;
  }
  for (const key of CHAMPS_DATE[entite] ?? []) {
    if (key in donnees && donnees[key] !== null && !dateIsoValide(donnees[key])) return false;
  }
  for (const key of CHAMPS_NOMBRE[entite] ?? []) {
    if (key in donnees && donnees[key] !== null && (typeof donnees[key] !== "number" || !Number.isFinite(donnees[key]))) return false;
  }
  for (const key of CHAMPS_BOOLEEN[entite] ?? []) {
    if (key in donnees && typeof donnees[key] !== "boolean") return false;
  }

  if (entite === "etudiant" || entite === "compte") {
    if (typeof donnees.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donnees.email)) return false;
  }
  if (entite === "emploiDuTemps") {
    if (
      !Number.isInteger(donnees.week) ||
      (donnees.week as number) < 1 ||
      (donnees.week as number) > 53 ||
      !Number.isInteger(donnees.day) ||
      (donnees.day as number) < 1 ||
      (donnees.day as number) > 7
    ) return false;
  }
  if (entite === "note") {
    if (
      !Array.isArray(donnees.notes) ||
      donnees.notes.some(
        (note) =>
          !estObjet(note) ||
          typeof note.etudiantId !== "string" ||
          !note.etudiantId.trim() ||
          (note.valeur !== null &&
            (typeof note.valeur !== "number" ||
              !Number.isFinite(note.valeur) ||
              note.valeur < 0 ||
              note.valeur > 20)),
      )
    ) return false;
  }
  if (entite === "appel") {
    if (
      !Array.isArray(donnees.entries) ||
      donnees.entries.some(
        (entry) =>
          !estObjet(entry) ||
          typeof entry.studentId !== "string" ||
          !entry.studentId.trim() ||
          !["PRESENT", "ABSENT"].includes(String(entry.status)),
      )
    ) return false;
  }
  if (entite === "message" && "pieces" in donnees && !Array.isArray(donnees.pieces)) return false;
  if ((entite === "affectationCentrale" || entite === "surveillance") && "groupes" in donnees && typeof donnees.groupes !== "string") return false;
  if (entite === "presence" && !["PRESENT", "ABSENT"].includes(String(donnees.statut))) return false;

  const pairesHeures: [string, string][] = [
    ["start", "end"],
    ["proposedStart", "proposedEnd"],
  ];
  for (const [debut, fin] of pairesHeures) {
    if (debut in donnees || fin in donnees) {
      if (!heureValide(donnees[debut]) || !heureValide(donnees[fin]) || donnees[debut] >= donnees[fin]) {
        return false;
      }
    }
  }

  return true;
}

export async function POST(request: Request) {
  if (!cleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }

  const corps = await lireJsonLimite(request);
  if (!corps.ok) {
    return NextResponse.json({ erreur: corps.erreur }, { status: corps.status });
  }
  if (!validerEvenement(corps.value)) {
    return NextResponse.json({ erreur: "EVENEMENT_INVALIDE" }, { status: 400 });
  }

  try {
    const resultat = await recevoirEvenement(corps.value);
    return NextResponse.json(resultat, { status: 200 });
  } catch {
    return NextResponse.json({ erreur: "ERREUR_SERVEUR" }, { status: 500 });
  }
}
