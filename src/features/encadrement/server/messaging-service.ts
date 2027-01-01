import { db } from "@/lib/db";
import { enqueuerSortant } from "@/features/synchronisation/server/sync-service";
import { createNotification } from "@/lib/notifications";
import { createTeacherNotification, getTeacherUnreadCount } from "./notifications";
import { publish } from "./events";
import { ErreurApi } from "./http";
import { conversationTimeLabel } from "../domain/format";
import {
  initialesDe,
  niveauAnneeCourt,
  niveauReferentiel,
  type ConversationDetailView,
  type ConversationListResponse,
  type ConversationSummary,
  type InterlocuteursResponse,
  type MessageView,
  type PieceJointeView,
} from "../domain/types";
import {
  MESSAGE_FICHIER_MAX_BYTES,
  MESSAGE_FICHIERS_MAX,
  MESSAGE_PAR_MINUTE,
  MESSAGE_TEXTE_MAX,
  fichierAccepte,
  versionDepuisNom,
} from "../domain/validation";
import type { Acteur } from "./actor";

const ADMIN_LABEL = "Administration · Département";
const ADMIN_ID = "administration:departement";

function normaliser(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function estProprietaire(
  acteur: Pick<Acteur, "role" | "id">,
  conv: { teacherId: string; studentId: string | null },
): boolean {
  return acteur.role === "enseignant" ? conv.teacherId === acteur.id : conv.studentId === acteur.id;
}

function parsePieces(raw: string | null | undefined): PieceJointeView[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object")
      .map((x) => ({
        id: typeof x.id === "string" ? x.id : "",
        nom: typeof x.nom === "string" ? x.nom : "Fichier",
        type: typeof x.type === "string" ? x.type : "Fichier",
        taille: typeof x.taille === "number" ? x.taille : 0,
        version: typeof x.version === "string" ? x.version : null,
      }))
      .filter((x) => x.id !== "");
  } catch {
    return [];
  }
}

function statutMessage(v: string): MessageView["statut"] {
  return v === "lu" || v === "distribue" ? v : "envoye";
}

function messageVersView(m: {
  id: string;
  conversationId: string;
  auteurRole: string;
  auteurId: string | null;
  texte: string;
  piecesJointes: string;
  statut: string;
  idempotencyKey: string | null;
  creeLe: Date;
}): MessageView {
  return {
    id: m.id,
    conversation_id: m.conversationId,
    auteur: { id: m.auteurId, role: m.auteurRole },
    texte: m.texte,
    pieces_jointes: parsePieces(m.piecesJointes),
    cree_le: m.creeLe.toISOString(),
    statut: statutMessage(m.statut),
    idempotency_key: m.idempotencyKey,
  };
}

async function compterNonLus(
  role: "enseignant" | "etudiant",
  conv: { id: string; teacherLastReadAt: Date | null; studentLastReadAt: Date | null },
): Promise<number> {
  if (role === "enseignant") {
    return db.message.count({
      where: {
        conversationId: conv.id,
        auteurRole: { in: ["encadre", "administration"] },
        statut: { not: "lu" },
      },
    });
  }
  return db.message.count({
    where: {
      conversationId: conv.id,
      auteurRole: "enseignant",
      statut: { not: "lu" },
    },
  });
}

type ConvBrute = {
  id: string;
  type: string;
  teacherId: string;
  studentId: string | null;
  adminLabel: string | null;
  encadrementId: string | null;
  teacherLastReadAt: Date | null;
  studentLastReadAt: Date | null;
  lastMessageAt: Date;
  encadrement: { id: string; niveau: string; annee: string } | null;
  messages: { texte: string; piecesJointes: string; creeLe: Date; auteurRole: string }[];
};

function apercuMessage(texte: string, pieces: string): string {
  const t = texte.replace(/\s+/g, " ").trim();
  if (t) return t;
  const p = parsePieces(pieces);
  return p.length > 0 ? `Pièce jointe : ${p.map((x) => x.nom).join(", ")}` : "";
}

function sousTitreEncadrement(enc: { niveau: string; annee: string } | null): string {
  return enc ? niveauAnneeCourt(enc.niveau, enc.annee) : "";
}

