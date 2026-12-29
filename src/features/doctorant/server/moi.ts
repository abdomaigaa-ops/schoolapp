/**
 * Espace doctorant — service serveur. Les données « central » passent par
 * CentralClient (base locale par défaut, HTTP central optionnel).
 */

import { db } from "@/lib/db";
import { ErreurApi } from "@/features/encadrement/server/http";
import { STATUTS_ENCADREMENT, statutLabel } from "@/features/encadrement/domain/types";
import {
  capacitesDoctorant,
  niveauTag,
  type AffectationView,
  type Capacite,
  type SeanceAffecteeView,
  type SurveillanceView,
} from "../domain/capacites";
import { getLocalCentralClient, type EvaluationTpView, type IncidentView, type OptionsAccueil } from "./central-client";
import { filtrerParPeriodeActive } from "@/features/surveillances/server/periodes";

// Constantes de démonstration documentées (données seed-uam.mjs).
// École doctorale affichée pour le compte doctorant (pas de champ dédié en base).
const ECOLE_DOCTORALE_UAM = "École doctorale Sciences et Techniques — UAM";
// Évaluation TP de démonstration dont la liste d'étudiants sert de registre
// pour l'appel des surveillances.
const EVAL_TP_DEMO_ID = "eval_tp_1";

export type { EvaluationTpView, IncidentView };

export type EtudiantSession = {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  level: string;
  program: string;
  group: string;
  enrollmentStatus: string;
  unreadNotifs: number;
};

export function estDoctorant(student: Pick<EtudiantSession, "level">): boolean {
  return /^doctorat/i.test(student.level.trim());
}

function faculteEtDepartement(program: string): { faculte: string; departement: string; label: string } {
  const [fac, spec] = program.split(/[—–-]/).map((s) => s.trim());
  const faculte = fac || "FAST";
  const matiere = spec || "Mathématiques";
  const departement = `Département de ${matiere.charAt(0).toLowerCase()}${matiere.slice(1)}`;
  return { faculte, departement, label: `${faculte} • ${departement}` };
}

export type OptionAccueil = OptionsAccueil;

export type MoiView = {
  type: "etudiant";
  niveau: "doctorat";
  espace: "doctorant";
  id: string;
  nom: string;
  prenom: string;
  matricule: string;
  niveau_label: string;
  niveau_court: string;
  faculte: string;
  departement: string;
  affiliation: string;
  options: OptionAccueil;
  capacites: Capacite[];
  affectations: AffectationView[];
  surveillances: SurveillanceView[];
};

export function getAffectationsMoi(student: Pick<EtudiantSession, "id">, statut?: string | null) {
  return getLocalCentralClient().getAffectations(student.id, statut);
}

export async function getSurveillancesMoi(
  student: Pick<EtudiantSession, "id">,
  filtres: { du?: string | null; au?: string | null } = {},
) {
  const liste = await getLocalCentralClient().getSurveillances(student.id, filtres);
  // Visibilité : seulement si une période de surveillance est activée par le
  // central ET si le doctorant a une surveillance dans cette période.
  return filtrerParPeriodeActive(liste);
}

