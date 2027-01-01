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
  "semaine",
  "periodeSurveillance",
  "campagne",
  "enseignant",
  "grille",
  "inscriptionAnnuelle",
  "formation",
  "versionProgramme",
  "versionProgrammeAnnee",
  "niveau",
  "niveauSemestre",
  "semestre",
  "ue",
  "ecue",
  "groupe",
  "evaluation",
] as const;

type Entite = (typeof ENTITES)[number];
type Operation = EvenementEntrantInput["operation"];

const CHAMPS_REQUIS: Record<Entite, readonly string[]> = {
  configuration: ["document"],
  etudiant: ["studentNumber", "firstName", "lastName", "email"],
  compte: ["studentNumber", "firstName", "lastName", "email"],
  inscription: ["enrollmentStatus"],
  cours: ["code", "title", "teacher", "credits", "semester", "year", "description"],
  affectation: ["teacherId", "courseId", "groupCode", "modality", "academicYear", "semester"],
  emploiDuTemps: ["courseId", "week", "day", "start", "end", "kind", "room", "teacher", "group", "semester", "year"],
  resultat: ["studentId", "courseId", "year", "semester", "coefficient", "credits"],
  absence: ["studentId", "date", "start", "end", "kind"],
  convocation: ["studentId", "date", "location", "object", "status"],
  sanction: ["studentId", "date", "motif", "decision", "status"],
  annonce: ["title", "body", "category", "audience"],
  note: ["teacherId", "code", "course", "group", "evaluation", "type", "statut", "notes"],
  appel: ["slotId", "teacherId", "entries"],
  message: ["conversationId", "texte"],
  signalement: ["slotId", "teacherId", "type", "motif"],
  affectationCentrale: ["studentId", "ue", "ueTitre", "type", "groupes", "responsableId", "responsableNom", "du", "au", "statut"],
  surveillance: ["intitule", "ue", "ueTitre", "date", "debut", "fin", "salle", "effectif", "surveillants", "consignes"],
  presence: ["surveillanceId", "etudiantId", "statut"],
  incident: ["surveillanceId", "texte", "creePar"],
  semaine: ["semestre", "numero", "dateDebut", "dateFin"],
  periodeSurveillance: ["du", "au"],
  campagne: ["ouvertureLe", "clotureLe", "niveauxConcernes", "filieres"],
  enseignant: ["teacherNumber", "firstName", "lastName", "email"],
  grille: ["version", "fuseau", "jours", "creneaux", "pauses", "valideDu", "valideAu"],
  inscriptionAnnuelle: ["studentId", "formationId", "niveauId", "anneeId", "statut"],
  formation: ["code", "libelle"],
  versionProgramme: ["formationId"],
  versionProgrammeAnnee: ["versionProgrammeId", "anneeId"],
  niveau: ["formationId", "versionProgrammeId", "code", "libelle"],
  niveauSemestre: ["niveauId", "semestreId"],
  semestre: ["anneeId", "code", "libelle"],
  ue: ["semestreId", "code", "libelle"],
  ecue: ["ueId", "code", "libelle"],
  groupe: ["niveauId", "versionProgrammeId", "anneeId", "code", "libelle", "type"],
  evaluation: ["responsableId", "code", "course", "group", "evaluation", "type", "statut", "notes"],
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
  "cours",
  "emploiDuTemps",
  "resultat",
  "absence",
  "convocation",
  "sanction",
  "annonce",
  "semaine",
  "periodeSurveillance",
  "campagne",
  "inscriptionAnnuelle",
  "formation",
  "versionProgramme",
  "versionProgrammeAnnee",
  "niveau",
  "niveauSemestre",
  "semestre",
  "ue",
  "ecue",
  "groupe",
  "evaluation",
]);