async function resumeDepuisBrute(
  acteur: Pick<Acteur, "role" | "id">,
  conv: ConvBrute,
  ctx: {
    etudiant?: { firstName: string; lastName: string; studentNumber: string } | null;
    enseignant?: { firstName: string; lastName: string; teacherNumber: string } | null;
    maintenant: Date;
  },
): Promise<ConversationSummary> {
  const nonLus = await compterNonLus(acteur.role, conv);
  const dernier = conv.messages[0] ?? null;
  let interlocuteur: ConversationSummary["interlocuteur"];
  if (acteur.role === "enseignant") {
    if (conv.type === "administration") {
      interlocuteur = {
        id: "administration",
        nom: conv.adminLabel ?? ADMIN_LABEL,
        initiales: "AD",
        sous_titre: "Administration",
      };
    } else {
      const etu = ctx.etudiant;
      interlocuteur = {
        id: etu ? (conv.studentId ?? "") : (conv.studentId ?? ""),
        nom: etu ? `${etu.firstName} ${etu.lastName}` : "Encadré",
        initiales: etu ? initialesDe(etu.firstName, etu.lastName) : "?",
        sous_titre: sousTitreEncadrement(conv.encadrement),
      };
    }
  } else {
    const ens = ctx.enseignant;
    interlocuteur = {
      id: conv.teacherId,
      nom: ens ? `${ens.firstName} ${ens.lastName}` : "Enseignant",
      initiales: ens ? initialesDe(ens.firstName, ens.lastName) : "?",
      sous_titre: sousTitreEncadrement(conv.encadrement),
    };
  }
  const activite = dernier?.creeLe ?? conv.lastMessageAt;
  return {
    id: conv.id,
    type: conv.type === "administration" ? "administration" : "encadre",
    interlocuteur,
    encadrement_id: conv.encadrementId,
    dernier_message: dernier
      ? {
          texte: apercuMessage(dernier.texte, dernier.piecesJointes),
          cree_le: dernier.creeLe.toISOString(),
          auteur_role: dernier.auteurRole,
        }
      : null,
    heure_label: conversationTimeLabel(activite.toISOString(), ctx.maintenant),
    non_lus: nonLus,
    activite_le: activite.toISOString(),
  };
}

const INCLUDE_CONV = {
  messages: { orderBy: [{ creeLe: "desc" as const }, { id: "desc" as const }], take: 1 },
  encadrement: { select: { id: true, niveau: true, annee: true } },
};

/** Plafond de la liste des conversations d'un acteur (les plus récentes d'abord). */
export const CONVERSATIONS_LISTE_MAX = 500;
/** Plafond de la liste des interlocuteurs d'un enseignant. */
export const INTERLOCUTEURS_LISTE_MAX = 500;

export type ListConversationsOptions = {
  filtre?: string | null;
  q?: string | null;
};