/** Séances : lignes en base (SeanceDoctorant) + surveillances affectées. */
export async function getSeancesMoi(student: EtudiantSession): Promise<SeanceAffecteeView[]> {
  const [affectations, surveillances] = await Promise.all([
    getAffectationsMoi(student),
    getSurveillancesMoi(student),
  ]);
  const actives = affectations.filter((a) => a.statut === "active" || a.statut === "a_venir");
  const lignes = actives.length
    ? await db.seanceDoctorant.findMany({
        where: { affectationId: { in: actives.map((a) => a.id) } },
        orderBy: [{ affectationId: "asc" }, { ordre: "asc" }, { id: "asc" }],
      })
    : [];
  const parAffectation = new Map<string, typeof lignes>();
  for (const ligne of lignes) {
    const liste = parAffectation.get(ligne.affectationId) ?? [];
    liste.push(ligne);
    parAffectation.set(ligne.affectationId, liste);
  }
  const seances: SeanceAffecteeView[] = [];
  for (const a of actives) {
    const role = a.type === "TP" ? ("charge_tp" as const) : ("charge_td" as const);
    const roleLabel = a.type === "TP" ? "Chargé de TP" : "Chargé de TD";
    for (const ligne of parAffectation.get(a.id) ?? []) {
      seances.push({
        id: ligne.id,
        ue: a.ue,
        ueTitre: a.ueTitre,
        role,
        roleLabel,
        jour: ligne.jour.charAt(0).toUpperCase() + ligne.jour.slice(1),
        debut: ligne.debut,
        fin: ligne.fin,
        salle: ligne.salle,
        groupe: ligne.groupe ?? a.groupes[0] ?? null,
      });
    }
  }
  for (const s of surveillances) {
    const d = new Date(`${s.date}T12:00:00`);
    const jour = Number.isNaN(d.getTime())
      ? s.date
      : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    seances.push({
      id: `sea_${s.id}`,
      ue: s.ue,
      ueTitre: s.ueTitre,
      role: "surveillant",
      roleLabel: "Surveillance",
      jour,
      debut: s.debut,
      fin: s.fin,
      salle: s.salle,
      groupe: null,
      date: s.date,
    });
  }
  return seances;
}

export type DoctorantSeanceDetail = {
  seance: SeanceAffecteeView;
  students: { id: string; studentNumber: string; lastName: string; firstName: string }[];
  attendance: Record<string, "PRESENT" | "ABSENT">;
};

/** Détail d'une séance doctorant + liste des étudiants + appel enregistré. */
export async function getSeanceDetailDoctorant(
  student: EtudiantSession,
  seanceId: string,
): Promise<DoctorantSeanceDetail | null> {
  const seances = await getSeancesMoi(student);
  const seance = seances.find((s) => s.id === seanceId);
  if (!seance) return null;

  // Étudiants : depuis l'évaluation TP/TD correspondante (ue + groupe).
  let students: { id: string; studentNumber: string; lastName: string; firstName: string }[] = [];
  if (seance.role !== "surveillant") {
    try {
      const ev = await db.evaluationCentrale.findFirst({
        where: { ue: seance.ue, groupe: seance.groupe ?? undefined },
        orderBy: { id: "asc" },
      });
      if (ev) {
        const etus = JSON.parse(ev.etudiants) as { id: string; matricule: string; nom: string }[];
        students = etus.map((e) => {
          const parts = e.nom.trim().split(/\s+/);
          const lastName = parts.length > 1 ? parts[parts.length - 1] : e.nom;
          const firstName = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
          return { id: e.id, studentNumber: e.matricule, lastName, firstName };
        });
      }
    } catch {
      students = [];
    }
  }

  const rows = await db.presenceSeanceDoctorant.findMany({ where: { seanceId } });
  const attendance: Record<string, "PRESENT" | "ABSENT"> = {};
  for (const r of rows) attendance[r.etudiantId] = r.statut === "ABSENT" ? "ABSENT" : "PRESENT";

  return { seance, students, attendance };
}

/** Enregistre l'appel d'une séance doctorant. */
export async function enregistrerPresenceSeanceDoctorant(
  seanceId: string,
  presences: Record<string, "PRESENT" | "ABSENT">,
  acteurId: string,
): Promise<void> {
  const entries = Object.entries(presences);
  await db.$transaction(
    entries.map(([etudiantId, statut]) =>
      db.presenceSeanceDoctorant.upsert({
        where: { seanceId_etudiantId: { seanceId, etudiantId } },
        create: { seanceId, etudiantId, statut, enregistrePar: acteurId },
        update: { statut, enregistrePar: acteurId, enregistreLe: new Date() },
      }),
    ),
  );
}

