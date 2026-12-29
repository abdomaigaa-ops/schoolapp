/**
 * Espace doctorant â€” service serveur. Les donnÃ©es Â« central Â» passent par
 * CentralClient (base locale par dÃ©faut, HTTP central optionnel).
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

// Constantes de dÃ©monstration documentÃ©es (donnÃ©es seed-uam.mjs).
// Ã‰cole doctorale affichÃ©e pour le compte doctorant (pas de champ dÃ©diÃ© en base).
const ECOLE_DOCTORALE_UAM = "Ã‰cole doctorale Sciences et Techniques â€” UAM";
// Ã‰valuation TP de dÃ©monstration dont la liste d'Ã©tudiants sert de registre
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
  const [fac, spec] = program.split(/[â€”â€“-]/).map((s) => s.trim());
  const faculte = fac || "FAST";
  const matiere = spec || "MathÃ©matiques";
  const departement = `DÃ©partement de ${matiere.charAt(0).toLowerCase()}${matiere.slice(1)}`;
  return { faculte, departement, label: `${faculte} â€¢ ${departement}` };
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

export function getSurveillancesMoi(
  student: Pick<EtudiantSession, "id">,
  filtres: { du?: string | null; au?: string | null } = {},
) {
  return getLocalCentralClient().getSurveillances(student.id, filtres);
}

/** SÃ©ances : lignes en base (SeanceDoctorant) + surveillances affectÃ©es. */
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
    const roleLabel = a.type === "TP" ? "ChargÃ© de TP" : "ChargÃ© de TD";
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

/** DÃ©tail d'une sÃ©ance doctorant + liste des Ã©tudiants + appel enregistrÃ©. */
export async function getSeanceDetailDoctorant(
  student: EtudiantSession,
  seanceId: string,
): Promise<DoctorantSeanceDetail | null> {
  const seances = await getSeancesMoi(student);
  const seance = seances.find((s) => s.id === seanceId);
  if (!seance) return null;

  // Ã‰tudiants : depuis l'Ã©valuation TP/TD correspondante (ue + groupe).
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

/** Enregistre l'appel d'une sÃ©ance doctorant. */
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
// Ã‰valuations de TP (pÃ©rimÃ¨tre notes.enregistrer)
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
  if (!ev) throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accÃ¨s Ã  cette Ã©valuation.");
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
  if (!ev) throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas acÃ¨s Ã  cette Ã©valuation.");
  const affectation = affs.find((a) => a.type === "TP" && a.ue === ev.ue && a.groupes.includes(ev.groupe));
  return getLocalCentralClient().soumettreEvaluation(evaluationId, {
    acteurId: student.id,
    acteurRole: "etudiant",
    affectationId: affectation?.id ?? null,
  });
}

// ---------------------------------------------------------------------------
// Surveillances : prÃ©sences et incidents
// ---------------------------------------------------------------------------