export async function listConversations(
  acteur: Pick<Acteur, "role" | "id">,
  options: ListConversationsOptions = {},
): Promise<ConversationListResponse> {
  const where = acteur.role === "enseignant" ? { teacherId: acteur.id } : { studentId: acteur.id };
  // Liste plafonnée aux conversations les plus récentes (charge : milliers de fils possibles).
  const convs = await db.conversation.findMany({
    where,
    include: INCLUDE_CONV,
    orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
    take: CONVERSATIONS_LISTE_MAX,
  });
  const maintenant = new Date();

  const studentIds = [...new Set(convs.map((c) => c.studentId).filter((x): x is string => Boolean(x)))];
  const teacherIds = [...new Set(convs.map((c) => c.teacherId))];
  const [students, teachers] = await Promise.all([
    studentIds.length
      ? db.student.findMany({
          where: { id: { in: studentIds } },
          select: { id: true, firstName: true, lastName: true, studentNumber: true },
        })
      : Promise.resolve([]),
    acteur.role === "etudiant"
      ? db.teacher.findMany({
          where: { id: { in: teacherIds } },
          select: { id: true, firstName: true, lastName: true, teacherNumber: true },
        })
      : Promise.resolve([]),
  ]);
  const etuMap = new Map(students.map((s) => [s.id, s]));
  const ensMap = new Map(teachers.map((t) => [t.id, t]));

  const filtre = (options.filtre ?? "tous").trim();
  const q = options.q ? normaliser(options.q) : "";

  let summaries: ConversationSummary[] = [];
  for (const c of convs) {
    const etu = c.studentId ? etuMap.get(c.studentId) ?? null : null;
    const ens = ensMap.get(c.teacherId) ?? null;
    if (q) {
      const hay = normaliser(
        c.type === "administration"
          ? c.adminLabel ?? ADMIN_LABEL
          : etu
            ? `${etu.firstName} ${etu.lastName} ${etu.studentNumber}`
            : ens
              ? `${ens.firstName} ${ens.lastName} ${ens.teacherNumber}`
              : "",
      );
      if (!hay.includes(q)) continue;
    }
    if (filtre === "encadres" && c.type !== "encadre") continue;
    if (filtre === "encadre" && c.type !== "encadre") continue;
    if (filtre === "administration" && c.type !== "administration") continue;
    const summary = await resumeDepuisBrute(acteur, c, { etudiant: etu, enseignant: ens, maintenant });
    if ((filtre === "non_lus" || filtre === "non-lus") && summary.non_lus <= 0) continue;
    summaries.push(summary);
  }

  summaries.sort((a, b) => new Date(b.activite_le).getTime() - new Date(a.activite_le).getTime());
  const totalNonLus = summaries.reduce((acc, s) => acc + s.non_lus, 0);
  return { donnees: summaries, total_non_lus: totalNonLus };
}

export async function getConversation(
  acteur: Pick<Acteur, "role" | "id">,
  conversationId: string,
  options: { avant?: string | null; limite?: number } = {},
): Promise<ConversationDetailView> {
  const conv = await db.conversation.findUnique({
    where: { id: conversationId },
    include: INCLUDE_CONV,
  });
  if (!conv) throw new ErreurApi(404, "CONVERSATION_INTROUVABLE", "Cette conversation n'existe pas.");
  if (!estProprietaire(acteur, conv)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  }

  const limite = Math.min(Math.max(options.limite ?? 30, 1), 50);
  const rows = await db.message.findMany({
    where: { conversationId },
    orderBy: [{ creeLe: "desc" }, { id: "desc" }],
    take: limite + 1,
    ...(options.avant ? { cursor: { id: options.avant }, skip: 1 } : {}),
  });
  const hasMore = rows.length > limite;
  const page = hasMore ? rows.slice(0, limite) : rows;
  const asc = page.slice().reverse();
  const total = await db.message.count({ where: { conversationId } });

  const etudiant =
    conv.studentId !== null
      ? await db.student.findUnique({
          where: { id: conv.studentId },
          select: { firstName: true, lastName: true, studentNumber: true },
        })
      : null;
  const enseignant =
    acteur.role === "etudiant"
      ? await db.teacher.findUnique({
          where: { id: conv.teacherId },
          select: { firstName: true, lastName: true, teacherNumber: true },
        })
      : null;
  const summary = await resumeDepuisBrute(acteur, conv, { etudiant, enseignant, maintenant: new Date() });

  return {
    conversation: summary,
    niveau_label: conv.encadrement
      ? `${niveauReferentiel(conv.encadrement.niveau).libelle} · ${conv.encadrement.annee}`
      : null,
    encadrement_id: conv.encadrementId,
    messages: asc.map(messageVersView),
    pagination: {
      avant: null,
      total,
      suivant: hasMore ? asc[0]?.id ?? null : null,
    },
  };
}

const globalForRate = globalThis as unknown as { __uconnectMsgRate?: Map<string, number[]> };

function verifierDebit(acteur: Pick<Acteur, "role" | "id">): void {
  if (!globalForRate.__uconnectMsgRate) globalForRate.__uconnectMsgRate = new Map();
  const map = globalForRate.__uconnectMsgRate;
  const key = `${acteur.role}:${acteur.id}`;
  const maintenant = Date.now();
  const recents = (map.get(key) ?? []).filter((t) => maintenant - t < 60_000);
  if (recents.length >= MESSAGE_PAR_MINUTE) {
    throw new ErreurApi(429, "TROP_DE_MESSAGES", "Vous envoyez trop de messages. Réessayez dans un instant.");
  }
  recents.push(maintenant);
  map.set(key, recents);
}