export async function getMoi(student: EtudiantSession): Promise<MoiView> {
  const aff = faculteEtDepartement(student.program);
  const [affectations, surveillances, options] = await Promise.all([
    getAffectationsMoi(student),
    getSurveillancesMoi(student),
    getLocalCentralClient().getOptions(student.id),
  ]);
  return {
    type: "etudiant",
    niveau: "doctorat",
    espace: "doctorant",
    id: student.id,
    nom: student.lastName,
    prenom: student.firstName,
    matricule: student.studentNumber,
    niveau_label: niveauTag(student.level),
    niveau_court: student.level,
    faculte: aff.faculte,
    departement: aff.departement,
    affiliation: aff.label,
    options,
    capacites: capacitesDoctorant(affectations, surveillances),
    affectations,
    surveillances,
  };
}

// ---------------------------------------------------------------------------
// Évaluations de TP (périmètre notes.enregistrer)
// ---------------------------------------------------------------------------

export function getEvaluationsTp(
  student: EtudiantSession,
  filtres: { ue?: string; type?: string; groupe?: string } = {},
): Promise<EvaluationTpView[]> {
  return getLocalCentralClient().getEvaluationsTp(student.id, filtres);
}

export async function getEvaluationTp(student: EtudiantSession, id: string): Promise<EvaluationTpView | null> {
  const evals = await getEvaluationsTp(student);
  return evals.find((e) => e.id === id) ?? null;
}

export async function enregistrerNotesTp(
  student: EtudiantSession,
  evaluationId: string,
  notes: Record<string, number | null>,
): Promise<EvaluationTpView> {
  const [ev, affs] = await Promise.all([getEvaluationTp(student, evaluationId), getAffectationsMoi(student)]);
  if (!ev) throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cette évaluation.");
  const affectation = affs.find((a) => a.type === "TP" && a.ue === ev.ue && a.groupes.includes(ev.groupe));
  return getLocalCentralClient().enregistrerNotes(evaluationId, notes, {
    acteurId: student.id,
    acteurRole: "etudiant",
    affectationId: affectation?.id ?? null,
  });
}

export async function soumettreNotesTp(
  student: EtudiantSession,
  evaluationId: string,
  notes: Record<string, number | null>,
): Promise<EvaluationTpView> {
  await enregistrerNotesTp(student, evaluationId, notes);
  const [ev, affs] = await Promise.all([getEvaluationTp(student, evaluationId), getAffectationsMoi(student)]);
  if (!ev) throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cette évaluation.");
  const affectation = affs.find((a) => a.type === "TP" && a.ue === ev.ue && a.groupes.includes(ev.groupe));
  return getLocalCentralClient().soumettreEvaluation(evaluationId, {
    acteurId: student.id,
    acteurRole: "etudiant",
    affectationId: affectation?.id ?? null,
  });
}

// ---------------------------------------------------------------------------
// Surveillances : présences et incidents
// ---------------------------------------------------------------------------

export async function getPresencesSurveillance(student: EtudiantSession, surveillanceId: string) {
  const survs = await getSurveillancesMoi(student);
  if (!survs.some((s) => s.id === surveillanceId)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'êtes pas affecté à cette surveillance.");
  }
  const client = getLocalCentralClient();
  const [enregistre, ev] = await Promise.all([client.getPresences(surveillanceId), client.getEvaluation(EVAL_TP_DEMO_ID)]);
  const etudiants = (ev?.etudiants ?? []).map((e) => {
    const parts = e.nom.trim().split(/\s+/);
    const nom = parts.length > 1 ? parts[parts.length - 1] : e.nom;
    const prenom = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
    return { id: e.id, matricule: e.matricule, nom, prenom };
  });
  const res: Record<string, "PRESENT" | "ABSENT"> = {};
  for (const e of etudiants) res[e.id] = enregistre[e.id] ?? "PRESENT";
  return { enregistre: res, etudiants };
}