export async function getPresencesSurveillance(student: EtudiantSession, surveillanceId: string) {
  const survs = await getSurveillancesMoi(student);
  if (!survs.some((s) => s.id === surveillanceId)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'ftes pas affectÃ© Ã  cette surveillance.");
  }
  const client = getLocalCentralClient();
  const [enregistr, ev] = await Promise.all([client.getPresences(surveillanceId), client.getEvaluation(EVAL_TP_DEMO_ID)]);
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
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'ftes pas affectÃ© Ã  cette surveillance.");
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
)(ÂˆÛÛœİİ\œÈH]ØZ]Ù]İ\™Z[[˜Ù\Ó[ÚJİY[
NÂˆYˆ
\İ\œËœÛÛYJ
ÊHOˆËšYOOHİ\™Z[[˜ÙRY
JHÂˆ›İÈ™]È\œ™]\\JËPĞÑT×Ô‘Q•TÑH‹•›İ\È‰ğê\È\ÈY™™Xİ0êH0èÙ]Hİ\™Z[[˜ÙKˆŠNÂˆBˆYˆ
YXÙR›Ú[RY
HÂˆÛÛœİˆH]ØZ]‹™šXÚY\“Y\ÜØYÙK™š[™[š\]YJÈÚ\™NˆÈYˆYXÙR›Ú[RYHJNÂˆYˆ
YŠH›İÈ™]È\œ™]\\JŒ‹•SQUSÓˆ‹”pêÙH›Ú[H[›İ]˜X›KˆŠNÂˆYˆ
‹Z[HˆL
ˆL
ˆL
H›İÈ™]È\œ™]\\JŒ‹•SQUSÓˆ‹”pêÙH›Ú[H›Ü›Û[Z[™]\ÙH
L[ÈX^
KˆŠNÂˆYˆ
K×Š[XYÙWÊ™ßœOÙßÙXœÚYŠ_\XØ][Û—ÜŠIÚK\İ
‹\JH	‰ˆK×ŠŸSPQÑ_”ß”Qß‘ÊIÚK\İ
‹\JJHÂˆ›İÈ™]È\œ™]\\JŒ‹•SQUSÓˆ‹‘›Ü›X]HpêÙH›Ú[H›Ûˆ]]Üš\ğêH
ˆİH[XYÙJKˆŠNÂˆBˆBˆ™]\›ˆÙ]ØØ[Ù[˜[ÛY[

KœÚYÛ˜[\’[˜ÚY[
İ\™Z[[˜ÙRY^KYXÙR›Ú[RYİY[šY
NÂŸB‚‹ËÈKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKB‹ËÈXH0êÙH8 %Xİ\™H°êY[H\ÈÛ›°êY\È	Ù[˜ØY™[Y[‹ËÈKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKB‚™^Ü\H˜[Û•\ÙUšY]ÈHÈYˆİš[™ÎÈ[][Nˆİš[™ÎÈ]WÛX™[ˆİš[™ÎÈ˜Z]ˆ›ÛÛX[ˆNÂ‚™^Ü\H™][š[Û•\ÙUšY]ÈHÂˆYˆİš[™ÎÂˆ]Nˆİš[™ÎÂˆX]ˆİš[™ÎÂˆš[ˆİš[™ÎÂˆY]Wİ\Nˆİš[™ÎÂˆY]Nˆİš[™ÎÂˆÜ™™WÙWÚ›İ\ˆİš[™ÎÂˆİ]]ˆİš[™ÎÂˆİ]]ÛX™[ˆİš[™ÎÂŸNÂ‚™^Ü\HØİ[Y[\ÙUšY]ÈHÂˆYˆİš[™ÎÂˆ›ÛNˆİš[™ÎÂˆ\Nˆİš[™ÎÂˆİ]]ˆİš[™ÎÂˆİ]]ÛX™[ˆİš[™ÎÂˆ™\œÚ[Ûˆ[X™\ÂŸNÂ‚™^Ü\HÜÜÚY\•\ÙUšY]ÈHÈYˆİš[™ÎÈ›ÛNˆİš[™ÎÈØİ[Y[ÎˆØİ[Y[\ÙUšY]Ö×HNÂ‚™^Ü\HXU\ÙUšY]ÈHÂˆYˆİš[™ÎÂˆİZ™]ˆİš[™ÎÂˆš]™X]Nˆİš[™ÎÂˆš]™X]WÛX™[ˆİš[™ÎÂˆ\™Xİ]\ˆİš[™ÎÂˆÛ×Ù[˜ØY˜[Îˆİš[™Ö×NÂˆXÛÛWÙØİÜ˜[Nˆİš[™ÎÂˆİ]]ˆİš[™ÎÂˆİ]]ÛX™[ˆİš[™ÎÂˆ›ØÚZ[™WÜ™][š[Ûˆ™][š[Û•\ÙUšY]È[Âˆ˜[ÛœÎˆ˜[Û•\ÙUšY]Ö×NÂˆ™][š[ÛœÎˆ™][š[Û•\ÙUšY]Ö×NÂˆÜÜÚY\œÎˆÜÜÚY\•\ÙUšY]Ö×NÂŸNÂ‚˜ÛÛœİÕUUÑĞÎˆ™XÛÜ™İš[™Ëİš[™ÏˆHÂˆWÜ™[\™Nˆ¸àH™[\™H‹ˆ˜[YNˆ•˜[Y0èH‹ˆÛÛ[Y[NˆÛÛ[Y[0êH‹ˆ[—Ø][Nˆ‘[ˆ][H‹ŸNÂ‚˜ÛÛœİÕUU×Ô‘US’SÓˆ™XÛÜ™İš[™Ëİš[™ÏˆHÂˆ›ÜÜÙYNˆ‘[ˆ][H‹ˆÛÛ™š\›YYNˆÛÛ™š\›pêH‹ˆ™Y\ÙYNˆ”™Y\ğêYH‹ˆ[›[YNˆ[›[0êYH‹‚ŸNÂ‚™[˜İ[Ûˆ™][š[Û•™\œÕšY]ÊˆÂˆYˆİš[™ÎÂˆ]Nˆİš[™ÎÂˆX]ˆİš[™ÎÂˆš[ˆİš[™ÎÂˆY]U\Nˆİš[™ÎÂˆY]SX™[Nˆİš[™ÎÂˆÜ™™QR›İ\ˆİš[™ÎÂˆİ]]ˆİš[™ÎÂŸJNˆ™][š[Û•\ÙUšY]ÈÂˆ™]\›ˆÂˆYˆ‹šYˆ]Nˆ‹™]KˆX]ˆ‹™X]ˆš[ˆ‹™š[‹ˆY]Wİ\Nˆ‹›Y]U\KˆY]Nˆ‹›Y]SX™[KˆÜ™™WÙWÚ›İ\ˆ‹›Ü™™YZ›İ\‹ˆİ]]ˆ‹œİ]]ˆİ]]ÛX™[ˆÕUU×Ô‘US’SÓ–Ü‹œİ]]HÏÈ‹œİ]]ˆNÂŸB‚™^Ü\Ş[˜È[˜İ[ÛˆÙ]XU\ÙJİY[ˆXÚÏ]YX[Ù\ÜÚ[Û‹šYˆ›]™[ŠNˆ›ÛZ\ÙOXU\ÙUšY]È[ˆÂˆYˆ
Y\İØİÜ˜[
İY[
JH™]\›ˆ[ÂˆÛÛœİ[˜ÈH]ØZ]‹™[˜ØY™[Y[™š[™š\œİ
ÂˆÚ\™NˆÈİY[YˆİY[šYKˆ[˜ÛYNˆÂˆXXÚ\ˆÈÙ[XİˆÈš\œİ˜[YNˆYK\İ˜[YNˆYKÜ˜YPÛÙNˆYHHKˆY[Xœ™\ÎˆÈ[˜ÛYNˆÈXXÚ\ˆÈÙ[XİˆÈš\œİ˜[YNˆYK\İ˜[YNˆYHHHHKˆ˜[ÛœÎˆÈÜ™\NˆŞÈÜ™\ˆ˜\ØÈˆWHKˆ™][š[ÛœÎˆÈÜ™\NˆŞÈ]Nˆ˜\ØÈˆKÈX]ˆ˜\ØÈˆWHKˆÜÜÚY\œÎˆÂˆÜ™\NˆÈ›ÛNˆ˜\ØÈˆKˆ[˜ÛYNˆÈØİ[Y[ÎˆÈÜ™\NˆÈ›ÛNˆ˜\ØÈˆHHKˆKˆKˆJNÂˆYˆ
Y[˜ÊH™]\›ˆ[Âˆ]ÛÎˆİš[™Ö×HH[˜Ë›Y[Xœ™\Ë›X\

JHOˆ	ÛKXXÚ\‹™š\œİ˜[Y_H	ÛKXXÚ\‹›\İ˜[Y_Xš[J
JK™š[\Š›ÛÛX[ŠNÂˆYˆ
ÛË›[™İOOH
HÂˆHÂˆÛÛœİ\œÙYˆ[šÛ›İÛˆH”ÓÓ‹œ\œÙJ[˜Ë˜ÛÑ[˜ØY˜[È–×^HŠNÂˆYˆ
\œ˜^Kš\Ğ\œ˜^J\œÙY
JHÂˆÛÈH\œÙYˆ›X\


HOˆ
	‰ˆ\[ÙˆOOH›Øš™Xİˆ	‰ˆ››ÛHˆ[ˆÈİš[™Ê
\ÈÈ›ÛNˆ[šÛ›İÛˆJK››ÛJHˆˆŠJBˆ™š[\Š›ÛÛX[ŠNÂˆBˆHØ]ÚÂˆÛÈH×NÂˆBˆBˆÛÛœİ™][š[ÛœÈH[˜Ëœ™][š[ÛœË›X\
™][š[Û•™\œÕšY]ÊNÂˆÛÛœİ]Z›İ\™ZHH™]È]J
KÒTÓÔİš[™Ê
KœÛXÙJL
NÂˆÛÛœİ›ØÚZ[™HBˆ™][š[ÛœË™š[™

ŠHOˆ‹œİ]]OOH˜[›[YHˆ	‰ˆ‹œİ]]OOHœ™Y\ÙYˆ	‰ˆ‹™]HH]Z›İ\™ZJJHÏÈ[Âˆ™]\›ˆÂˆYˆ[˜Ë™ÚYˆİZ™]ˆ[˜ËœİZ™]ˆš]™X]Nˆ[˜Ë›š]™X]Kˆš]™X]WÛX™[ˆš]™X]UYÊØİÜ˜]	Ù[˜Ë˜[›™YKœ™\XÙJ×‘ÚKˆŠ_X
Kˆ\™Xİ]\ˆˆ	Ù[˜ËXXÚ\‹™š\œİ˜[Y_H	Ù[˜ËXXÚ\‹›\İ˜[Y_Xœ™\XÙJ×”ˆ—ÊËÚK”ˆŠNÂˆÛ×Ù[˜ØY˜[ÎˆÛËˆXÛÛWÙØİÜ˜[NˆPÓÓWÑĞÕÔSWÕPSKˆİ]]ˆ[˜Ëœİ]]ˆİ]]ÛX™[ˆÕUU×ÑSĞQ‘SQS•Ù[˜Ëœİ]]HÏÈİ]]X™[
[˜Ëœİ]]
Kˆ›ØÚZ[™WÜ™][š[Ûˆ›ØÚZ[™Kˆ˜[ÛœÎˆ[˜Ëš˜[ÛœË›X\

ŠHOˆ
ÂˆYˆ‹šYˆ[][Nˆ‹š[][Kˆ]WÛX™[ˆ‹›X™[Q]HÏÈ
‹™XÚX[˜ÙHÈ‹™XÚX[˜ÙKÓØØ[]Tİš[™Ê™œ‹Q”ˆŠHˆ°à0êYš[š\ˆŠKˆ˜Z]ˆ‹™˜Z]ˆJJKˆ™][š[ÛœËˆÜÜÚY\œÎˆ[˜Ë™ÜÜÚY\œË›X\


HOˆ
ÂˆYˆšYˆ›ÛNˆ››ÛKˆØİ[Y[Îˆ™Øİ[Y[Ë›X\

ØÊHOˆ
ÂˆYˆØËšYˆ›ÛNˆØË››ÛKˆ\NˆØË\Kˆİ]]ˆØËœİ]]ˆİ]]ÛX™[ˆÕUU×ÑĞÖÙØËœİ]]HÏÈØËœİ]]ˆ™\œÚ[ÛˆØË˜İ\œ™[™\œÚ[Û‹ˆJJKˆJJKˆNÂŸB‚™^Ü\Ş[˜È[˜İ[Ûˆ™\Û™™T™][š[ÛŠˆİY[ˆXÚÏ]YX[Ù\ÜÚ[Û‹šYˆ›]™[‹ˆ™][š[Û’Yˆİš[™ËˆXÚ\Ú[Ûˆ˜ÛÛ™š\›Y\ˆˆœ™Y\Ù\ˆ‹ˆ[İYˆİš[™ËŠHÂˆYˆ
Y\İØİÜ˜[
İY[
JH›İÈ™]È\œ™]\\JËPĞÑT×Ô‘Q•TÑH‹•›İ\È‰Ø]™^ˆ\ÈXØğêÈ0èÙ]HYÙKˆŠNÂˆÛÛœİ™][š[ÛˆH]ØZ]‹œ™][š[Û‘[˜ØY™[Y[™š[™[š\]YJÂˆÚ\™NˆÈYˆ™][š[Û’YKˆ[˜ÛYNˆÈ[˜ØY™[Y[ˆÈÙ[XİˆÈİY[YˆYHHHKˆJNÂˆYˆ
\™][š[Ûˆ™][š[Û‹™[˜ØY™[Y[œİY[YOOHİY[šY
HÂˆ›İÈ™]È\œ™]\\J”‘US’SÓ—ÒS•“ÕUP“H‹Ù]H°ê][š[Ûˆ‰Ù^\İH\ËˆŠNÂˆBˆYˆ
™][š[Û‹œİ]]OOHœ›ÜÜÙYHŠHÂˆ›İÈ™]È\œ™]\\JK”‘US’SÓ—ÑRWÕRUQH‹Ù]H°ê][š[ÛˆH0êZ°è0ê]0êH˜Z]0êYKˆŠNÂˆBˆÛÛœİHH[İY‹š[J
NÂˆYˆ
XÚ\Ú[ÛˆOOHœ™Y\Ù\ˆˆ	‰ˆ[JHÂˆ›İÈ™]È\œ™]\\JŒ‹•SQUSÓˆ‹’[™\]Y^ˆH[İYˆH™Y\ËˆŠNÂˆBˆÛÛœİİ]]HXÚ\Ú[ÛˆOOH˜ÛÛ™š\›Y\ˆˆÈ˜ÛÛ™š\›YYHˆˆœ™Y\ÙYHÂˆ]ØZ]‹œ™][š[Û‘[˜ØY™[Y[\]JÂˆÚ\™NˆÈYˆ™][š[Û’YKˆ]NˆÈİ]]‹‹ŠXÚ\Ú[ÛˆOOHœ™Y\Ù\ˆˆÈÈ[İY[›[][ÛˆKœÛXÙJL
HHˆßJHKˆJNÂˆ™]\›ˆÈYˆ™][š[Û’Yİ]]İ]]ÛX™[ˆÕUU×Ô‘US’SÓ–Üİ]]HÏÈİ]]NÂŸB