const CHAMPS_TEXTE: Partial<Record<Entite, readonly string[]>> = {
  configuration: ["id"],
  etudiant: ["studentNumber", "firstName", "lastName", "email", "program", "level", "group", "startYear", "enrollmentStatus", "profilDonnees", "passwordHash"],
  compte: ["studentNumber", "firstName", "lastName", "email", "program", "level", "group", "startYear", "enrollmentStatus", "profilDonnees", "passwordHash"],
  inscription: ["enrollmentStatus", "program", "level", "group", "startYear"],
  cours: ["code", "title", "teacher", "semester", "year", "description"],
  affectation: ["teacherId", "courseId", "groupCode", "modality", "academicYear", "semester", "status", "responsibility"],
  emploiDuTemps: ["courseId", "kind", "room", "teacher", "group", "semester", "year", "teacherId"],
  resultat: ["studentId", "courseId", "year", "semester", "statutDefaillance", "motifDefaillance", "sourceDefaillance", "targetType", "targetId"],
  absence: ["studentId", "courseCode", "ecueCode", "modalite", "statutLmd", "justificatifCode", "kind", "reason"],
  convocation: ["studentId", "reference", "location", "object", "status", "origin", "convenedBy"],
  sanction: ["studentId", "reference", "motif", "decision", "status", "detailedMotif", "appealDelay"],
  annonce: ["title", "body", "category", "audience", "program", "level", "group", "attachmentName", "attachmentUrl", "actionLabel", "actionUrl"],
  note: ["teacherId", "code", "course", "group", "evaluation", "statut", "type", "targetType", "targetId", "session"],
  appel: ["slotId", "teacherId"],
  message: ["conversationId", "auteurRole", "auteurId", "texte"],
  signalement: ["slotId", "teacherId", "type", "motif", "status", "proposedRoom", "proposedStart", "proposedEnd", "makeupInfo"],
  affectationCentrale: ["studentId", "ue", "ueTitre", "type", "responsableId", "responsableNom", "du", "au", "statut"],
  surveillance: ["studentId", "teacherId", "intitule", "ue", "ueTitre", "date", "debut", "fin", "salle", "consignes"],
  presence: ["surveillanceId", "etudiantId", "statut", "enregistrePar"],
  incident: ["surveillanceId", "texte", "pieceJointeId", "creePar"],
  semaine: ["semestre"],
  periodeSurveillance: ["libelle"],
  campagne: [],
  enseignant: ["teacherNumber", "firstName", "lastName", "email", "personalEmail", "roleCode", "gradeCode", "accountStatus", "profilDonnees", "etablissement", "faculte", "departement", "periode"],
  grille: ["version", "fuseau", "etablissement", "faculte", "departement", "periode"],
  inscriptionAnnuelle: ["studentId", "formationId", "niveauId", "anneeId", "groupeTdId", "groupeTpId", "statut"],
  formation: ["code", "libelle", "description", "statut", "motifAnnulation"],
  versionProgramme: ["formationId", "code", "libelle", "statut", "motifAnnulation"],
  versionProgrammeAnnee: ["versionProgrammeId", "anneeId", "statut"],
  niveau: ["formationId", "versionProgrammeId", "code", "libelle", "statut", "motifAnnulation"],
  niveauSemestre: ["niveauId", "semestreId"],
  semestre: ["anneeId", "code", "libelle", "statut", "motifAnnulation"],
  ue: ["semestreId", "code", "libelle", "statut", "motifAnnulation"],
  ecue: ["ueId", "code", "libelle", "description", "statut", "motifAnnulation"],
  groupe: ["niveauId", "versionProgrammeId", "anneeId", "code", "libelle", "type", "statut", "motifAnnulation"],
  evaluation: ["responsableId", "code", "course", "group", "evaluation", "statut", "type", "targetType", "targetId", "session"],
};

const CHAMPS_DATE: Partial<Record<Entite, readonly string[]>> = {
  emploiDuTemps: ["conductedAt"],
  absence: ["date", "enregistreeLe"],
  convocation: ["date", "deadline"],
  sanction: ["date", "startDate", "endDate"],
  annonce: ["publishedAt", "pinnedUntil"],
  appel: ["recordedAt"],
  message: ["creeLe"],
  semaine: ["dateDebut", "dateFin"],
  periodeSurveillance: ["du", "au"],
  campagne: ["ouvertureLe", "clotureLe"],
  enseignant: ["motDePasseExpireLe"],
  grille: ["valideDu", "valideAu"],
  inscriptionAnnuelle: ["dateDebut", "dateFin"],
};

