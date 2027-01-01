import { db } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { dateOfSlot } from "@/lib/teacher-schedule";
import { getCalendrierPedagogique } from "@/lib/calendrier-server";
import { toIsoDate } from "@/lib/horaires-grid";
import {
  aujourdhuiIso,
  formatDateCourte,
  formatDateLongue,
  formatJalonDate,
  formatReunionCourte,
  isoDepuisJourHeure,
} from "../domain/format";
import {
  initialesDe,
  NIVEAUX,
  niveauReferentiel,
  statutLabel,
  statutReunionLabel,
  type EncadreCardView,
  type EncadrementDetailView,
  type EncadrementListResponse,
  type JalonView,
  type NiveauReferentiel,
  type ReunionView,
} from "../domain/types";
import { intervallesSeChevauchent, validateReunion } from "../domain/validation";
import { ErreurApi } from "./http";
import { createTeacherNotification } from "./notifications";
import { publish } from "./events";

function normaliser(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseListeIds(brut: string | null | undefined): string[] {
  try {
    const v: unknown = JSON.parse(brut || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function parseReponses(brut: string | null | undefined): Record<string, string> {
  try {
    const v: unknown = JSON.parse(brut || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Un enseignant voit une réunion confirmée dans son emploi du temps s'il l'a acceptée (directeur ou invité). */
export function reunionConfirmeePourEnseignant(
  r: { teacherId: string; statut: string; participants?: string | null; reponses?: string | null },
  teacherId: string,
): boolean {
  if (r.statut !== "confirmee") return false;
  if (r.teacherId === teacherId) return true;
  const invites = parseListeIds(r.participants);
  if (!invites.includes(teacherId)) return false;
  return parseReponses(r.reponses)[teacherId] === "confirmee";
}

function parseProgramme(program: string): { faculte: string | null; departement: string | null } {
  const brut = program.trim();
  if (!brut) return { faculte: null, departement: null };
  const parties = brut
    .split(/\s+[—–-]\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parties.length >= 2) {
    return { faculte: parties[0], departement: parties.slice(1).join(" — ") };
  }
  return { faculte: null, departement: brut };
}

function parseCoEncadrants(raw: string): { id: string; nom: string }[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is { id?: unknown; nom?: unknown } => Boolean(x) && typeof x === "object")
      .map((x, i) => ({ id: typeof x.id === "string" ? x.id : `co-${i}`, nom: typeof x.nom === "string" ? x.nom : "" }))
      .filter((x) => x.nom.trim().length > 0);
  } catch {
    return [];
  }
}

function reunionIso(date: string, debut: string): string {
  return isoDepuisJourHeure(date, debut);
}

async function compterNonLusEnseignant(conv: {
  id: string;
  teacherLastReadAt: Date | null;
}): Promise<number> {
  return db.message.count({
    where: {
      conversationId: conv.id,
      auteurRole: { in: ["encadre", "administration"] },
      statut: { not: "lu" },
    },
  });
}

function prochaineReunionDe(
  reunions: { date: string; debut: string; statut: string }[],
): { iso: string; label: string; statut: string } | null {
  const today = aujourdhuiIso();
  const futures = reunions
    .filter((r) => (r.statut === "proposee" || r.statut === "confirmee") && r.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.debut.localeCompare(b.debut));
  const r = futures[0];
  if (!r) return null;
  const iso = reunionIso(r.date, r.debut);
  return { iso, label: formatReunionCourte(iso), statut: r.statut };
}

export type RoleEncadrement = "directeur" | "co_encadrant";

/** Rôle d'un enseignant sur un encadrement : directeur (Encadrement.teacherId)
 *  ou co-encadrant (relation EncadrementMembre). */
export function roleEncadrement(
  teacherId: string,
  enc: { teacherId: string; membres?: { teacherId: string }[] },
): RoleEncadrement | null {
  if (enc.teacherId === teacherId) return "directeur";
  if (enc.membres?.some((m) => m.teacherId === teacherId)) return "co_encadrant";
  return null;
}

export function getNiveauxReferentiel(): NiveauReferentiel[] {
  return NIVEAUX.map((n) => ({ ...n, jalons_types: [...n.jalons_types] }));
}

// ---------------------------------------------------------------------------
// S1 — Mes encadrés
// ---------------------------------------------------------------------------

export type ListEncadrementsOptions = {
  niveau?: string | null;
  q?: string | null;
  statut?: string | null;
  /** Filtre sur le rôle de l'enseignant : directeur | co_encadrant. */
  role?: string | null;
  page?: number;
  taille?: number;
};

export async function listEncadrements(
  teacherId: string,
  options: ListEncadrementsOptions = {},
): Promise<EncadrementListResponse> {
  const taille = Math.min(Math.max(options.taille ?? 20, 1), 50);
  const page = Math.max(options.page ?? 1, 1);
  const whereRole =
    options.role === "directeur"
      ? { teacherId }
      : options.role === "co_encadrant"
        ? { membres: { some: { teacherId } } }
        : { OR: [{ teacherId }, { membres: { some: { teacherId } } }] };
  const rows = await db.encadrement.findMany({
    where: whereRole,
    include: {
      // Identité seule : jamais passwordHash ni les autres colonnes de Student.
      student: { select: { id: true, studentNumber: true, lastName: true, firstName: true } },
      membres: true,
      conversation: {
        include: { messages: { orderBy: [{ creeLe: "desc" }, { id: "desc" }], take: 1 } },
      },
      reunions: { orderBy: [{ date: "asc" }, { debut: "asc" }] },
    },
  });

  // Non-lus par conversation en une seule requête groupée (pas une requête par ligne).
  const nonLusParConversation = new Map<string, number>();
  const conversationIds = rows
    .map((r) => r.conversation?.id)
    .filter((id): id is string => Boolean(id));
  if (conversationIds.length > 0) {
    const groupes = await db.message.groupBy({
      by: ["conversationId"],
      where: {
        conversationId: { in: conversationIds },
        auteurRole: { in: ["encadre", "administration"] },
        statut: { not: "lu" },
      },
      _count: { _all: true },
    });
    for (const g of groupes) nonLusParConversation.set(g.conversationId, g._count._all);
  }

  const q = options.q ? normaliser(options.q) : "";
  const niveau = options.niveau && options.niveau !== "tous" ? options.niveau : null;

  let items: EncadreCardView[] = rows.map((r) => {
    const ref = niveauReferentiel(r.niveau);
    const reunion = prochaineReunionDe(r.reunions);
    const nonLus = r.conversation ? nonLusParConversation.get(r.conversation.id) ?? 0 : 0;
    const dernierMsg = r.conversation?.messages[0] ?? null;
    const activite = dernierMsg?.creeLe ?? r.conversation?.lastMessageAt ?? r.updatedAt;
    return {
      id: r.id,
      encadre: {
        id: r.student.id,
        matricule: r.student.studentNumber,
        nom: r.student.lastName,
        prenom: r.student.firstName,
        initiales: initialesDe(r.student.firstName, r.student.lastName),
      },
      niveau: r.niveau,
      annee: r.annee,
      libelle_sujet: ref.libelle_sujet,
      sujet: r.sujet,
      statut: r.statut,
      statut_label: statutLabel(r.statut),
      non_lus: nonLus,
      prochaine_reunion: reunion?.iso ?? null,
      prochaine_reunion_label: reunion?.label ?? null,
      prochaine_reunion_statut: reunion?.statut ?? null,
      activite_le: activite.toISOString(),
      mon_role: roleEncadrement(teacherId, r) ?? "directeur",
    };
  });

  if (niveau) items = items.filter((x) => x.niveau === niveau);
  if (options.statut) items = items.filter((x) => x.statut === options.statut);
  if (q) {
    items = items.filter((x) => {
      const hay = normaliser(`${x.encadre.prenom} ${x.encadre.nom} ${x.encadre.nom} ${x.encadre.prenom} ${x.encadre.matricule}`);
      return hay.includes(q);
    });
  }

  // Tri : non lus d'abord, puis activité récente.
  items.sort((a, b) => {
    const ua = a.non_lus > 0 ? 0 : 1;
    const ub = b.non_lus > 0 ? 0 : 1;
    if (ua !== ub) return ua - ub;
    const da = new Date(a.activite_le).getTime();
    const dbv = new Date(b.activite_le).getTime();
    if (da !== dbv) return dbv - da;
    return `${a.encadre.nom} ${a.encadre.prenom}`.localeCompare(`${b.encadre.nom} ${b.encadre.prenom}`, "fr");
  });

  const total = items.length;
  const debut = (page - 1) * taille;
  const pageItems = items.slice(debut, debut + taille);
  const suivant = debut + taille < total ? `/api/v1/enseignant/encadrements?page=${page + 1}&taille=${taille}` : null;
  return {
    donnees: pageItems,
    pagination: { page, taille, total, suivant },
  };
}

// ---------------------------------------------------------------------------
// S2 — Espace d'encadrement
// ---------------------------------------------------------------------------

export async function getEncadrementDetail(
  teacherId: string,
  encadrementId: string,
): Promise<EncadrementDetailView | null> {
  const r = await db.encadrement.findFirst({
    where: { id: encadrementId, OR: [{ teacherId }, { membres: { some: { teacherId } } }] },
    include: {
      student: true,
      conversation: true,
      membres: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } },
      reunions: { orderBy: [{ date: "asc" }, { debut: "asc" }] },
      jalons: { orderBy: [{ ordre: "asc" }, { id: "asc" }] },
    },
  });
  if (!r) return null;
  const membresCo = r.membres.map((m) => ({ id: m.teacher.id, nom: `Pr ${m.teacher.firstName} ${m.teacher.lastName}`.replace(/^Pr Pr\s+/i, "Pr ") }));
  const coEncadrants = r.membres.length > 0 ? membresCo : parseCoEncadrants(r.coEncadrants);

  const ref = niveauReferentiel(r.niveau);
  const reunion = prochaineReunionDe(r.reunions);
  const nonLus = r.conversation ? await compterNonLusEnseignant(r.conversation) : 0;
  const programme = parseProgramme(r.student.program);
  const today = aujourdhuiIso();

  const jalons: JalonView[] = r.jalons.map((j) => ({
    id: j.id,
    intitule: j.intitule,
    echeance: j.echeance ? toIsoDate(j.echeance) : null,
    echeance_label: formatJalonDate(j.echeance ? j.echeance.toISOString() : null, j.libelleDate),
    fait: j.fait,
  }));
  // Prochains jalons d'abord : non faits et non dépassés, par échéance.
  jalons.sort((a, b) => {
    const fa = a.fait || (a.echeance !== null && a.echeance < today) ? 1 : 0;
    const fb = b.fait || (b.echeance !== null && b.echeance < today) ? 1 : 0;
    if (fa !== fb) return fa - fb;
    return (a.echeance ?? "9999-12-31").localeCompare(b.echeance ?? "9999-12-31");
  });

  return {
    id: r.id,
    encadre: {
      id: r.student.id,
      matricule: r.student.studentNumber,
      nom: r.student.lastName,
      prenom: r.student.firstName,
      initiales: initialesDe(r.student.firstName, r.student.lastName),
    },
    faculte: programme.faculte,
    departement: programme.departement,
    niveau: r.niveau,
    annee: r.annee,
    libelle_sujet: ref.libelle_sujet,
    sujet: r.sujet,
    statut: r.statut,
    statut_label: statutLabel(r.statut),
    co_encadrants: coEncadrants,
    mon_role: roleEncadrement(teacherId, r) ?? "directeur",
    prochaine_reunion: reunion?.iso ?? null,
    prochaine_reunion_label: reunion?.label ?? null,
    prochaine_reunion_statut: reunion?.statut ?? null,
    non_lus: nonLus,
    conversation_id: r.conversation?.id ?? null,
    jalons,
    jalons_total: jalons.length,
    invitations: r.reunions
      .filter((x) => {
        if (x.statut === "annulee" || x.statut === "refusee") return false;
        const invites = parseListeIds(x.participants);
        return invites.includes(teacherId) && !parseReponses(x.reponses)[teacherId];
      })
      .map((x) => ({
        id: x.id,
        date: x.date,
        debut: x.debut,
        fin: x.fin,
        libelle: x.lieuLibelle,
      })),
  };
}

export async function listJalons(teacherId: string, encadrementId: string): Promise<JalonView[]> {
  const detail = await getEncadrementDetail(teacherId, encadrementId);
  if (!detail) throw new ErreurApi(404, "ENCADREMENT_INTROUVABLE", "Cet encadré n'existe plus.");
  return detail.jalons;
}

// ---------------------------------------------------------------------------
// S3 — Réunions
// ---------------------------------------------------------------------------

function reunionVersView(r: {
  id: string;
  encadrementId: string;
  date: string;
  debut: string;
  fin: string;
  lieuType: string;
  lieuLibelle: string;
  ordreDuJour: string;
  statut: string;
  motifAnnulation: string | null;
  participants?: string | null;
  createdAt: Date;
}): ReunionView {
  return {
    id: r.id,
    encadrement_id: r.encadrementId,
    date: r.date,
    debut: r.debut,
    fin: r.fin,
    lieu: { type: r.lieuType === "visio" ? "visio" : "salle", libelle: r.lieuLibelle },
    ordre_du_jour: r.ordreDuJour,
    statut: r.statut,
    statut_label: statutReunionLabel(r.statut),
    motif_annulation: r.motifAnnulation,
    participants: parseListeIds(r.participants),
    cree_le: r.createdAt.toISOString(),
  };
}

export type ConflitHoraire = {
  type: "cours" | "reunion" | "salle";
  message: string;
  date: string;
  debut: string;
  fin: string;
  libelle: string;
  salle?: string;
};

async function detecterConflit(
  teacherId: string,
  encadrementId: string,
  creneau: { date: string; debut: string; fin: string; lieuType: string; lieuLibelle: string },
  exclureReunionId: string | null,
): Promise<ConflitHoraire | null> {
  // Le service lit lui-même le calendrier en base : aucun rendu préalable requis.
  await getCalendrierPedagogique();
  const slots = await db.scheduleSlot.findMany({
    where: { cancelled: false },
    include: { course: { select: { code: true, title: true } } },
  });

  // 1. Cours de l'enseignant.
  for (const slot of slots) {
    if (slot.teacherId !== teacherId) continue;
    const jourDate = dateOfSlot(slot.week, slot.day);
    if (!jourDate) continue;
    const jour = toIsoDate(jourDate);
    if (jour !== creneau.date) continue;
    if (!intervallesSeChevauchent(slot.start, slot.end, creneau.debut, creneau.fin)) continue;
    return {
      type: "cours",
      message: `Vous avez cours le ${formatDateCourte(creneau.date)} de ${slot.start} à ${slot.end} : ${slot.course.code} — ${slot.course.title} (${slot.room}).`,
      date: creneau.date,
      debut: slot.start,
      fin: slot.end,
      libelle: `${slot.course.code} — ${slot.course.title}`,
      salle: slot.room,
    };
  }

  // 2. Autres réunions de l'enseignant.
  const reunions = await db.reunionEncadrement.findMany({
    where: {
      statut: { in: ["proposee", "confirmee"] },
      date: creneau.date,
      ...(exclureReunionId ? { id: { not: exclureReunionId } } : {}),
    },
    include: { encadrement: { include: { student: { select: { firstName: true, lastName: true } } } } },
  });
  for (const r of reunions) {
    if (r.teacherId === teacherId && intervallesSeChevauchent(r.debut, r.fin, creneau.debut, creneau.fin)) {
      return {
        type: "reunion",
        message: `Vous avez déjà une réunion le ${formatDateCourte(creneau.date)} de ${r.debut} à ${r.fin} avec ${r.encadrement.student.firstName} ${r.encadrement.student.lastName}.`,
        date: creneau.date,
        debut: r.debut,
        fin: r.fin,
        libelle: `Réunion avec ${r.encadrement.student.firstName} ${r.encadrement.student.lastName}`,
        salle: r.lieuLibelle,
      };
    }
  }

  // 3. Salle occupée (cours ou autre réunion).
  if (creneau.lieuType === "salle") {
    const salle = normaliser(creneau.lieuLibelle);
    for (const slot of slots) {
      if (normaliser(slot.room) !== salle) continue;
      const jourDate = dateOfSlot(slot.week, slot.day);
      if (!jourDate) continue;
      const jour = toIsoDate(jourDate);
      if (jour !== creneau.date) continue;
      if (!intervallesSeChevauchent(slot.start, slot.end, creneau.debut, creneau.fin)) continue;
      return {
        type: "salle",
        message: `La salle « ${creneau.lieuLibelle} » est occupée le ${formatDateCourte(creneau.date)} de ${slot.start} à ${slot.end} (${slot.course.code} — ${slot.course.title}).`,
        date: creneau.date,
        debut: slot.start,
        fin: slot.end,
        libelle: `${slot.course.code} — ${slot.course.title}`,
        salle: slot.room,
      };
    }
    for (const r of reunions) {
      if (r.encadrementId === encadrementId && exclureReunionId && r.id === exclureReunionId) continue;
      if (normaliser(r.lieuLibelle) !== salle) continue;
      if (!intervallesSeChevauchent(r.debut, r.fin, creneau.debut, creneau.fin)) continue;
      return {
        type: "salle",
        message: `La salle « ${creneau.lieuLibelle} » est déjà réservée le ${formatDateCourte(creneau.date)} de ${r.debut} à ${r.fin}.`,
        date: creneau.date,
        debut: r.debut,
        fin: r.fin,
        libelle: "Réunion d'encadrement",
        salle: r.lieuLibelle,
      };
    }
  }

  return null;
}

export async function createReunion(
  teacherId: string,
  encadrementId: string,
  raw: Record<string, unknown>,
  idempotencyKey: string | null,
): Promise<ReunionView> {
  const enc = await db.encadrement.findFirst({
    where: { id: encadrementId, OR: [{ teacherId }, { membres: { some: { teacherId } } }] },
    include: { student: true, membres: true, teacher: { select: { firstName: true, lastName: true } } },
  });
  if (!enc) throw new ErreurApi(404, "ENCADREMENT_INTROUVABLE", "Cet encadré n'existe plus.");

  if (idempotencyKey) {
    const existante = await db.reunionEncadrement.findUnique({ where: { idempotencyKey } });
    if (existante) {
      if (existante.encadrementId !== encadrementId || existante.teacherId !== teacherId) {
        throw new ErreurApi(409, "CLE_IDEMPOTENCE", "Cette clé d'idempotence a déjà été utilisée.");
      }
      return reunionVersView(existante);
    }
  }

  const validation = validateReunion({
    date: typeof raw.date === "string" ? raw.date : "",
    debut: typeof raw.debut === "string" ? raw.debut : "",
    fin: typeof raw.fin === "string" ? raw.fin : "",
    lieu: typeof raw.lieu === "string" ? raw.lieu : "",
    ordreDuJour: typeof raw.ordre_du_jour === "string" ? raw.ordre_du_jour : "",
  });
  if (!validation.ok) {
    throw new ErreurApi(422, "VALIDATION", "Vérifiez les champs du formulaire.", { champs: validation.erreurs });
  }
  const v = validation.value;

  const conflit = await detecterConflit(teacherId, encadrementId, v, null);
  if (conflit) {
    throw new ErreurApi(409, "CONFLIT_HORAIRE", conflit.message, { conflit });
  }

  const invitesPossibles = enc.membres.map((m) => m.teacherId);
  const participants = Array.isArray(raw.participants)
    ? raw.participants.filter((x): x is string => typeof x === "string" && invitesPossibles.includes(x))
    : invitesPossibles;
  const reunion = await db.reunionEncadrement.create({
    data: {
      encadrementId,
      teacherId,
      date: v.date,
      debut: v.debut,
      fin: v.fin,
      lieuType: v.lieuType,
      lieuLibelle: v.lieuLibelle,
      ordreDuJour: v.ordreDuJour,
      statut: "proposee",
      participants: JSON.stringify(participants),
      reponses: "{}",
      idempotencyKey,
    },
  });

  for (const membre of enc.membres) {
    if (!participants.includes(membre.teacherId)) continue;
    await createTeacherNotification({
      teacherId: membre.teacherId,
      type: "REUNION",
      title: `Invitation à une réunion — ${enc.student.firstName} ${enc.student.lastName}`,
      body: `${enc.teacher.firstName} ${enc.teacher.lastName} propose une réunion le ${formatDateLongue(v.date)} de ${v.debut} à ${v.fin} · ${v.lieuLibelle}. Confirmez votre présence.`,
      link: `/enseignant/encadres/${encadrementId}`,
      dedupeKey: `reunion-invitation:${reunion.id}:${membre.teacherId}`,
    });
  }

  // Notification de l'encadré : la réunion est en attente de sa confirmation.
  await createNotification({
    studentId: enc.studentId,
    type: "REUNION",
    title: `Réunion proposée — ${enc.sujet}`,
    body: `${enc.teacher.firstName} ${enc.teacher.lastName} propose une réunion le ${formatDateLongue(v.date)} de ${v.debut} à ${v.fin} · ${v.lieuLibelle}. Confirmez votre présence.`,
    link: "/ma-these/reunions",
    dedupeKey: `reunion-proposee:${reunion.id}`,
  });

  return reunionVersView(reunion);
}

export async function updateReunion(
  teacherId: string,
  reunionId: string,
  raw: Record<string, unknown>,
): Promise<ReunionView> {
  const reunion = await db.reunionEncadrement.findUnique({
    where: { id: reunionId },
    include: {
      encadrement: { include: { student: true, membres: true, teacher: { select: { firstName: true, lastName: true } } } },
    },
  });
  if (!reunion) throw new ErreurApi(404, "REUNION_INTROUVABLE", "Cette réunion n'existe plus.");
  if (!roleEncadrement(teacherId, reunion.encadrement)) throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  const enc = reunion.encadrement;

  if (raw.statut === "annulee") {
    if (reunion.statut === "annulee") return reunionVersView(reunion);
    const motif = typeof raw.motif === "string" ? raw.motif.trim().slice(0, 300) : null;
    const updated = await db.reunionEncadrement.update({
      where: { id: reunionId },
      data: { statut: "annulee", motifAnnulation: motif },
    });
    await createNotification({
      studentId: enc.studentId,
      type: "REUNION",
      title: `Réunion annulée — ${enc.sujet}`,
      body: `La réunion du ${formatDateLongue(reunion.date)} de ${reunion.debut} à ${reunion.fin} a été annulée${motif ? ` : ${motif}` : "."}`,
      link: "/ma-these/reunions",
      dedupeKey: `reunion-annulee:${reunion.id}`,
    });
    return reunionVersView(updated);
  }

  // Déplacement : on revalide et on repasse en attente de confirmation.
  const validation = validateReunion({
    date: typeof raw.date === "string" ? raw.date : reunion.date,
    debut: typeof raw.debut === "string" ? raw.debut : reunion.debut,
    fin: typeof raw.fin === "string" ? raw.fin : reunion.fin,
    lieu: typeof raw.lieu === "string" ? raw.lieu : reunion.lieuLibelle,
    ordreDuJour: typeof raw.ordre_du_jour === "string" ? raw.ordre_du_jour : reunion.ordreDuJour,
  });
  if (!validation.ok) {
    throw new ErreurApi(422, "VALIDATION", "Vérifiez les champs du formulaire.", { champs: validation.erreurs });
  }
  const v = validation.value;
  const conflit = await detecterConflit(teacherId, reunion.encadrementId, v, reunion.id);
  if (conflit) throw new ErreurApi(409, "CONFLIT_HORAIRE", conflit.message, { conflit });

  const updated = await db.reunionEncadrement.update({
    where: { id: reunionId },
    data: {
      date: v.date,
      debut: v.debut,
      fin: v.fin,
      lieuType: v.lieuType,
      lieuLibelle: v.lieuLibelle,
      ordreDuJour: v.ordreDuJour,
      statut: "proposee",
    },
  });
  await createNotification({
    studentId: enc.studentId,
    type: "REUNION",
    title: `Réunion modifiée — ${enc.sujet}`,
    body: `${enc.teacher.firstName} ${enc.teacher.lastName} propose une nouvelle date : le ${formatDateLongue(v.date)} de ${v.debut} à ${v.fin} · ${v.lieuLibelle}.`,
    link: "/ma-these/reunions",
  });
  return reunionVersView(updated);
}

/** Réponse de l'encadré à une invitation (côté étudiant, API partagée). */
export async function repondreReunion(
  studentId: string,
  reunionId: string,
  reponse: string,
): Promise<ReunionView> {
  if (reponse !== "confirmee" && reponse !== "refusee") {
    throw new ErreurApi(422, "VALIDATION", "La réponse doit être « confirmee » ou « refusee ».");
  }
  const reunion = await db.reunionEncadrement.findUnique({
    where: { id: reunionId },
    include: { encadrement: { include: { student: true } } },
  });
  if (!reunion) throw new ErreurApi(404, "REUNION_INTROUVABLE", "Cette réunion n'existe plus.");
  if (reunion.encadrement.studentId !== studentId) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  }
  if (reunion.statut !== "proposee") {
    throw new ErreurApi(409, "REUNION_DEJA_TRAITEE", "Cette réunion n'est plus en attente de réponse.");
  }
  const updated = await db.reunionEncadrement.update({
    where: { id: reunionId },
    data: { statut: reponse },
  });
  const etu = reunion.encadrement.student;
  await createTeacherNotification({
    teacherId: reunion.teacherId,
    type: "REUNION",
    title: `${reponse === "confirmee" ? "Réunion confirmée" : "Réunion refusée"} — ${etu.firstName} ${etu.lastName}`,
    body: `Réunion du ${formatDateLongue(reunion.date)} de ${reunion.debut} à ${reunion.fin} · ${reunion.lieuLibelle}.`,
    link: `/enseignant/encadres/${reunion.encadrementId}`,
    important: reponse === "refusee",
    dedupeKey: `reunion-reponse:${reunion.id}:${reponse}`,
  });
  publish([`teacher:${reunion.teacherId}`, `conv:${reunion.encadrementId}`], "conversation.mise_a_jour", {
    encadrement_id: reunion.encadrementId,
  });
  return reunionVersView(updated);
}

export async function listerReunions(teacherId: string, encadrementId: string): Promise<ReunionView[]> {  const enc = await db.encadrement.findFirst({
    where: { id: encadrementId, OR: [{ teacherId }, { membres: { some: { teacherId } } }] },
    select: { id: true },
  });
  if (!enc) throw new ErreurApi(404, "ENCADREMENT_INTROUVABLE", "Cet encadré n'existe plus.");
  const rows = await db.reunionEncadrement.findMany({
    where: { encadrementId },
    orderBy: [{ date: "asc" }, { debut: "asc" }],
  });
  return rows.map(reunionVersView);
}

/** Réponse d'un enseignant invité (co-encadrant) à une invitation à une réunion. */
export async function repondreInvitationEnseignant(
  teacherId: string,
  reunionId: string,
  reponse: string,
): Promise<ReunionView> {
  if (reponse !== "confirmee" && reponse !== "refusee") {
    throw new ErreurApi(422, "VALIDATION", "La réponse doit être « confirmee » ou « refusee ».");
  }
  const reunion = await db.reunionEncadrement.findUnique({ where: { id: reunionId } });
  if (!reunion) throw new ErreurApi(404, "REUNION_INTROUVABLE", "Cette réunion n'existe plus.");
  if (!parseListeIds(reunion.participants).includes(teacherId)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'êtes pas invité à cette réunion.");
  }
  if (reunion.statut === "annulee") {
    throw new ErreurApi(409, "REUNION_ANNULEE", "Cette réunion a été annulée.");
  }
  const reponses = { ...parseReponses(reunion.reponses), [teacherId]: reponse };
  const updated = await db.reunionEncadrement.update({
    where: { id: reunionId },
    data: { reponses: JSON.stringify(reponses) },
  });
  return reunionVersView(updated);
}

/** Réunions confirmées d'une semaine, pour l'emploi du temps enseignant. */
export async function getConfirmedReunionsForWeek(teacherId: string, du: string, au: string) {
  const rows = await db.reunionEncadrement.findMany({
    where: { statut: "confirmee", date: { gte: du, lte: au } },
    include: { encadrement: { include: { student: { select: { firstName: true, lastName: true } } } } },
    orderBy: [{ date: "asc" }, { debut: "asc" }],
  });
  return rows.filter((r) => reunionConfirmeePourEnseignant(r, teacherId)).map((r) => ({
    id: r.id,
    date: r.date,
    debut: r.debut,
    fin: r.fin,
    lieu: r.lieuLibelle,
    titre: `Réunion d'encadrement — ${r.encadrement.student.firstName} ${r.encadrement.student.lastName}`,
    encadrement_id: r.encadrementId,
  }));
}

export async function getSallesDisponibles(
  teacherId: string,
  date: string,
  debut: string,
  fin: string,
): Promise<{ donnees: { libelle: string; type: "salle" | "visio"; disponible: boolean }[] }> {
  // Lecture directe du calendrier en base, sans dépendre d'un rendu précédent.
  await getCalendrierPedagogique();
  const slots = await db.scheduleSlot.findMany({
    where: { cancelled: false },
    select: { week: true, day: true, start: true, end: true, room: true },
  });
  const reunions = await db.reunionEncadrement.findMany({
    where: { date, statut: { in: ["proposee", "confirmee"] } },
    select: { debut: true, fin: true, lieuLibelle: true },
  });
  const salles = new Set<string>(["Salle de réunion du laboratoire"]);
  for (const s of slots) salles.add(s.room);
  const resultat: { libelle: string; type: "salle" | "visio"; disponible: boolean }[] = [];
  for (const libelle of salles) {
    const cible = normaliser(libelle);
    const occupee =
      slots.some((s) => {
        if (normaliser(s.room) !== cible) return false;
        const jour = dateOfSlot(s.week, s.day);
        if (!jour) return false;
        return toIsoDate(jour) === date && intervallesSeChevauchent(s.start, s.end, debut, fin);
      }) ||
      reunions.some(
        (r) => normaliser(r.lieuLibelle) === cible && intervallesSeChevauchent(r.debut, r.fin, debut, fin),
      );
    resultat.push({ libelle, type: "salle", disponible: !occupee });
  }
  resultat.sort((a, b) => Number(b.disponible) - Number(a.disponible) || a.libelle.localeCompare(b.libelle, "fr"));
  resultat.push({ libelle: "Visioconférence", type: "visio", disponible: true });
  void teacherId;
  return { donnees: resultat };
}

/** Encadrement de l'étudiant connecté (API partagée, chantier étudiant à venir). */
export async function getEncadrementEtudiant(studentId: string) {
  const row = await db.encadrement.findFirst({
    where: { studentId },
    include: {
      teacher: { select: { id: true, firstName: true, lastName: true, teacherNumber: true } },
      membres: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } },
      reunions: { orderBy: [{ date: "asc" }, { debut: "asc" }] },
      jalons: { orderBy: [{ ordre: "asc" }] },
      conversation: { select: { id: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    encadrant: {
      id: row.teacher.id,
      nom: `${row.teacher.firstName} ${row.teacher.lastName}`,
      matricule: row.teacher.teacherNumber,
    },
    niveau: row.niveau,
    annee: row.annee,
    libelle_sujet: niveauReferentiel(row.niveau).libelle_sujet,
    sujet: row.sujet,
    statut: row.statut,
    statut_label: statutLabel(row.statut),
    directeur: {
      id: row.teacher.id,
      nom: `${row.teacher.firstName} ${row.teacher.lastName}`,
    },
    co_encadrants:
      row.membres.length > 0
        ? row.membres.map((m) => ({
            id: m.teacher.id,
            nom: `${m.teacher.firstName} ${m.teacher.lastName}`,
            role: m.role,
          }))
        : parseCoEncadrants(row.coEncadrants).map((c) => ({ ...c, role: "co_encadrant" })),
    conversation_id: row.conversation?.id ?? null,
    reunions: row.reunions.map(reunionVersView),
    jalons: row.jalons.map((j) => ({
      id: j.id,
      intitule: j.intitule,
      echeance: j.echeance ? toIsoDate(j.echeance) : null,
      echeance_label: formatJalonDate(j.echeance ? j.echeance.toISOString() : null, j.libelleDate),
      fait: j.fait,
    })),
  };
}