export async function enregistrerPresencesSurveillance(
  student: EtudiantSession,
  surveillanceId: string,
  presences: Record<string, "PRESENT" | "ABSENT">,
) {
  const survs = await getSurveillancesMoi(student);
  if (!survs.some((s) => s.id === surveillanceId)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'êtes pas affecté à cette surveillance.");
  }
  return getLocalCentralClient().enregistrerPresences(surveillanceId, presences, student.id);
}

export async function getIncidentStore(student: EtudiantSession): Promise<IncidentView[]> {
  const survs = await getSurveillancesMoi(student);
  const client = getLocalCentralClient();
  const listes = await Promise.all(survs.map((s) => client.getIncidents(s.id)));
  return listes.flat();
}

export async function signalerIncident(
  student: EtudiantSession,
  surveillanceId: string,
  texte: string,
  pieceJointeId: string | null = null,
) {
  const survs = await getSurveillancesMoi(student);
  if (!survs.some((s) => s.id === surveillanceId)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'êtes pas affecté à cette surveillance.");
  }
  if (pieceJointeId) {
    const f = await db.fichierMessage.findUnique({ where: { id: pieceJointeId } });
    if (!f) throw new ErreurApi(422, "VALIDATION", "Pièce jointe introuvable.");
    if (f.taille > 10 * 1024 * 1024) throw new ErreurApi(422, "VALIDATION", "Pièce jointe trop volumineuse (10 Mo max).");
    if (!/^(image\/(png|jpe?g|webp|gif)|application\/pdf)$/i.test(f.type) && !/^(PDF|IMAGE|JPG|JPEG|PNG)$/i.test(f.type)) {
      throw new ErreurApi(422, "VALIDATION", "Format de pièce jointe non autorisé (PDF ou image).");
    }
  }
  return getLocalCentralClient().signalerIncident(surveillanceId, texte, pieceJointeId, student.id);
}

// ---------------------------------------------------------------------------
// Ma thèse — lecture réelle des données d'encadrement
// ---------------------------------------------------------------------------

export type JalonTheseView = { id: string; intitule: string; date_label: string; fait: boolean };

export type ReunionTheseView = {
  id: string;
  date: string;
  debut: string;
  fin: string;
  lieu_type: string;
  lieu: string;
  ordre_du_jour: string;
  statut: string;
  statut_label: string;
};

export type DocumentTheseView = {
  id: string;
  nom: string;
  type: string;
  statut: string;
  statut_label: string;
  version: number;
};

export type DossierTheseView = { id: string; nom: string; documents: DocumentTheseView[] };

export type MaTheseView = {
  id: string;
  sujet: string;
  niveau: string;
  niveau_label: string;
  directeur: string;
  co_encadrants: string[];
  ecole_doctorale: string;
  statut: string;
  statut_label: string;
  prochaine_reunion: ReunionTheseView | null;
  jalons: JalonTheseView[];
  reunions: ReunionTheseView[];
  dossiers: DossierTheseView[];
};

const STATUTS_DOC: Record<string, string> = {
  a_relire: "À relire",
  valide: "Validé",
  commente: "Commenté",
  en_attente: "En attente",
};

const STATUTS_REUNION: Record<string, string> = {
  proposee: "En attente",
  confirmee: "Confirmée",
  refusee: "Refusée",
  annulee: "Annulée",
};

function reunionVersView(r: {
  id: string;
  date: string;
  debut: string;
  fin: string;
  lieuType: string;
  lieuLibelle: string;
  ordreDuJour: string;
  statut: string;
}): ReunionTheseView {
  return {
    id: r.id,
    date: r.date,
    debut: r.debut,
    fin: r.fin,
    lieu_type: r.lieuType,
    lieu: r.lieuLibelle,
    ordre_du_jour: r.ordreDuJour,
    statut: r.statut,
    statut_label: STATUTS_REUNION[r.statut] ?? r.statut,
  };
}