export type SendMessageInput = {
  texte: string;
  pieces_jointes: string[];
};

export async function sendMessage(
  acteur: Acteur,
  conversationId: string,
  raw: Record<string, unknown>,
  idempotencyKey: string | null,
): Promise<MessageView> {
  const conv = await db.conversation.findUnique({ where: { id: conversationId } });
  if (!conv) throw new ErreurApi(404, "CONVERSATION_INTROUVABLE", "Cette conversation n'existe pas.");
  if (!estProprietaire(acteur, conv)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  }

  if (idempotencyKey) {
    const existant = await db.message.findUnique({ where: { idempotencyKey } });
    if (existant) {
      if (existant.conversationId !== conversationId) {
        throw new ErreurApi(409, "CLE_IDEMPOTENCE", "Cette clé d'idempotence a déjà été utilisée.");
      }
      return messageVersView(existant);
    }
  }

  const texte = typeof raw.texte === "string" ? raw.texte.replace(/\r\n/g, "\n").trim() : "";
  const idsBruts = Array.isArray(raw.pieces_jointes)
    ? raw.pieces_jointes.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    : [];
  const ids = [...new Set(idsBruts)].slice(0, MESSAGE_FICHIERS_MAX);

  if (texte.length > MESSAGE_TEXTE_MAX) {
    throw new ErreurApi(422, "VALIDATION", `Le message ne doit pas dépasser ${MESSAGE_TEXTE_MAX} caractères.`, {
      champs: { texte: `Le message ne doit pas dépasser ${MESSAGE_TEXTE_MAX} caractères.` },
    });
  }
  if (!texte && ids.length === 0) {
    throw new ErreurApi(422, "VALIDATION", "Écrivez un message ou joignez un fichier.", {
      champs: { texte: "Écrivez un message ou joignez un fichier." },
    });
  }

  let pieces: PieceJointeView[] = [];
  if (ids.length > 0) {
    const fichiers = await db.fichierMessage.findMany({ where: { id: { in: ids } } });
    const parId = new Map(fichiers.map((f) => [f.id, f]));
    pieces = ids
      .map((id) => parId.get(id))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .map((f) => ({ id: f.id, nom: f.nom, type: f.type, taille: f.taille, version: f.version }));
  }

  verifierDebit(acteur);

  const maintenant = new Date();
  const auteurRole = acteur.role === "enseignant" ? "enseignant" : "encadre";
  const message = await db.$transaction(async (tx) => {
    const m = await tx.message.create({
      data: {
        conversationId,
        auteurRole,
        auteurId: acteur.id,
        texte,
        piecesJointes: JSON.stringify(pieces),
        statut: "envoye",
        idempotencyKey,
        creeLe: maintenant,
      },
    });
    await enqueuerSortant(
      {
        cle: `message:${m.id}`,
        entite: "message",
        idCentral: m.id,
        operation: "creer",
        donnees: { conversationId, auteurRole, auteurId: acteur.id, texte, pieces, creeLe: maintenant.toISOString() } as Record<string, unknown>,
      },
      tx,
    );
    await tx.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: maintenant,
        ...(acteur.role === "enseignant" ? { teacherLastReadAt: maintenant } : { studentLastReadAt: maintenant }),
      },
    });
    return m;
  });

  const vue = messageVersView(message);
  const canaux = [`conv:${conv.id}`, `teacher:${conv.teacherId}`];
  if (conv.studentId) canaux.push(`student:${conv.studentId}`);

  publish(canaux, "message.cree", { conversation_id: conv.id, message: vue });
  publish(canaux, "conversation.mise_a_jour", { conversation_id: conv.id });

  const apercu = (texte || `Pièce jointe : ${pieces.map((p) => p.nom).join(", ")}`).slice(0, 140);

  if (acteur.role === "enseignant") {
    if (conv.studentId) {
      await createNotification({
        studentId: conv.studentId,
        type: "MESSAGE",
        title: `Nouveau message de ${acteur.prenom} ${acteur.nom}`,
        body: apercu,
        link: `/messages/fil/${conv.id}`,
        dedupeKey: `message:${message.id}`,
      });
    }
  } else {
    await createTeacherNotification({
      teacherId: conv.teacherId,
      type: "MESSAGE",
      title: `Nouveau message de ${acteur.prenom} ${acteur.nom}`,
      body: apercu,
      link: `/enseignant/messages/fil/${conv.id}`,
      dedupeKey: `message:${message.id}`,
    });
  }

  if (acteur.role === "enseignant") {
    const total = conv.studentId
      ? await getUnreadCounter({ role: "etudiant", id: conv.studentId })
      : 0;
    if (conv.studentId) publish([`student:${conv.studentId}`], "compteur.non_lus", { role: "etudiant", count: total });
  } else {
    const total = await getUnreadCounter({ role: "enseignant", id: conv.teacherId });
    const notifs = await getTeacherUnreadCount(conv.teacherId);
    publish([`teacher:${conv.teacherId}`], "compteur.non_lus", { role: "enseignant", count: total, notifications: notifs });
  }

  return vue;
}