const CHAMPS_NOMBRE: Partial<Record<Entite, readonly string[]>> = {
  cours: ["credits"],
  emploiDuTemps: ["week", "day"],
  resultat: ["cc", "tp", "value", "retake", "jury", "coefficient", "credits"],
  annonce: ["attachmentSize"],
  surveillance: ["effectif"],
  absence: [],
  semaine: ["numero"],
  note: ["version", "sequence"],
  evaluation: ["version", "sequence"],
  niveau: ["ordre"],
  niveauSemestre: ["ordre"],
  semestre: ["ordre"],
  ue: ["credits", "coefficient"],
  ecue: ["credits", "coefficient"],
};

const CHAMPS_BOOLEEN: Partial<Record<Entite, readonly string[]>> = {
  emploiDuTemps: ["cancelled", "modified"],
  absence: ["justified", "pending"],
  annonce: ["pinned"],
  semaine: ["affichee"],
  periodeSurveillance: ["active"],
};

function estObjet(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Cible d'un résultat ou d'une évaluation : UE ou ECUE, toujours avec son identifiant. */
function cibleValide(donnees: Record<string, unknown>): boolean {
  const aType = "targetType" in donnees && donnees.targetType !== null && donnees.targetType !== undefined;
  const aId = "targetId" in donnees && donnees.targetId !== null && donnees.targetId !== undefined;
  if (!aType && !aId) return true;
  if (!aType || !aId) return false;
  if (!["UE", "ECUE"].includes(String(donnees.targetType).trim().toUpperCase())) return false;
  return typeof donnees.targetId === "string" && donnees.targetId.trim().length > 0 && donnees.targetId.length <= MAX_ID_LENGTH;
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

  if (!annulation && entite === "enseignant" && "affiliations" in donnees) {
    // Affiliations institutionnelles : liste de { facultyId, facultyLabel,
    // departmentId, departmentLabel }. Sans donnée, aucun rattachement affiché.
    const affiliations = donnees.affiliations;
    if (!Array.isArray(affiliations) || affiliations.length > 100) return false;
    const clesPermises = ["facultyId", "facultyLabel", "departmentId", "departmentLabel"];
    const texteOuNull = (v: unknown): boolean => v === null || (typeof v === "string" && v.trim().length > 0 && v.length <= MAX_ID_LENGTH);
    for (const item of affiliations) {
      if (!estObjet(item)) return false;
      if (Object.keys(item).some((cle) => !clesPermises.includes(cle))) return false;
      if (!("facultyId" in item) || typeof item.facultyId !== "string" || !item.facultyId.trim() || item.facultyId.length > MAX_ID_LENGTH) return false;
      if (!("facultyLabel" in item) || typeof item.facultyLabel !== "string" || !item.facultyLabel.trim() || item.facultyLabel.length > MAX_ID_LENGTH) return false;
      if (!("departmentId" in item) || !texteOuNull(item.departmentId)) return false;
      if (!("departmentLabel" in item) || !texteOuNull(item.departmentLabel)) return false;
    }
  }
  if (!annulation && (entite === "etudiant" || entite === "compte" || entite === "enseignant")) {
    if (typeof donnees.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donnees.email)) return false;
    if ("personalEmail" in donnees && donnees.personalEmail !== null && (typeof donnees.personalEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donnees.personalEmail))) return false;
    // Mot de passe provisoire : 10 caractères minimum et expiration fixée par le central.
    if ("motDePasseProvisoire" in donnees && donnees.motDePasseProvisoire !== null) {
      const mdp = donnees.motDePasseProvisoire;
      if (typeof mdp !== "string" || mdp.length < 10 || mdp.length > 200) return false;
      if (!("motDePasseExpireLe" in donnees) || !dateIsoValide(donnees.motDePasseExpireLe)) return false;
    }
  }
  if (!annulation && entite === "semaine") {
    const numero = donnees.numero;
    // Semaine pédagogique : numéro à partir de 1, sans plafond (pas une semaine ISO).
    if (typeof numero !== "number" || !Number.isInteger(numero) || numero < 1) return false;
    if (typeof donnees.semestre !== "string" || donnees.semestre.length > 20) return false;
    if (String(donnees.dateDebut).slice(0, 10) > String(donnees.dateFin).slice(0, 10)) return false;
  }
  if (!annulation && entite === "periodeSurveillance") {
    if (String(donnees.du).slice(0, 10) > String(donnees.au).slice(0, 10)) return false;
  }
  if (!annulation && entite === "campagne") {
    if (Date.parse(String(donnees.ouvertureLe)) >= Date.parse(String(donnees.clotureLe))) return false;
    const niveaux = donnees.niveauxConcernes;
    if (!(typeof niveaux === "string" && niveaux.trim()) && !(Array.isArray(niveaux) && niveaux.length > 0 && niveaux.every((n) => typeof n === "string" && n.trim()))) return false;
    const filieres = donnees.filieres;
    if (!Array.isArray(filieres) || filieres.length === 0 || filieres.length > 100) return false;
    if (filieres.some((f) => !estObjet(f) || typeof f.nom !== "string" || !f.nom.trim())) return false;
  }
  if (entite === "emploiDuTemps") {
    if (
      !Number.isInteger(donnees.week) ||
      (donnees.week as number) < 1 ||
      !Number.isInteger(donnees.day) ||
      (donnees.day as number) < 1 ||
      (donnees.day as number) > 7
    ) return false;
  }
  if ((entite === "resultat" || entite === "note") && !cibleValide(donnees)) return false;
  if (!annulation && entite === "inscriptionAnnuelle") {
    if (!["Active", "Suspendue", "Annulee", "Cloturee"].includes(String(donnees.statut))) return false;
  }
  if (!annulation && entite === "grille") {
    const jours = donnees.jours;
    // Jours de la semaine pédagogique : 1 (lundi) à 6 (samedi).
    const jourValide = (j: unknown): boolean => {
      if (typeof j === "number") return Number.isInteger(j) && j >= 1 && j <= 6;
      if (!estObjet(j)) return false;
      if (typeof j.idCentral !== "string" || !j.idCentral.trim()) return false;
      if (typeof j.libelle !== "string" || !j.libelle.trim()) return false;
      return Number.isInteger(j.ordre) && (j.ordre as number) >= 1 && (j.ordre as number) <= 6;
    };
    // Portée par identifiants (établissement, faculté, département, période).
    for (const cle of ["etablissement", "faculte", "departement", "periode"] as const) {
      const valeur = donnees[cle];
      if (valeur !== undefined && valeur !== null && (typeof valeur !== "string" || !valeur.trim() || valeur.length > MAX_ID_LENGTH)) {
        return false;
      }
    }
    if (!Array.isArray(jours) || jours.length === 0 || jours.some((j) => !jourValide(j))) return false;
    const trancheValide = (t: unknown): boolean => {
      if (!estObjet(t)) return false;
      if (typeof t.idCentral !== "string" || !t.idCentral.trim()) return false;
      if ("libelle" in t && t.libelle !== null && (typeof t.libelle !== "string" || t.libelle.length > 100_000)) return false;
      if (!heureValide(t.debut) || !heureValide(t.fin) || String(t.debut) >= String(t.fin)) return false;
      return Number.isInteger(t.ordre) && (t.ordre as number) >= 0;
    };
    if (!Array.isArray(donnees.creneaux) || donnees.creneaux.length === 0 || donnees.creneaux.some((c) => !trancheValide(c))) return false;
    if (!Array.isArray(donnees.pauses) || donnees.pauses.some((p) => !trancheValide(p))) return false;
    if (String(donnees.valideDu).slice(0, 10) > String(donnees.valideAu).slice(0, 10)) return false;
  }
  if (entite === "note") {
    if (!["CM", "TD", "TP", "EXAMEN", "EVAL"].includes(String(donnees.type).trim().toUpperCase())) return false;
    for (const cle of ["version", "sequence"] as const) {
      if (cle in donnees && donnees[cle] !== null && (!Number.isInteger(donnees[cle]) || (donnees[cle] as number) < 1)) return false;
    }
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