export async function getMaThese(student: Pick<EtudiantSession, "id" | "level">): Promise<MaTheseView | null> {
  if (!estDoctorant(student)) return null;
  const enc = await db.encadrement.findFirst({
    where: { studentId: student.id },
    include: {
      teacher: { select: { firstName: true, lastName: true, gradeCode: true } },
      membres: { include: { teacher: { select: { firstName: true, lastName: true } } } },
      jalons: { orderBy: [{ ordre: "asc" }] },
      reunions: { orderBy: [{ date: "asc" }, { debut: "asc" }] },
      dossiers: {
        orderBy: { nom: "asc" },
        include: { documents: { orderBy: { nom: "asc" } } },
      },
    },
  });
  if (!enc) return null;
  let co: string[] = enc.membres.map((m) => `${m.teacher.firstName} ${m.teacher.lastName}`.trim()).filter(Boolean);
  if (co.length === 0) {
    try {
      const parsed: unknown = JSON.parse(enc.coEncadrants || "[]");
      if (Array.isArray(parsed)) {
        co = parsed
          .map((x) => (x && typeof x === "object" && "nom" in x ? String((x as { nom: unknown }).nom) : ""))
          .filter(Boolean);
      }
    } catch {
      co = [];
    }
  }
  const reunions = enc.reunions.map(reunionVersView);
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const prochaine =
    reunions.find((r) => r.statut !== "annulee" && r.statut !== "refusee" && r.date >= aujourdhui) ?? null;
  return {
    id: enc.id,
    sujet: enc.sujet,
    niveau: enc.niveau,
    niveau_label: niveauTag(`Doctorat ${enc.annee.replace(/^D/i, "")}`),
    directeur: `Pr ${enc.teacher.firstName} ${enc.teacher.lastName}`.replace(/^Pr Pr\s+/i, "Pr "),
    co_encadrants: co,
    ecole_doctorale: ECOLE_DOCTORALE_UAM,
    statut: enc.statut,
    statut_label: STATUTS_ENCADREMENT[enc.statut] ?? statutLabel(enc.statut),
    prochaine_reunion: prochaine,
    jalons: enc.jalons.map((j) => ({
      id: j.id,
      intitule: j.intitule,
      date_label: j.libelleDate ?? (j.echeance ? j.echeance.toLocaleDateString("fr-FR") : "À définir"),
      fait: j.fait,
    })),
    reunions,
    dossiers: enc.dossiers.map((d) => ({
      id: d.id,
      nom: d.nom,
      documents: d.documents.map((doc) => ({
        id: doc.id,
        nom: doc.nom,
        type: doc.type,
        statut: doc.statut,
        statut_label: STATUTS_DOC[doc.statut] ?? doc.statut,
        version: doc.currentVersion,
      })),
    })),
  };
}

export async function repondreReunion(
  student: Pick<EtudiantSession, "id" | "level">,
  reunionId: string,
  decision: "confirmer" | "refuser",
  motif: string,
) {
  if (!estDoctorant(student)) throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cette page.");
  const reunion = await db.reunionEncadrement.findUnique({
    where: { id: reunionId },
    include: { encadrement: { select: { studentId: true } } },
  });
  if (!reunion || reunion.encadrement.studentId !== student.id) {
    throw new ErreurApi(404, "REUNION_INTROUVABLE", "Cette réunion n'existe pas.");
  }
  if (reunion.statut !== "proposee") {
    throw new ErreurApi(409, "REUNION_DEJA_TRAITEE", "Cette réunion a déjà été traitée.");
  }
  const m = motif.trim();
  if (decision === "refuser" && !m) {
    throw new ErreurApi(422, "VALIDATION", "Indiquez le motif du refus.");
  }
  const statut = decision === "confirmer" ? "confirmee" : "refusee";
  await db.reunionEncadrement.update({
    where: { id: reunionId },
    data: { statut, ...(decision === "refuser" ? { motifAnnulation: m.slice(0, 500) } : {}) },
  });
  return { id: reunionId, statut, statut_label: STATUTS_REUNION[statut] ?? statut };
}