export async function markConversationRead(
  acteur: Acteur,
  conversationId: string,
): Promise<{ total_non_lus: number }> {
  const conv = await db.conversation.findUnique({ where: { id: conversationId } });
  if (!conv) throw new ErreurApi(404, "CONVERSATION_INTROUVABLE", "Cette conversation n'existe pas.");
  if (!estProprietaire(acteur, conv)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  }
  const maintenant = new Date();
  const autresRoles = acteur.role === "enseignant" ? ["encadre", "administration"] : ["enseignant"];
  const res = await db.message.updateMany({
    where: { conversationId, auteurRole: { in: autresRoles }, statut: { not: "lu" } },
    data: { statut: "lu" },
  });
  await db.conversation.update({
    where: { id: conversationId },
    data: acteur.role === "enseignant" ? { teacherLastReadAt: maintenant } : { studentLastReadAt: maintenant },
  });

  const canaux = [`conv:${conv.id}`, `teacher:${conv.teacherId}`];
  if (conv.studentId) canaux.push(`student:${conv.studentId}`);
  if (res.count > 0) {
    publish(canaux, "message.lu", { conversation_id: conv.id, statut: "lu", par: acteur.role });
    publish(canaux, "conversation.mise_a_jour", { conversation_id: conv.id });
  }

  const total = await getUnreadCounter(acteur);
  if (acteur.role === "enseignant") {
    publish([`teacher:${acteur.id}`], "compteur.non_lus", {
      role: "enseignant",
      count: total,
      notifications: await getTeacherUnreadCount(acteur.id),
    });
  } else {
    publish([`student:${acteur.id}`], "compteur.non_lus", { role: "etudiant", count: total });
  }
  return { total_non_lus: total };
}

export async function getUnreadCounter(acteur: Pick<Acteur, "role" | "id">): Promise<number> {
  if (acteur.role === "enseignant") {
    return db.message.count({
      where: {
        auteurRole: { in: ["encadre", "administration"] },
        statut: { not: "lu" },
        conversation: { teacherId: acteur.id, teacherFolder: "reception" },
      },
    });
  }
  return db.message.count({
    where: {
      auteurRole: "enseignant",
      statut: { not: "lu" },
      conversation: { studentId: acteur.id, studentFolder: "reception" },
    },
  });
}

export async function uploadFichier(acteur: Acteur, file: File): Promise<PieceJointeView> {
  if (!file || file.size <= 0) {
    throw new ErreurApi(422, "FICHIER_VIDE", "Le fichier est vide.");
  }
  if (file.size > MESSAGE_FICHIER_MAX_BYTES) {
    throw new ErreurApi(413, "FICHIER_TROP_VOLUMINEUX", "Le fichier dépasse la taille maximale autorisée (10 Mo).");
  }
  if (!fichierAccepte(file.name)) {
    throw new ErreurApi(415, "TYPE_FICHIER_REFUSE", "Ce type de fichier n'est pas accepté.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = file.name.includes(".") ? file.name.split(".").pop()?.toUpperCase() ?? "Fichier" : "Fichier";
  const type = ext || "Fichier";
  const version = versionDepuisNom(file.name);
  const cree = await db.fichierMessage.create({
    data: {
      nom: file.name.slice(0, 180),
      type,
      taille: file.size,
      version,
      content: buffer,
      uploadedPar: `${acteur.role}:${acteur.id}`,
    },
  });
  return { id: cree.id, nom: cree.nom, type: cree.type, taille: cree.taille, version: cree.version };
}

export async function createOrGetConversation(
  acteur: Pick<Acteur, "role" | "id">,
  raw: Record<string, unknown>,
): Promise<ConversationSummary> {
  if (acteur.role !== "enseignant") {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  }
  const type = typeof raw.type === "string" ? raw.type : "";
  const interlocuteurId = typeof raw.interlocuteur_id === "string" ? raw.interlocuteur_id : "";

  if (type === "administration") {
    let conv = await db.conversation.findFirst({
      where: { teacherId: acteur.id, type: "administration" },
      include: INCLUDE_CONV,
    });
    if (!conv) {
      const cree = await db.conversation.create({
        data: {
          type: "administration",
          teacherId: acteur.id,
          adminLabel: ADMIN_LABEL,
          teacherLastReadAt: new Date(),
          lastMessageAt: new Date(),
        },
        include: INCLUDE_CONV,
      });
      conv = cree;
    }
    return resumeDepuisBrute(acteur, conv, { maintenant: new Date() });
  }

  if (type === "encadre") {
    const enc = await db.encadrement.findFirst({
      where: {
        teacherId: acteur.id,
        OR: [{ studentId: interlocuteurId }, { id: interlocuteurId }],
      },
      include: { student: { select: { firstName: true, lastName: true, studentNumber: true } } },
    });
    if (!enc) throw new ErreurApi(404, "ENCADREMENT_INTROUVABLE", "Cet encadré n'existe plus.");
    let conv = await db.conversation.findFirst({
      where: { teacherId: acteur.id, encadrementId: enc.id },
      include: INCLUDE_CONV,
    });
    if (!conv) {
      conv = await db.conversation.create({
        data: {
          type: "encadre",
          teacherId: acteur.id,
          studentId: enc.studentId,
          encadrementId: enc.id,
          teacherLastReadAt: new Date(),
          studentLastReadAt: new Date(),
          lastMessageAt: new Date(),
        },
        include: INCLUDE_CONV,
      });
    }
    return resumeDepuisBrute(acteur, conv, { etudiant: enc.student, maintenant: new Date() });
  }

  throw new ErreurApi(422, "VALIDATION", "Le type de conversation est invalide.");
}

export async function listInterlocuteurs(teacherId: string, q?: string | null): Promise<InterlocuteursResponse> {
  const rows = await db.encadrement.findMany({
    where: { teacherId },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, studentNumber: true } },
      conversation: { select: { id: true } },
    },
    orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }, { id: "asc" }],
    take: INTERLOCUTEURS_LISTE_MAX,
  });
  const recherche = q ? normaliser(q) : "";
  const encadres = rows
    .map((r) => ({
      id: r.student.id,
      nom: r.student.lastName,
      prenom: r.student.firstName,
      matricule: r.student.studentNumber,
      initiales: initialesDe(r.student.firstName, r.student.lastName),
      niveau_label: niveauAnneeCourt(r.niveau, r.annee),
      conversation_id: r.conversation?.id ?? null,
    }))
    .filter((e) => !recherche || normaliser(`${e.prenom} ${e.nom} ${e.matricule}`).includes(recherche))
    .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr"));
  return {
    encadres,
    administration: [
      { id: ADMIN_ID, nom: ADMIN_LABEL, initiales: "AD", sous_titre: "Administration" },
    ],
  };
}

export function canauxActeur(acteur: Pick<Acteur, "role" | "id">): string[] {
  return [acteur.role === "enseignant" ? `teacher:${acteur.id}` : `student:${acteur.id}`];
}
