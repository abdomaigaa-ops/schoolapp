/**
 * Messagerie « courrier institutionnel » (modèle Gmail) — service serveur.
 * Fils (Conversation), messages, dossiers (Réception, Suivis, Envoyés,
 * Brouillons, Archives, Corbeille), libellés (Encadrés, Administration),
 * brouillons automatiques et envois programmés.
 */

import { db } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { titreEnseignant } from "@/lib/teacher-title";
import { createTeacherNotification, getTeacherUnreadCount } from "./notifications";
import { publish } from "./events";
import { ErreurApi } from "./http";
import { conversationTimeLabel, formatDateHeureComplete, formatHeureMessage } from "../domain/format";
import {
  initialesDe,
  levelTag,
  type PieceJointeView,
} from "../domain/types";
import {
  MESSAGE_FICHIERS_MAX,
  MESSAGE_PAR_MINUTE,
  MESSAGE_TEXTE_MAX,
} from "../domain/validation";
import { htmlVersTexte, sanitizeHtml, texteVersHtml } from "../domain/sanitize";
import {
  BROUILLON_CORPS_MAX,
  BROUILLON_PURGE_MS,
  BROUILLON_RESTAURATION_MS,
  CORPS_HTML_MAX,
  DESTINATAIRES_MAX,
  DOSSIERS_MAIL,
  LIBELLES_MAIL,
  OBJET_MAX,
  construireCorpsReponse,
  estBrouillonVide,
  estDossierMail,
  estLibelleMail,
  normaliserDossier,
  normaliserFiltre,
  normaliserLibelle,
  normaliserMode,
  objetAffichage,
  prefixerSujet,
  type MailBrouillonsResponse,
  type MailBrouillonView,
  type MailComposeDe,
  type MailComposeView,
  type MailDirectoryItem,
  type MailCorrespondantView,
  type MailCorrespondantsResponse,
  type MailCounters,
  type MailDirectoryResponse,
  type MailDossierId,
  type MailFiltre,
  type MailLibelleId,
  type MailListResponse,
  type MailMessageLigneView,
  type MailMessagesResponse,
  type MailMessageView,
  type MailMode,
  type MailParticipant,
  type MailRowView,
  type MailSelection,
  type MailThreadView,
} from "../domain/mail";
import type { Acteur } from "./actor";
import { getUnreadCounter } from "./messaging-service";

export const ADMIN_ID = "administration:departement";
export const ADMIN_LABEL = "Administration · Département";

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

function normaliser(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function tronquer(v: string, max: number): string {
  const t = v.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function initialesNom(nom: string, role?: string): string {
  if (role === "administration") return "AD";
  const mots = nom
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (mots.length === 0) return "?";
  return `${mots[0].charAt(0)}${mots[1]?.charAt(0) ?? ""}`.toUpperCase();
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

function parseParticipants(raw: string | null | undefined): MailParticipant[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const vus = new Set<string>();
    const res: MailParticipant[] = [];
    for (const x of parsed) {
      if (!x || typeof x !== "object") continue;
      const o = x as Record<string, unknown>;
      const id = typeof o.id === "string" ? o.id : "";
      const nom = typeof o.nom === "string" ? o.nom : "";
      if (!id || !nom) continue;
      if (id === ADMIN_ID) {
        if (vus.has(id)) continue;
        vus.add(id);
        res.push({ id, nom: ADMIN_LABEL, initiales: "AD", role: "administration" });
        continue;
      }
      const role: MailParticipant["role"] =
        o.role === "enseignant" || o.role === "administration" || o.role === "encadre" ? o.role : "encadre";
      const initiales =
        typeof o.initiales === "string" && o.initiales.trim()
          ? o.initiales.trim().slice(0, 3).toUpperCase()
          : initialesNom(nom, role);
      if (vus.has(id)) continue;
      vus.add(id);
      res.push({ id: id.slice(0, 120), nom: nom.slice(0, 160), initiales, role });
    }
    return res;
  } catch {
    return [];
  }
}

/** Participants valides envoyés par le client pour un brouillon (objets ou ids). */
function parseParticipantsBruts(raw: unknown): MailParticipant[] {
  if (!Array.isArray(raw)) return [];
  const vus = new Set<string>();
  const res: MailParticipant[] = [];
  for (const x of raw) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id.trim() : "";
    const nom = typeof o.nom === "string" ? o.nom.trim() : "";
    if (!id || id === "__moi__") continue;
    if (id === ADMIN_ID) {
      if (!vus.has(id)) {
        vus.add(id);
        res.push({ id, nom: ADMIN_LABEL, initiales: "AD", role: "administration" });
      }
      continue;
    }
    if (!nom) continue;
    const role: MailParticipant["role"] =
      o.role === "enseignant" || o.role === "administration" || o.role === "encadre" ? o.role : "encadre";
    const initiales =
      typeof o.initiales === "string" && o.initiales.trim()
        ? o.initiales.trim().slice(0, 3).toUpperCase()
        : initialesNom(nom, role);
    if (vus.has(id)) continue;
    vus.add(id);
    res.push({ id: id.slice(0, 120), nom: nom.slice(0, 160), initiales, role });
  }
  return res.slice(0, DESTINATAIRES_MAX);
}

// ---------------------------------------------------------------------------
// Chargement d'un fil et des identités
// ---------------------------------------------------------------------------

const INCLUDE_FIL = {
  messages: { orderBy: [{ creeLe: "asc" as const }, { id: "asc" as const }] },
  encadrement: { select: { id: true, niveau: true, annee: true } },
};

type ConvChargee = {
  id: string;
  type: string;
  teacherId: string;
  studentId: string | null;
  encadrementId: string | null;
  adminLabel: string | null;
  objet: string;
  teacherFolder: string;
  studentFolder: string;
  teacherStarred: boolean;
  studentStarred: boolean;
  lastMessageAt: Date;
  messages: {
    id: string;
    conversationId: string;
    auteurRole: string;
    auteurId: string | null;
    texte: string;
    objet: string;
    corpsHtml: string | null;
    destinataires: string;
    copie: string;
    copieCachee: string;
    piecesJointes: string;
    statut: string;
    creeLe: Date;
  }[];
  encadrement: { id: string; niveau: string; annee: string } | null;
};

type ContexteIdentites = {
  students: Map<string, { id: string; firstName: string; lastName: string }>;
  teachers: Map<string, { id: string; firstName: string; lastName: string }>;
};

async function chargerIdentites(convs: ConvChargee[]): Promise<ContexteIdentites> {
  const studentIds = [...new Set(convs.map((c) => c.studentId).filter((x): x is string => Boolean(x)))];
  const teacherIds = [...new Set(convs.map((c) => c.teacherId))];
  const [students, teachers] = await Promise.all([
    studentIds.length
      ? db.student.findMany({
          where: { id: { in: studentIds } },
          select: { id: true, firstName: true, lastName: true },
        })
      : Promise.resolve([]),
    teacherIds.length
      ? db.teacher.findMany({
          where: { id: { in: teacherIds } },
          select: { id: true, firstName: true, lastName: true },
        })
      : Promise.resolve([]),
  ]);
  return {
    students: new Map(students.map((s) => [s.id, s])),
    teachers: new Map(teachers.map((t) => [t.id, t])),
  };
}

function participantEnseignant(id: string, ctx: ContexteIdentites): MailParticipant {
  const t = ctx.teachers.get(id);
  return {
    id,
    nom: t ? `${t.firstName} ${t.lastName}` : "Enseignant",
    initiales: t ? initialesDe(t.firstName, t.lastName) : "?",
    role: "enseignant",
  };
}

function participantEtudiant(conv: ConvChargee, id: string | null, ctx: ContexteIdentites): MailParticipant {
  const sid = id ?? conv.studentId ?? "";
  const s = ctx.students.get(sid);
  return {
    id: sid,
    nom: s ? `${s.firstName} ${s.lastName}` : "Encadré",
    initiales: s ? initialesDe(s.firstName, s.lastName) : "?",
    role: "encadre",
  };
}

function participantAdmin(conv: ConvChargee): MailParticipant {
  return { id: ADMIN_ID, nom: conv.adminLabel || ADMIN_LABEL, initiales: "AD", role: "administration" };
}

function correspondantDe(
  conv: ConvChargee,
  ctx: ContexteIdentites,
  acteur?: Pick<Acteur, "role" | "id">,
): MailParticipant {
  if (conv.type === "administration") return participantAdmin(conv);
  // Vu depuis l'étudiant, le correspondant est l'enseignant (et non lui-même).
  if (acteur?.role === "etudiant") return participantEnseignant(conv.teacherId, ctx);
  return participantEtudiant(conv, conv.studentId, ctx);
}

function auteurDe(m: ConvChargee["messages"][number], conv: ConvChargee, ctx: ContexteIdentites): MailParticipant {
  if (m.auteurRole === "enseignant") return participantEnseignant(m.auteurId ?? conv.teacherId, ctx);
  if (m.auteurRole === "administration") return participantAdmin(conv);
  return participantEtudiant(conv, m.auteurId ?? conv.studentId, ctx);
}

function estDeMoi(
  m: ConvChargee["messages"][number],
  conv: ConvChargee,
  acteur: Pick<Acteur, "role" | "id">,
): boolean {
  return acteur.role === "enseignant" ? m.auteurRole === "enseignant" : m.auteurRole === "encadre";
}

/**
 * Non lus d'un fil pour l'acteur : messages reçus (auteur = autre partie)
 * encore au statut « envoye ». Indépendant des horloges.
 */
function compterNonLusFil(
  messages: ConvChargee["messages"],
  acteur: Pick<Acteur, "role" | "id">,
): number {
  if (acteur.role === "enseignant") {
    return messages.filter((m) => m.auteurRole !== "enseignant" && m.statut !== "lu").length;
  }
  return messages.filter((m) => m.auteurRole === "enseignant" && m.statut !== "lu").length;
}

function dossierDe(conv: ConvChargee, acteur: Pick<Acteur, "role" | "id">): string {
  const v = acteur.role === "enseignant" ? conv.teacherFolder : conv.studentFolder;
  return v === "archives" || v === "corbeille" ? v : "reception";
}

function suiviDe(conv: ConvChargee, acteur: Pick<Acteur, "role" | "id">): boolean {
  return acteur.role === "enseignant" ? conv.teacherStarred : conv.studentStarred;
}

function objetFilDe(conv: ConvChargee): string {
  const o = conv.objet?.trim();
  if (o) return o;
  const premier = conv.messages[0];
  if (premier?.objet?.trim()) return premier.objet.trim();
  if (premier?.texte?.trim()) return tronquer(premier.texte, 70);
  return "(Sans objet)";
}

function apercuMessage(m: ConvChargee["messages"][number]): string {
  const html = m.corpsHtml ? htmlVersTexte(m.corpsHtml) : "";
  if (html) return tronquer(html, 180);
  const t = (m.texte ?? "").replace(/\s+/g, " ").trim();
  if (t) return tronquer(t, 180);
  const pieces = parsePieces(m.piecesJointes);
  return pieces.length ? `Pièce jointe : ${pieces.map((p) => p.nom).join(", ")}` : "";
}

function libellesDe(conv: ConvChargee): MailLibelleId[] {
  return [conv.type === "administration" ? "administration" : "encadres"];
}

type FilResume = {
  conv: ConvChargee;
  dernier: ConvChargee["messages"][number] | null;
  nonLus: number;
  recu: boolean;
  envoye: boolean;
  objet: string;
  correspondant: MailParticipant;
  libelles: MailLibelleId[];
  niveau_label: string | null;
};

function resumeFil(conv: ConvChargee, acteur: Pick<Acteur, "role" | "id">, ctx: ContexteIdentites): FilResume {
  const dernier = conv.messages[conv.messages.length - 1] ?? null;
  return {
    conv,
    dernier,
    nonLus: compterNonLusFil(conv.messages, acteur),
    recu: conv.messages.some((m) => !estDeMoi(m, conv, acteur)),
    envoye: conv.messages.some((m) => estDeMoi(m, conv, acteur)),
    objet: objetFilDe(conv),
    correspondant: correspondantDe(conv, ctx, acteur),
    libelles: libellesDe(conv),
    niveau_label: conv.encadrement ? levelTag(conv.encadrement.niveau, conv.encadrement.annee) : null,
  };
}

type SelectionInterne = {
  dossier: MailDossierId | null;
  libelle: MailLibelleId | null;
  filtre: MailFiltre | null;
  q: string;
  encadrement: string | null;
  correspondant: string | null;
};

function normaliserSelection(options: {
  dossier?: string | null;
  libelle?: string | null;
  filtre?: string | null;
  q?: string | null;
  encadrement?: string | null;
  correspondant?: string | null;
}): SelectionInterne {
  const libelle = normaliserLibelle(options.libelle);
  const dossier = libelle ? null : (normaliserDossier(options.dossier) ?? "reception");
  return {
    dossier,
    libelle,
    filtre: normaliserFiltre(options.filtre),
    q: (options.q ?? "").trim().slice(0, 100),
    encadrement: options.encadrement ? options.encadrement.trim().slice(0, 80) : null,
    correspondant: options.correspondant ? options.correspondant.trim().slice(0, 120) : null,
  };
}

/** Un fil correspond-il au dossier / libellé / filtre / recherche demandés ? */
function filCorrespond(res: FilResume, sel: SelectionInterne, acteur: Pick<Acteur, "role" | "id">): boolean {
  const dossierStocke = dossierDe(res.conv, acteur);
  const suivi = suiviDe(res.conv, acteur);

  if (sel.encadrement && res.conv.encadrementId !== sel.encadrement) return false;
  if (sel.correspondant && res.correspondant.id !== sel.correspondant) return false;

  if (acteur.role === "enseignant") {
    if (sel.libelle) {
      if (dossierStocke === "corbeille") return false;
      if (!res.libelles.includes(sel.libelle)) return false;
    } else if (sel.dossier === "corbeille") {
      if (dossierStocke !== "corbeille") return false;
    } else if (sel.dossier === "archives") {
      if (dossierStocke !== "archives") return false;
    } else if (sel.dossier === "suivis") {
      if (dossierStocke === "corbeille" || !suivi) return false;
    } else if (sel.dossier === "envoyes") {
      if (dossierStocke === "corbeille" || !res.envoye) return false;
    } else {
      // réception
      if (dossierStocke !== "reception" || !res.recu) return false;
    }
  } else {
    if (sel.dossier === "corbeille") {
      if (dossierStocke !== "corbeille") return false;
    } else if (sel.dossier === "archives") {
      if (dossierStocke !== "archives") return false;
    } else if (sel.dossier === "suivis") {
      if (dossierStocke === "corbeille" || !suivi) return false;
    } else if (sel.dossier === "envoyes") {
      if (dossierStocke === "corbeille" || !res.envoye) return false;
    } else {
      if (dossierStocke !== "reception") return false;
    }
  }

  if (sel.filtre === "non_lus" && res.nonLus <= 0) return false;

  if (sel.q) {
    const q = normaliser(sel.q);
    const parts = [
      res.objet,
      res.correspondant.nom,
      res.conv.adminLabel ?? "",
      ...res.conv.messages.map((m) => `${m.objet} ${m.texte} ${m.corpsHtml ?? ""}`),
      ...res.conv.messages.flatMap((m) =>
        [...parseParticipants(m.destinataires), ...parseParticipants(m.copie)].map((p) => p.nom),
      ),
    ];
    // Les balises HTML ne doivent pas gêner la recherche : texte brut extrait.
    const hay = normaliser(
      parts
        .map((p) => htmlVersTexte(p))
        .join(" "),
    );
    if (!hay.includes(q)) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Ligne de liste
// ---------------------------------------------------------------------------

function ligneDepuisResume(
  res: FilResume,
  acteur: Pick<Acteur, "role" | "id">,
  ctx: ContexteIdentites,
  maintenant: Date,
): MailRowView {
  const { conv, dernier } = res;
  let expediteur: { nom: string; initiales: string };
  const dernierDeMoi = dernier ? estDeMoi(dernier, conv, acteur) : false;
  if (acteur.role === "enseignant" && dernierDeMoi) {
    const dest = parseParticipants(dernier?.destinataires).filter((p) => p.id !== acteur.id);
    const nom = dest.length ? `À : ${dest.map((p) => p.nom).join(", ")}` : res.correspondant.nom;
    expediteur = { nom, initiales: res.correspondant.initiales };
  } else {
    expediteur = { nom: res.correspondant.nom, initiales: res.correspondant.initiales };
  }
  const iso = (dernier?.creeLe ?? conv.lastMessageAt).toISOString();
  return {
    id: conv.id,
    objet: res.objet,
    expediteur,
    correspondant_id: res.correspondant.id,
    correspondant_nom: res.correspondant.nom,
    correspondant_initiales: res.correspondant.initiales,
    correspondant_type: res.correspondant.role === "administration" ? "administration" : "encadre",
    apercu: dernier ? apercuMessage(dernier) : "",
    date_iso: iso,
    date_label: conversationTimeLabel(iso, maintenant),
    non_lu: res.nonLus > 0,
    non_lus: res.nonLus,
    suivis: suiviDe(conv, acteur),
    piece_jointe: Boolean(dernier && parsePieces(dernier.piecesJointes).length > 0),
    nombre_messages: conv.messages.length,
    niveau_label: res.niveau_label,
    encadrement_id: conv.encadrementId,
    type: conv.type === "administration" ? "administration" : "encadre",
    libelles: res.libelles,
    brouillon: false,
  };
}

// ---------------------------------------------------------------------------
// Brouillons
// ---------------------------------------------------------------------------

async function identiteDe(teacherId: string): Promise<MailComposeDe> {
  const t = await db.teacher.findUnique({
    where: { id: teacherId },
    select: { firstName: true, lastName: true, gradeCode: true, departement: true, faculte: true, etablissement: true },
  });
  if (!t) return { nom: "Enseignant", sous_titre: "Espace enseignant" };
  const titre = titreEnseignant(t.gradeCode);
  const sousTitre = (t.departement || t.faculte || t.etablissement || "Espace enseignant").trim();
  return { nom: `${titre} ${t.firstName} ${t.lastName}`.trim(), sous_titre: sousTitre };
}

function brouillonVersView(
  b: {
    id: string;
    filId: string | null;
    mode: string;
    objet: string;
    destinataires: string;
    copie: string;
    copieCachee: string;
    corpsHtml: string;
    piecesJointes: string;
    updatedAt: Date;
  },
  de: MailComposeDe,
): MailComposeView {
  return {
    id: b.id,
    fil_id: b.filId,
    mode: normaliserMode(b.mode),
    de,
    a: parseParticipants(b.destinataires),
    cc: parseParticipants(b.copie),
    cci: parseParticipants(b.copieCachee),
    objet: b.objet,
    corps_html: b.corpsHtml,
    pieces_jointes: parsePieces(b.piecesJointes),
    enregistre_le: b.updatedAt.toISOString(),
  };
}

/** Purge définitive des brouillons supprimés depuis plus de 24 h. */
export async function purgerBrouillonsSupprimes(maintenant = new Date()): Promise<number> {
  const seuil = new Date(maintenant.getTime() - BROUILLON_PURGE_MS);
  const res = await db.brouillonMessage.deleteMany({ where: { supprimeLe: { lt: seuil } } });
  return res.count;
}

function brouillonVersLigne(
  b: {
    id: string;
    objet: string;
    destinataires: string;
    copie: string;
    copieCachee: string;
    corpsHtml: string;
    piecesJointes: string;
    updatedAt: Date;
  },
  maintenant: Date,
): MailBrouillonView {
  const a = parseParticipants(b.destinataires);
  const cc = parseParticipants(b.copie);
  const cci = parseParticipants(b.copieCachee);
  const destinataires = [...a, ...cc, ...cci];
  const pieces = parsePieces(b.piecesJointes);
  const objet = (b.objet ?? "").trim();
  const texte = htmlVersTexte(b.corpsHtml ?? "");
  const iso = b.updatedAt.toISOString();
  return {
    id: b.id,
    objet,
    objet_vide: objet.length === 0,
    destinataires: destinataires.map((p) => ({ id: p.id, nom: p.nom, initiales: p.initiales })),
    apercu: tronquer(texte || pieces.map((p) => p.nom).join(", "), 180),
    corps_vide: texte.length === 0,
    date_iso: iso,
    date_label: conversationTimeLabel(iso, maintenant),
    piece_jointe: pieces.length > 0,
    vide: estBrouillonVide({
      a,
      cc,
      cci,
      objet,
      corps_html: b.corpsHtml,
      pieces_jointes: pieces,
    }),
  };
}

/** Liste des brouillons actifs (hors suppression logique) et compteurs. */
export async function listerBrouillons(teacherId: string): Promise<MailBrouillonsResponse> {
  const maintenant = new Date();
  await purgerBrouillonsSupprimes(maintenant);
  const brouillons = await db.brouillonMessage.findMany({
    where: { teacherId, supprimeLe: null },
    orderBy: { updatedAt: "desc" },
  });
  const donnees = brouillons.map((b) => brouillonVersLigne(b, maintenant));
  const vides = donnees.filter((b) => b.vide).length;
  return { donnees, compteurs: { total: donnees.length, vides } };
}

export async function chargerBrouillon(teacherId: string, id: string): Promise<MailComposeView | null> {
  await purgerBrouillonsSupprimes();
  const b = await db.brouillonMessage.findUnique({ where: { id } });
  if (!b) return null;
  if (b.teacherId !== teacherId) return null;
  if (b.supprimeLe) return null;
  return brouillonVersView(b, await identiteDe(teacherId));
}

export async function enregistrerBrouillon(
  teacherId: string,
  id: string,
  raw: Record<string, unknown>,
): Promise<MailComposeView> {
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(id)) {
    throw new ErreurApi(422, "VALIDATION", "Identifiant de brouillon invalide.");
  }
  await purgerBrouillonsSupprimes();
  const existant = await db.brouillonMessage.findUnique({ where: { id } });
  if (existant && existant.teacherId !== teacherId) {
    throw new ErreurApi(404, "BROUILLON_INTROUVABLE", "Ce brouillon n'existe plus.");
  }
  if (existant?.supprimeLe) {
    throw new ErreurApi(404, "BROUILLON_INTROUVABLE", "Ce brouillon n'existe plus.");
  }
  const objet = (typeof raw.objet === "string" ? raw.objet : "").replace(/\s+/g, " ").trim().slice(0, OBJET_MAX);
  const corpsBrut = typeof raw.corps_html === "string" ? raw.corps_html : "";
  const corpsHtml = sanitizeHtml(corpsBrut).slice(0, BROUILLON_CORPS_MAX);
  const a = parseParticipantsBruts(raw.a);
  const cc = parseParticipantsBruts(raw.cc);
  const cci = parseParticipantsBruts(raw.cci);
  const piecesIds = Array.isArray(raw.pieces_jointes)
    ? [...new Set(raw.pieces_jointes.filter((x): x is string => typeof x === "string" && x.trim().length > 0))]
    : [];
  let piecesJointes = "[]";
  if (piecesIds.length > 0) {
    const fiches = await db.fichierMessage.findMany({ where: { id: { in: piecesIds.slice(0, MESSAGE_FICHIERS_MAX) } } });
    const map = new Map(fiches.map((f) => [f.id, f]));
    const pieces: PieceJointeView[] = piecesIds
      .map((pid) => map.get(pid))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .map((f) => ({ id: f.id, nom: f.nom, type: f.type, taille: f.taille, version: f.version }));
    piecesJointes = JSON.stringify(pieces);
  }
  if (
    estBrouillonVide({
      a,
      cc,
      cci,
      objet,
      corps_html: corpsHtml,
      pieces_jointes: piecesJointes,
    })
  ) {
    throw new ErreurApi(422, "BROUILLON_VIDE", "Un brouillon vide n'est pas enregistré.");
  }
  const filId = typeof raw.fil_id === "string" && raw.fil_id.trim() ? raw.fil_id.trim().slice(0, 80) : null;
  const mode = normaliserMode(raw.mode);
  const data = {
    teacherId,
    filId,
    mode,
    objet,
    destinataires: JSON.stringify(a),
    copie: JSON.stringify(cc),
    copieCachee: JSON.stringify(cci),
    corpsHtml,
    piecesJointes,
  };
  const enregistre = existant
    ? await db.brouillonMessage.update({ where: { id }, data })
    : await db.brouillonMessage.create({ data: { id, ...data } });
  await publierCompteurs(teacherId);
  return brouillonVersView(enregistre, await identiteDe(teacherId));
}

/** Suppression logique d'un brouillon, idempotente. */
export async function supprimerBrouillon(teacherId: string, id: string): Promise<{ id: string }> {
  const maintenant = new Date();
  await purgerBrouillonsSupprimes(maintenant);
  const b = await db.brouillonMessage.findUnique({ where: { id } });
  if (!b) return { id };
  if (b.teacherId !== teacherId) {
    throw new ErreurApi(404, "BROUILLON_INTROUVABLE", "Ce brouillon n'existe plus.");
  }
  if (!b.supprimeLe) {
    await db.brouillonMessage.update({ where: { id }, data: { supprimeLe: maintenant } });
    await publierCompteurs(teacherId);
  }
  return { id };
}

/** Annule une suppression logique dans les 10 secondes qui suivent. */
export async function restaurerBrouillon(teacherId: string, id: string): Promise<void> {
  const maintenant = new Date();
  await purgerBrouillonsSupprimes(maintenant);
  const b = await db.brouillonMessage.findUnique({ where: { id } });
  if (!b || b.teacherId !== teacherId) {
    throw new ErreurApi(404, "BROUILLON_INTROUVABLE", "Ce brouillon n'existe plus.");
  }
  if (!b.supprimeLe) return;
  if (maintenant.getTime() - b.supprimeLe.getTime() > BROUILLON_RESTAURATION_MS) {
    throw new ErreurApi(410, "DELAI_EXPIRE", "Le délai d'annulation est expiré.");
  }
  await db.brouillonMessage.update({ where: { id }, data: { supprimeLe: null } });
  await publierCompteurs(teacherId);
}

/** Suppression logique groupée : brouillons vides ou identifiants fournis. */
export async function supprimerBrouillons(
  teacherId: string,
  raw: Record<string, unknown>,
): Promise<{ supprimes: number }> {
  const maintenant = new Date();
  await purgerBrouillonsSupprimes(maintenant);
  let cibles: string[] = [];
  if (raw.vides === true) {
    const brouillons = await db.brouillonMessage.findMany({
      where: { teacherId, supprimeLe: null },
    });
    cibles = brouillons
      .filter((b) =>
        estBrouillonVide({
          destinataires: b.destinataires,
          copie: b.copie,
          copieCachee: b.copieCachee,
          objet: b.objet,
          corps_html: b.corpsHtml,
          pieces_jointes: b.piecesJointes,
        }),
      )
      .map((b) => b.id);
  } else if (Array.isArray(raw.ids)) {
    cibles = [
      ...new Set(
        raw.ids
          .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
          .map((x) => x.trim()),
      ),
    ].slice(0, 500);
  } else {
    throw new ErreurApi(422, "VALIDATION", "Indiquez les brouillons à supprimer.");
  }
  if (cibles.length === 0) return { supprimes: 0 };
  const res = await db.brouillonMessage.updateMany({
    where: { teacherId, id: { in: cibles }, supprimeLe: null },
    data: { supprimeLe: maintenant },
  });
  if (res.count > 0) await publierCompteurs(teacherId);
  return { supprimes: res.count };
}

async function lignesBrouillons(
  teacherId: string,
  sel: SelectionInterne,
  acteur: Pick<Acteur, "role" | "id">,
  ctx: ContexteIdentites,
  maintenant: Date,
  brouillons: {
    id: string;
    filId: string | null;
    mode: string;
    objet: string;
    destinataires: string;
    copie: string;
    copieCachee: string;
    corpsHtml: string;
    piecesJointes: string;
    updatedAt: Date;
  }[],
): Promise<MailRowView[]> {
  const q = sel.q ? normaliser(sel.q) : "";
  const res: MailRowView[] = [];
  for (const b of brouillons) {
    const a = parseParticipants(b.destinataires);
    const cc = parseParticipants(b.copie);
    const cci = parseParticipants(b.copieCachee);
    const destinataires = [...a, ...cc, ...cci];
    const adminSeul = destinataires.some((p) => p.role === "administration") && !destinataires.some((p) => p.role === "encadre");
    const libelles: MailLibelleId[] = [adminSeul ? "administration" : "encadres"];
    if (sel.libelle && !libelles.includes(sel.libelle)) continue;
    const objet = objetAffichage(b.objet);
    const apercu = tronquer(htmlVersTexte(b.corpsHtml) || parsePieces(b.piecesJointes).map((p) => p.nom).join(", "), 180);
    if (q && !normaliser(`${objet} ${apercu} ${destinataires.map((p) => p.nom).join(" ")}`).includes(q)) continue;
    const iso = b.updatedAt.toISOString();
    const premier = destinataires[0];
    const nomAffiche = destinataires.length
      ? `À : ${destinataires.map((p) => p.nom).join(", ")}`
      : "À : (Sans destinataire)";
    res.push({
      id: b.id,
      objet,
      expediteur: {
        nom: nomAffiche,
        initiales: premier?.initiales ?? "BR",
      },
      correspondant_id: premier?.id ?? "brouillon",
      correspondant_nom: destinataires.length ? destinataires.map((p) => p.nom).join(", ") : "(Sans destinataire)",
      correspondant_initiales: premier?.initiales ?? "BR",
      correspondant_type: adminSeul ? "administration" : "encadre",
      apercu: apercu || "Brouillon vide",
      date_iso: iso,
      date_label: conversationTimeLabel(iso, maintenant),
      non_lu: false,
      non_lus: 0,
      suivis: false,
      piece_jointe: parsePieces(b.piecesJointes).length > 0,
      nombre_messages: 1,
      niveau_label: null,
      encadrement_id: null,
      type: adminSeul ? "administration" : "encadre",
      libelles,
      brouillon: true,
    });
  }
  void teacherId;
  void acteur;
  void ctx;
  return res;
}

// ---------------------------------------------------------------------------
// Envois programmés : libération des envois arrivés à échéance
// ---------------------------------------------------------------------------

export async function traiterEnvoisProgrammes(teacherId: string): Promise<void> {
  const dus = await db.envoiProgramme.findMany({
    where: { teacherId, statut: "programme", envoyerLe: { lte: new Date() } },
    orderBy: { envoyerLe: "asc" },
    take: 20,
  });
  if (dus.length === 0) return;
  const teacher = await db.teacher.findUnique({ where: { id: teacherId }, select: { id: true, firstName: true, lastName: true } });
  if (!teacher) return;
  for (const e of dus) {
    try {
      const acteur: Acteur = { role: "enseignant", id: teacher.id, prenom: teacher.firstName, nom: teacher.lastName };
      const raw: Record<string, unknown> = {
        objet: e.objet,
        corps_html: e.corpsHtml,
        a: parseParticipants(e.destinataires),
        cc: parseParticipants(e.copie),
        cci: parseParticipants(e.copieCachee),
        pieces_jointes: parsePieces(e.piecesJointes).map((p) => p.id),
      };
      if (e.mode === "nouveau") {
        await envoyerNouveau(acteur, raw, `programme:${e.id}`, true);
      } else {
        if (!e.filId) throw new ErreurApi(422, "VALIDATION", "Fil manquant.");
        await repondreFil(acteur, e.filId, { ...raw, mode: e.mode }, `programme:${e.id}`, true);
      }
      await db.envoiProgramme.update({ where: { id: e.id }, data: { statut: "envoye" } });
    } catch (error) {
      console.error("[messagerie] envoi programmé non délivré", e.id, error);
      await db.envoiProgramme.update({ where: { id: e.id }, data: { statut: "annule" } });
    }
  }
}

// ---------------------------------------------------------------------------
// Validation de contenu et destinataires
// ---------------------------------------------------------------------------

type ContenuValide = {
  objet: string;
  corpsHtml: string;
  texte: string;
  apercu: string;
  pieces: PieceJointeView[];
};

async function validerContenu(raw: Record<string, unknown>, forcerObjetVide = false): Promise<ContenuValide> {
  const champs: Record<string, string> = {};
  const objetBrut = typeof raw.objet === "string" ? raw.objet : "";
  const objet = objetBrut.replace(/\s+/g, " ").trim();
  if (objet.length > OBJET_MAX) {
    champs.objet = `L'objet ne doit pas dépasser ${OBJET_MAX} caractères.`;
  }
  const corpsBrut = typeof raw.corps_html === "string" ? raw.corps_html : typeof raw.corps === "string" ? raw.corps : "";
  const corpsHtml = sanitizeHtml(corpsBrut);
  const texte = htmlVersTexte(corpsHtml);
  if (corpsBrut.length > CORPS_HTML_MAX || corpsHtml.length > CORPS_HTML_MAX) {
    champs.corps = "Le message est trop long.";
  } else if (texte.length > MESSAGE_TEXTE_MAX) {
    champs.corps = `Le message ne doit pas dépasser ${MESSAGE_TEXTE_MAX} caractères.`;
  }
  const idsBruts = Array.isArray(raw.pieces_jointes)
    ? raw.pieces_jointes.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    : [];
  const ids = [...new Set(idsBruts)].slice(0, MESSAGE_FICHIERS_MAX);
  if (idsBruts.length > MESSAGE_FICHIERS_MAX) {
    champs.pieces_jointes = `Vous pouvez joindre au maximum ${MESSAGE_FICHIERS_MAX} fichiers.`;
  }
  let pieces: PieceJointeView[] = [];
  if (ids.length > 0) {
    const fiches = await db.fichierMessage.findMany({ where: { id: { in: ids } } });
    const parId = new Map(fiches.map((f) => [f.id, f]));
    pieces = ids
      .map((id) => parId.get(id))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .map((f) => ({ id: f.id, nom: f.nom, type: f.type, taille: f.taille, version: f.version }));
    if (pieces.length !== ids.length) {
      champs.pieces_jointes = "Une pièce jointe est introuvable. Retirez-la et réessayez.";
    }
  }
  if (!texte && pieces.length === 0) {
    champs.corps = "Écrivez un message ou joignez un fichier.";
  }
  const cles = Object.keys(champs);
  if (cles.length > 0) {
    throw new ErreurApi(422, "VALIDATION", champs[cles[0]], { champs });
  }
  const apercu = tronquer(texte || `Pièce jointe : ${pieces.map((p) => p.nom).join(", ")}`, 180);
  return { objet: forcerObjetVide ? "" : objet, corpsHtml, texte, apercu, pieces };
}

type DestinatairesValides = {
  a: MailParticipant[];
  cc: MailParticipant[];
  cci: MailParticipant[];
  etudiant: { id: string; nom: string; encadrementId: string } | null;
  admin: boolean;
};

function idsDe(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const vus = new Set<string>();
  const res: string[] = [];
  for (const x of raw) {
    let id = "";
    if (typeof x === "string") id = x.trim();
    else if (x && typeof x === "object" && typeof (x as Record<string, unknown>).id === "string") {
      id = String((x as Record<string, unknown>).id).trim();
    }
    if (!id || id === "__moi__" || vus.has(id)) continue;
    vus.add(id);
    res.push(id.slice(0, 120));
  }
  return res;
}

async function resoudreDestinataires(
  teacherId: string,
  raw: Record<string, unknown>,
  exigerA: boolean,
): Promise<DestinatairesValides> {
  const idsA = idsDe(raw.a);
  const idsCc = idsDe(raw.cc);
  const idsCci = idsDe(raw.cci);
  if (exigerA && idsA.length === 0) {
    throw new ErreurApi(422, "VALIDATION", "Ajoutez au moins un destinataire.", {
      champs: { a: "Ajoutez au moins un destinataire." },
    });
  }
  const tous = [...new Set([...idsA, ...idsCc, ...idsCci])];
  if (tous.length > DESTINATAIRES_MAX) {
    throw new ErreurApi(422, "VALIDATION", `Vous pouvez désigner au maximum ${DESTINATAIRES_MAX} destinataires.`);
  }
  const etuIds = tous.filter((id) => id !== ADMIN_ID);
  const encadrements = etuIds.length
    ? await db.encadrement.findMany({
        where: { teacherId, studentId: { in: etuIds } },
        include: { student: { select: { id: true, firstName: true, lastName: true } } },
      })
    : [];
  const parEtu = new Map(encadrements.map((e) => [e.studentId, e]));
  if (etuIds.some((id) => !parEtu.has(id))) {
    throw new ErreurApi(422, "VALIDATION", "Un destinataire n'est pas un de vos encadrés.", {
      champs: { a: "Un destinataire n'est pas un de vos encadrés." },
    });
  }
  if (parEtu.size > 1) {
    throw new ErreurApi(
      422,
      "VALIDATION",
      "Un message ne peut concerner qu'un seul encadré (les échanges restent confidentiels).",
      { champs: { a: "Un message ne peut concerner qu'un seul encadré." } },
    );
  }
  const versParticipant = (id: string): MailParticipant => {
    if (id === ADMIN_ID) return { id: ADMIN_ID, nom: ADMIN_LABEL, initiales: "AD", role: "administration" };
    const e = parEtu.get(id);
    const s = e?.student;
    return {
      id,
      nom: s ? `${s.firstName} ${s.lastName}` : "Encadré",
      initiales: s ? initialesDe(s.firstName, s.lastName) : "?",
      role: "encadre",
    };
  };
  const enc = etuIds.length > 0 ? parEtu.get(etuIds[0]) ?? null : null;
  return {
    a: idsA.map(versParticipant),
    cc: idsCc.map(versParticipant),
    cci: idsCci.map(versParticipant),
    etudiant: enc
      ? {
          id: enc.studentId,
          nom: `${enc.student.firstName} ${enc.student.lastName}`,
          encadrementId: enc.id,
        }
      : null,
    admin: tous.includes(ADMIN_ID),
  };
}

async function chargerEncadrementEtudiant(studentId: string) {
  return db.encadrement.findFirst({
    where: { studentId },
    include: {
      teacher: { select: { id: true, firstName: true, lastName: true } },
      membres: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } },
    },
  });
}

/** Destinataires autorisés pour un doctorant : directeur, co-encadrants, administration. */
async function resoudreDestinatairesEtudiant(
  studentId: string,
  raw: Record<string, unknown>,
  exigerA: boolean,
): Promise<DestinatairesValides> {
  const idsA = idsDe(raw.a);
  const idsCc = idsDe(raw.cc);
  const idsCci = idsDe(raw.cci);
  if (exigerA && idsA.length === 0) {
    throw new ErreurApi(422, "VALIDATION", "Ajoutez au moins un destinataire.", {
      champs: { a: "Ajoutez au moins un destinataire." },
    });
  }
  const tous = [...new Set([...idsA, ...idsCc, ...idsCci])];
  if (tous.length > DESTINATAIRES_MAX) {
    throw new ErreurApi(422, "VALIDATION", `Vous pouvez désigner au maximum ${DESTINATAIRES_MAX} destinataires.`);
  }
  const enc = await chargerEncadrementEtudiant(studentId);
  const autorises = new Map<string, MailParticipant>();
  if (enc) {
    const idEnseignant = (t: { id: string; firstName: string; lastName: string }): MailParticipant => ({
      id: t.id,
      nom: `${t.firstName} ${t.lastName}`,
      initiales: initialesDe(t.firstName, t.lastName),
      role: "enseignant",
    });
    autorises.set(enc.teacher.id, idEnseignant(enc.teacher));
    for (const m of enc.membres) autorises.set(m.teacher.id, idEnseignant(m.teacher));
  }
  const vers = (id: string): MailParticipant | null => {
    if (id === ADMIN_ID) return { id: ADMIN_ID, nom: ADMIN_LABEL, initiales: "AD", role: "administration" };
    return autorises.get(id) ?? null;
  };
  if (tous.some((id) => !vers(id))) {
    throw new ErreurApi(422, "VALIDATION", "Ce destinataire n'est pas autorisé (directeur, co-encadrants ou administration).", {
      champs: { a: "Ce destinataire n'est pas autorisé (directeur, co-encadrants ou administration)." },
    });
  }
  return {
    a: idsA.map((id) => vers(id)!),
    cc: idsCc.map((id) => vers(id)!),
    cci: idsCci.map((id) => vers(id)!),
    etudiant: null,
    admin: tous.includes(ADMIN_ID),
  };
}

/** Portée de stockage des brouillons : l'enseignant garde son id, l'étudiant est préfixé. */
export function scopeBrouillon(acteur: Pick<Acteur, "role" | "id">): string {
  return acteur.role === "enseignant" ? acteur.id : `etudiant:${acteur.id}`;
}

// ---------------------------------------------------------------------------
// Débit (409/429) et diffusion
// ---------------------------------------------------------------------------

const globalForRate = globalThis as unknown as { __uconnectMailRate?: Map<string, number[]> };

function verifierDebit(acteur: Pick<Acteur, "role" | "id">): void {
  if (!globalForRate.__uconnectMailRate) globalForRate.__uconnectMailRate = new Map();
  const map = globalForRate.__uconnectMailRate;
  const key = `${acteur.role}:${acteur.id}`;
  const maintenant = Date.now();
  const recents = (map.get(key) ?? []).filter((t) => maintenant - t < 60_000);
  if (recents.length >= MESSAGE_PAR_MINUTE) {
    throw new ErreurApi(429, "TROP_DE_MESSAGES", "Vous envoyez trop de messages. Réessayez dans un instant.");
  }
  recents.push(maintenant);
  map.set(key, recents);
}

async function publierCompteurs(teacherId: string): Promise<void> {
  if (teacherId.startsWith("etudiant:")) {
    const id = teacherId.slice("etudiant:".length);
    const total = await getUnreadCounter({ role: "etudiant", id });
    publish([`student:${id}`], "compteur.non_lus", { role: "etudiant", count: total });
    return;
  }
  const total = await getUnreadCounter({ role: "enseignant", id: teacherId });
  const notifications = await getTeacherUnreadCount(teacherId);
  publish([`teacher:${teacherId}`], "compteur.non_lus", { role: "enseignant", count: total, notifications });
}

function canauxDe(conv: { id: string; teacherId: string; studentId: string | null }): string[] {
  const c = [`conv:${conv.id}`, `teacher:${conv.teacherId}`];
  if (conv.studentId) c.push(`student:${conv.studentId}`);
  return c;
}

async function diffuser(conv: { id: string; teacherId: string; studentId: string | null }, messageId: string): Promise<void> {
  const canaux = canauxDe(conv);
  publish(canaux, "fil.mis_a_jour", { fil_id: conv.id, message_id: messageId });
  publish(canaux, "message.recu", { fil_id: conv.id, message_id: messageId });
  await publierCompteurs(conv.teacherId);
  if (conv.studentId) {
    const total = await getUnreadCounter({ role: "etudiant", id: conv.studentId });
    publish([`student:${conv.studentId}`], "compteur.non_lus", { role: "etudiant", count: total });
  }
}

// ---------------------------------------------------------------------------
// Listes et fils
// ---------------------------------------------------------------------------

export type ListMailOptions = {
  dossier?: string | null;
  libelle?: string | null;
  filtre?: string | null;
  q?: string | null;
  encadrement?: string | null;
  correspondant?: string | null;
  curseur?: string | null;
  limite?: number;
};

/** Restreint la requête au correspondant demandé (enseignant, encadré ou administration). */
function whereFilsActeur(acteur: Pick<Acteur, "role" | "id">, sel: SelectionInterne) {
  const base: { teacherId?: string; studentId?: string; type?: string } =
    acteur.role === "enseignant" ? { teacherId: acteur.id } : { studentId: acteur.id };
  if (!sel.correspondant) return base;
  if (sel.correspondant === ADMIN_ID) return { ...base, type: "administration" };
  return acteur.role === "enseignant"
    ? { ...base, type: "encadre", studentId: sel.correspondant }
    : { ...base, type: "encadre", teacherId: sel.correspondant };
}

// Contexte vide : les compteurs n'affichent aucun nom d'identité.
const CTX_SANS_IDENTITES: ContexteIdentites = { students: new Map(), teachers: new Map() };

async function chargerFilsActeur(
  acteur: Pick<Acteur, "role" | "id">,
  sel: SelectionInterne,
): Promise<{ tous: FilResume[]; ctx: ContexteIdentites; maintenant: Date }> {
  const convs = (await db.conversation.findMany({
    where: whereFilsActeur(acteur, sel),
    include: INCLUDE_FIL,
    orderBy: [{ lastMessageAt: "desc" }],
  })) as unknown as ConvChargee[];
  const ctx = await chargerIdentites(convs);
  const maintenant = new Date();
  const resumes = convs
    .map((c) => resumeFil(c, acteur, ctx))
    .filter((r) => r.dernier !== null)
    .filter((r) => filCorrespond(r, sel, acteur));
  resumes.sort((a, b) => {
    const ta = (a.dernier?.creeLe ?? a.conv.lastMessageAt).getTime();
    const tb = (b.dernier?.creeLe ?? b.conv.lastMessageAt).getTime();
    return tb - ta;
  });
  return { tous: resumes, ctx, maintenant };
}

// Compteurs de dossiers : seules les colonnes utiles au décompte sont lues.
const SELECT_CONV_COMPTEURS = {
  type: true,
  teacherId: true,
  studentId: true,
  teacherFolder: true,
  studentFolder: true,
  teacherStarred: true,
  studentStarred: true,
  lastMessageAt: true,
  messages: {
    orderBy: [{ creeLe: "asc" as const }, { id: "asc" as const }],
    select: { auteurRole: true, statut: true, creeLe: true },
  },
  encadrement: { select: { id: true, niveau: true, annee: true } },
};

async function chargerConvsCompteurs(acteur: Pick<Acteur, "role" | "id">): Promise<ConvChargee[]> {
  const where = acteur.role === "enseignant" ? { teacherId: acteur.id } : { studentId: acteur.id };
  return (await db.conversation.findMany({
    where,
    select: SELECT_CONV_COMPTEURS,
    orderBy: [{ lastMessageAt: "desc" }],
  })) as unknown as ConvChargee[];
}

// Position d'un fil : sans pièces jointes ni colonnes de copie.
const SELECT_CONV_POSITION = {
  id: true,
  type: true,
  teacherId: true,
  studentId: true,
  encadrementId: true,
  adminLabel: true,
  objet: true,
  teacherFolder: true,
  studentFolder: true,
  teacherStarred: true,
  studentStarred: true,
  lastMessageAt: true,
  messages: {
    orderBy: [{ creeLe: "asc" as const }, { id: "asc" as const }],
    select: {
      id: true,
      auteurRole: true,
      auteurId: true,
      texte: true,
      objet: true,
      corpsHtml: true,
      destinataires: true,
      copie: true,
      statut: true,
      creeLe: true,
    },
  },
  encadrement: { select: { id: true, niveau: true, annee: true } },
};

async function chargerPositionActeur(
  acteur: Pick<Acteur, "role" | "id">,
  sel: SelectionInterne,
): Promise<FilResume[]> {
  const convs = (await db.conversation.findMany({
    where: whereFilsActeur(acteur, sel),
    select: SELECT_CONV_POSITION,
    orderBy: [{ lastMessageAt: "desc" }],
  })) as unknown as ConvChargee[];
  const ctx = await chargerIdentites(convs);
  const resumes = convs
    .map((c) => resumeFil(c, acteur, ctx))
    .filter((r) => r.dernier !== null)
    .filter((r) => filCorrespond(r, sel, acteur));
  resumes.sort((a, b) => {
    const ta = (a.dernier?.creeLe ?? a.conv.lastMessageAt).getTime();
    const tb = (b.dernier?.creeLe ?? b.conv.lastMessageAt).getTime();
    return tb - ta;
  });
  return resumes;
}

export async function listThreads(
  acteur: Pick<Acteur, "role" | "id">,
  options: ListMailOptions = {},
): Promise<MailListResponse> {
  if (acteur.role === "enseignant") await traiterEnvoisProgrammes(acteur.id);
  const sel = normaliserSelection(options);
  const maintenant = new Date();
  const limite = Math.min(Math.max(options.limite ?? 30, 1), 100);
  const { tous, ctx } = await chargerFilsActeur(acteur, sel);

  let lignes: MailRowView[];
  if (sel.dossier === "brouillons" && !sel.libelle) {
    const scope = scopeBrouillon(acteur);
    await purgerBrouillonsSupprimes(maintenant);
    const brouillons = await db.brouillonMessage.findMany({
      where: { teacherId: scope, supprimeLe: null },
      orderBy: { updatedAt: "desc" },
    });
    lignes = await lignesBrouillons(scope, sel, acteur, ctx, maintenant, brouillons);
  } else {
    lignes = tous.map((r) => ligneDepuisResume(r, acteur, ctx, maintenant));
  }

  const total = lignes.length;
  let debut = 0;
  if (options.curseur) {
    const idx = lignes.findIndex((l) => l.id === options.curseur);
    if (idx >= 0) debut = idx + 1;
  }
  const page = lignes.slice(debut, debut + limite);
  const suivant = debut + limite < total ? page[page.length - 1]?.id ?? null : null;

  let totalNonLus = 0;
  if (acteur.role === "enseignant") {
    totalNonLus = await getUnreadCounter({ role: "enseignant", id: acteur.id });
  } else {
    totalNonLus = await getUnreadCounter({ role: "etudiant", id: acteur.id });
  }

  return {
    donnees: page,
    pagination: { total, suivant },
    dossier: sel.libelle ? null : sel.dossier,
    libelle: sel.libelle,
    filtre: sel.filtre,
    q: sel.q,
    total_non_lus: totalNonLus,
  };
}

/**
 * Liste tous les messages échangés avec un correspondant dans le dossier
 * courant (reçus et envoyés), du plus récent au plus ancien. Chaque ligne
 * pointe vers le message précis à ouvrir.
 */
export async function listMessagesCorrespondant(
  acteur: Pick<Acteur, "role" | "id">,
  options: ListMailOptions = {},
): Promise<MailMessagesResponse> {
  if (acteur.role === "enseignant") await traiterEnvoisProgrammes(acteur.id);
  const sel = normaliserSelection(options);
  const { tous, ctx } = await chargerFilsActeur(acteur, sel);
  const maintenant = new Date();
  const lignes: MailMessageLigneView[] = [];
  for (const res of tous) {
    for (const m of res.conv.messages) {
      const deMoi = estDeMoi(m, res.conv, acteur);
      const auteur = auteurDe(m, res.conv, ctx);
      const iso = m.creeLe.toISOString();
      lignes.push({
        id: m.id,
        fil_id: res.conv.id,
        objet: objetAffichage(m.objet || res.conv.objet || objetFilDe(res.conv)),
        expediteur: { nom: deMoi ? "Moi" : auteur.nom, initiales: auteur.initiales },
        de_moi: deMoi,
        apercu: apercuMessage(m),
        date_iso: iso,
        date_label: conversationTimeLabel(iso, maintenant),
        non_lu: !deMoi && m.statut !== "lu",
        suivis: suiviDe(res.conv, acteur),
        piece_jointe: parsePieces(m.piecesJointes).length > 0,
        niveau_label: res.niveau_label,
        encadrement_id: res.conv.encadrementId,
        correspondant_id: res.correspondant.id,
        correspondant_nom: res.correspondant.nom,
        correspondant_initiales: res.correspondant.initiales,
        correspondant_type: res.correspondant.role === "administration" ? "administration" : "encadre",
        type: res.conv.type === "administration" ? "administration" : "encadre",
        libelles: res.libelles,
      });
    }
  }
  lignes.sort((a, b) => new Date(b.date_iso).getTime() - new Date(a.date_iso).getTime());
  const total = lignes.length;
  let debut = 0;
  if (options.curseur) {
    const idx = lignes.findIndex((l) => l.id === options.curseur);
    if (idx >= 0) debut = idx + 1;
  }
  const limite = Math.min(Math.max(options.limite ?? 200, 1), 500);
  const page = lignes.slice(debut, debut + limite);
  const suivant = debut + limite < total ? page[page.length - 1]?.id ?? null : null;
  const totalNonLus = await getUnreadCounter(
    acteur.role === "enseignant" ? { role: "enseignant", id: acteur.id } : { role: "etudiant", id: acteur.id },
  );
  return {
    donnees: page,
    pagination: { total, suivant },
    dossier: sel.libelle ? null : sel.dossier,
    libelle: sel.libelle,
    filtre: sel.filtre,
    q: sel.q,
    total_non_lus: totalNonLus,
  };
}

/** Regroupe les fils d'un dossier par correspondant (écran S6). */
export async function listCorrespondants(
  acteur: Pick<Acteur, "role" | "id">,
  options: ListMailOptions = {},
): Promise<MailCorrespondantsResponse> {
  if (acteur.role === "enseignant") await traiterEnvoisProgrammes(acteur.id);
  const sel = normaliserSelection(options);
  const selSansCorrespondant: SelectionInterne = { ...sel, correspondant: null };
  const { tous, ctx } = await chargerFilsActeur(acteur, selSansCorrespondant);
  const maintenant = new Date();
  const groupes = new Map<string, FilResume[]>();
  for (const res of tous) {
    const key = res.correspondant.id;
    const list = groupes.get(key);
    if (list) list.push(res);
    else groupes.set(key, [res]);
  }
  const all: MailCorrespondantView[] = [];
  for (const [id, list] of groupes.entries()) {
    const firstRow = ligneDepuisResume(list[0], acteur, ctx, maintenant);
    const nonLus = list.reduce((acc, r) => acc + r.nonLus, 0);
    const niveau = list.find((r) => r.niveau_label)?.niveau_label ?? null;
    all.push({
      id,
      nom: firstRow.correspondant_nom,
      initiales: firstRow.correspondant_initiales,
      type: firstRow.correspondant_type,
      niveau_label: niveau,
      dernier_objet: firstRow.objet,
      apercu: firstRow.apercu,
      date_iso: firstRow.date_iso,
      date_label: firstRow.date_label,
      nombre_conversations: list.length,
      non_lus: nonLus,
    });
  }
  all.sort((a, b) => new Date(b.date_iso).getTime() - new Date(a.date_iso).getTime());
  const total = all.length;
  let debut = 0;
  if (options.curseur) {
    const idx = all.findIndex((c) => c.id === options.curseur);
    if (idx >= 0) debut = idx + 1;
  }
  const limite = Math.min(Math.max(options.limite ?? 100, 1), 200);
  const page = all.slice(debut, debut + limite);
  const suivant = debut + limite < total ? page[page.length - 1]?.id ?? null : null;
  const totalNonLus = await getUnreadCounter(
    acteur.role === "enseignant" ? { role: "enseignant", id: acteur.id } : { role: "etudiant", id: acteur.id },
  );
  return {
    donnees: page,
    pagination: { total, suivant },
    dossier: (sel.libelle ? "reception" : sel.dossier ?? "reception") as MailDossierId,
    libelle: sel.libelle,
    q: sel.q,
    total_non_lus: totalNonLus,
  };
}

/** Retourne l'identifiant du correspondant (étudiant) lié à un encadrement. */
export async function correspondantPourEncadrement(
  teacherId: string,
  encadrementId: string,
): Promise<string | null> {
  const e = await db.encadrement.findFirst({
    where: { id: encadrementId, teacherId },
    select: { studentId: true },
  });
  return e?.studentId ?? null;
}

async function chargerConv(acteur: Pick<Acteur, "role" | "id">, filId: string): Promise<{ conv: ConvChargee; ctx: ContexteIdentites }> {
  const conv = (await db.conversation.findUnique({
    where: { id: filId },
    include: INCLUDE_FIL,
  })) as unknown as ConvChargee | null;
  if (!conv) throw new ErreurApi(404, "FIL_INTROUVABLE", "Ce message n'existe pas ou plus.");
  if (!estProprietaire(acteur, conv)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à ce message.");
  }
  const ctx = await chargerIdentites([conv]);
  return { conv, ctx };
}

async function messageVersView(
  m: ConvChargee["messages"][number],
  conv: ConvChargee,
  acteur: Pick<Acteur, "role" | "id">,
  ctx: ContexteIdentites,
): Promise<MailMessageView> {
  const auteur = auteurDe(m, conv, ctx);
  const moi = estDeMoi(m, conv, acteur);
  const correspondant = correspondantDe(conv, ctx, acteur);
  const stockA = parseParticipants(m.destinataires);
  const stockCc = parseParticipants(m.copie);
  const stockCci = parseParticipants(m.copieCachee);
  let a = stockA;
  if (a.length === 0) {
    a = m.auteurRole === "enseignant" ? [correspondant] : [participantEnseignant(conv.teacherId, ctx)];
  }
  const corpsHtml = sanitizeHtml(m.corpsHtml ?? texteVersHtml(m.texte));
  const iso = m.creeLe.toISOString();
  return {
    id: m.id,
    fil_id: conv.id,
    objet: objetAffichage(m.objet || conv.objet || objetFilDe(conv)),
    de: { ...auteur, moi },
    a,
    cc: stockCc,
    cci: moi ? stockCci : [],
    corps_html: corpsHtml,
    apercu: apercuMessage(m),
    pieces_jointes: parsePieces(m.piecesJointes),
    envoye_le: iso,
    heure_label: formatHeureMessage(iso),
    date_label: formatDateHeureComplete(iso),
    statut: m.statut === "lu" || m.statut === "distribue" ? m.statut : "envoye",
  };
}

export async function getThread(
  acteur: Pick<Acteur, "role" | "id">,
  filId: string,
  options: ListMailOptions = {},
): Promise<MailThreadView> {
  if (acteur.role === "enseignant") await traiterEnvoisProgrammes(acteur.id);
  const { conv, ctx } = await chargerConv(acteur, filId);
  const sel = normaliserSelection(options);
  const messages = await Promise.all(conv.messages.map((m) => messageVersView(m, conv, acteur, ctx)));

  let position: { index: number; total: number } | null = null;
  let precedent: string | null = null;
  let suivant: string | null = null;
  try {
    const tous = await chargerPositionActeur(acteur, sel);
    const idx = tous.findIndex((r) => r.conv.id === conv.id);
    if (idx >= 0) {
      position = { index: idx + 1, total: tous.length };
      precedent = idx > 0 ? tous[idx - 1].conv.id : null;
      suivant = idx < tous.length - 1 ? tous[idx + 1].conv.id : null;
    }
  } catch {
    // Navigation facultative.
  }

  const correspondant = correspondantDe(conv, ctx, acteur);
  return {
    id: conv.id,
    objet: objetFilDe(conv),
    correspondant_id: correspondant.id,
    correspondant_nom: correspondant.nom,
    correspondant_type: correspondant.role === "administration" ? "administration" : "encadre",
    messages,
    nombre_messages: messages.length,
    suivis: suiviDe(conv, acteur),
    dossier: dossierDe(conv, acteur) as MailDossierId,
    libelles: libellesDe(conv),
    niveau_label: conv.encadrement ? levelTag(conv.encadrement.niveau, conv.encadrement.annee) : null,
    encadrement_id: conv.encadrementId,
    encadre_nom:
      conv.type === "administration" ? null : participantEtudiant(conv, conv.studentId, ctx).nom,
    non_lus: compterNonLusFil(conv.messages, acteur),
    position,
    precedent,
    suivant,
  };
}

// ---------------------------------------------------------------------------
// Compteurs (dossiers + libellés)
// ---------------------------------------------------------------------------

export async function getDossiers(acteur: Pick<Acteur, "role" | "id">): Promise<MailCounters> {
  if (acteur.role === "enseignant") await traiterEnvoisProgrammes(acteur.id);
  await purgerBrouillonsSupprimes();
  const convs = await chargerConvsCompteurs(acteur);
  const resumes = convs
    .map((c) => resumeFil(c, acteur, CTX_SANS_IDENTITES))
    .filter((r) => r.dernier !== null);

  const dossierCompte = new Map<string, { total: number; non_lus: number }>();
  for (const d of DOSSIERS_MAIL) dossierCompte.set(d.id, { total: 0, non_lus: 0 });
  const libelleCompte = new Map<string, { total: number; non_lus: number }>();
  for (const l of LIBELLES_MAIL) libelleCompte.set(l.id, { total: 0, non_lus: 0 });

  let nonLusReception = 0;
  for (const r of resumes) {
    const dossierStocke = dossierDe(r.conv, acteur);
    const suivi = suiviDe(r.conv, acteur);
    const inc = (map: Map<string, { total: number; non_lus: number }>, key: string) => {
      const v = map.get(key);
      if (!v) return;
      v.total += 1;
      v.non_lus += r.nonLus;
    };
    if (dossierStocke === "corbeille") {
      inc(dossierCompte, "corbeille");
      continue;
    }
    if (dossierStocke === "archives") inc(dossierCompte, "archives");
    else if (acteur.role === "enseignant" ? r.recu : true) {
      inc(dossierCompte, "reception");
      if (acteur.role === "enseignant") nonLusReception += r.nonLus;
    }
    if (suivi) inc(dossierCompte, "suivis");
    if (r.envoye) inc(dossierCompte, "envoyes");
    for (const l of r.libelles) inc(libelleCompte, l);
  }

  const brouillons = await db.brouillonMessage.count({
    where: { teacherId: scopeBrouillon(acteur), supprimeLe: null },
  });
  const comptesB = dossierCompte.get("brouillons");
  if (comptesB) {
    comptesB.total = brouillons;
    comptesB.non_lus = 0;
  }

  const dossiers = DOSSIERS_MAIL.map((d) => {
    const c = dossierCompte.get(d.id) ?? { total: 0, non_lus: 0 };
    return { id: d.id, label: d.label, total: c.total, non_lus: c.non_lus };
  });
  const libelles = LIBELLES_MAIL.map((l) => {
    const c = libelleCompte.get(l.id) ?? { total: 0, non_lus: 0 };
    return { id: l.id, label: l.label, total: c.total, non_lus: c.non_lus };
  });

  const non_lus =
    acteur.role === "enseignant"
      ? nonLusReception
      : resumes
          .filter((r) => dossierDe(r.conv, acteur) === "reception")
          .reduce((acc, r) => acc + r.nonLus, 0);

  return { dossiers, libelles, non_lus, brouillons };
}

// ---------------------------------------------------------------------------
// Actions sur un fil : lu, non lu, suivi, archive, corbeille, restauration
// ---------------------------------------------------------------------------

export type MailAction =
  | "lu"
  | "non_lu"
  | "suivi"
  | "non_suivi"
  | "archive"
  | "desarchiver"
  | "corbeille"
  | "restaurer"
  | "supprimer";

export async function agirSurFil(
  acteur: Pick<Acteur, "role" | "id">,
  filId: string,
  action: string,
): Promise<{ fil_id: string; action: MailAction; total_non_lus: number }> {
  const actions: MailAction[] = ["lu", "non_lu", "suivi", "non_suivi", "archive", "desarchiver", "corbeille", "restaurer", "supprimer"];
  if (!actions.includes(action as MailAction)) {
    throw new ErreurApi(422, "VALIDATION", "Action inconnue.");
  }
  const act = action as MailAction;
  const { conv } = await chargerConv(acteur, filId);
  const champDossier = acteur.role === "enseignant" ? "teacherFolder" : "studentFolder";
  const champEtoile = acteur.role === "enseignant" ? "teacherStarred" : "studentStarred";

  if (act === "supprimer") {
    if (dossierDe(conv, acteur) !== "corbeille") {
      throw new ErreurApi(422, "VALIDATION", "Mettez d'abord le message à la corbeille.");
    }
    const canaux = canauxDe(conv);
    await db.conversation.delete({ where: { id: conv.id } });
    publish(canaux, "fil.mis_a_jour", { fil_id: conv.id, supprime: true });
    await publierCompteurs(conv.teacherId);
    return { fil_id: conv.id, action: act, total_non_lus: await getUnreadCounter(acteur) };
  }

  if (act === "lu" || act === "non_lu") {
    await db.$transaction(async (tx) => {
      if (act === "lu") {
        const roles = acteur.role === "enseignant" ? ["encadre", "administration"] : ["enseignant"];
        await tx.message.updateMany({
          where: { conversationId: conv.id, auteurRole: { in: roles }, statut: { not: "lu" } },
          data: { statut: "lu" },
        });
      } else {
        const roles = acteur.role === "enseignant" ? ["encadre", "administration"] : ["enseignant"];
        const dernier = await tx.message.findFirst({
          where: { conversationId: conv.id, auteurRole: { in: roles } },
          orderBy: [{ creeLe: "desc" }, { id: "desc" }],
        });
        if (dernier) await tx.message.update({ where: { id: dernier.id }, data: { statut: "envoye" } });
      }
      await tx.conversation.update({
        where: { id: conv.id },
        data: acteur.role === "enseignant" ? { teacherLastReadAt: new Date() } : { studentLastReadAt: new Date() },
      });
    });
    publish(canauxDe(conv), "fil.mis_a_jour", { fil_id: conv.id });
    publish(canauxDe(conv), "message.lu", { conversation_id: conv.id, statut: act === "lu" ? "lu" : "envoye", par: acteur.role });
    await publierCompteurs(conv.teacherId);
    if (conv.studentId) {
      const total = await getUnreadCounter({ role: "etudiant", id: conv.studentId });
      publish([`student:${conv.studentId}`], "compteur.non_lus", { role: "etudiant", count: total });
    }
    return { fil_id: conv.id, action: act, total_non_lus: await getUnreadCounter(acteur) };
  }

  const data: { teacherFolder?: string; studentFolder?: string; teacherStarred?: boolean; studentStarred?: boolean } = {};
  const estEnseignant = acteur.role === "enseignant";
  if (act === "suivi") data[champEtoile] = true;
  if (act === "non_suivi") data[champEtoile] = false;
  if (act === "archive") data[champDossier] = "archives";
  if (act === "desarchiver" || act === "restaurer") data[champDossier] = "reception";
  if (act === "corbeille") data[champDossier] = "corbeille";
  await db.conversation.update({
    where: { id: conv.id },
    data: estEnseignant
      ? {
          ...(data.teacherFolder !== undefined ? { teacherFolder: data.teacherFolder } : {}),
          ...(data.teacherStarred !== undefined ? { teacherStarred: data.teacherStarred } : {}),
        }
      : {
          ...(data.studentFolder !== undefined ? { studentFolder: data.studentFolder } : {}),
          ...(data.studentStarred !== undefined ? { studentStarred: data.studentStarred } : {}),
        },
  });
  publish(canauxDe(conv), "fil.mis_a_jour", { fil_id: conv.id });
  await publierCompteurs(conv.teacherId);
  return { fil_id: conv.id, action: act, total_non_lus: await getUnreadCounter(acteur) };
}

// ---------------------------------------------------------------------------
// Envoi : nouveau message et réponses
// ---------------------------------------------------------------------------

async function trouverOuCreerConversation(
  teacherId: string,
  dest: DestinatairesValides,
  objet: string,
): Promise<ConvChargee> {
  const maintenant = new Date();
  if (dest.etudiant) {
    let conv = await db.conversation.findFirst({
      where: { teacherId, encadrementId: dest.etudiant.encadrementId },
    });
    if (!conv) {
      conv = await db.conversation.findFirst({
        where: { teacherId, studentId: dest.etudiant.id, type: "encadre" },
      });
    }
    if (!conv) {
      conv = await db.conversation.create({
        data: {
          type: "encadre",
          teacherId,
          studentId: dest.etudiant.id,
          encadrementId: dest.etudiant.encadrementId,
          objet,
          lastMessageAt: maintenant,
          teacherLastReadAt: maintenant,
          studentLastReadAt: maintenant,
        },
      });
    } else if (!conv.objet && objet) {
      conv = await db.conversation.update({ where: { id: conv.id }, data: { objet } });
    }
    const charge = (await db.conversation.findUnique({ where: { id: conv.id }, include: INCLUDE_FIL })) as unknown as ConvChargee;
    return charge;
  }
  let conv = await db.conversation.findFirst({ where: { teacherId, type: "administration" } });
  if (!conv) {
    conv = await db.conversation.create({
      data: {
        type: "administration",
        teacherId,
        adminLabel: ADMIN_LABEL,
        objet,
        lastMessageAt: maintenant,
        teacherLastReadAt: maintenant,
      },
    });
  } else if (!conv.objet && objet) {
    conv = await db.conversation.update({ where: { id: conv.id }, data: { objet } });
  }
  return (await db.conversation.findUnique({ where: { id: conv.id }, include: INCLUDE_FIL })) as unknown as ConvChargee;
}

async function messageExistant(acteur: Pick<Acteur, "role" | "id">, idempotencyKey: string | null) {
  if (!idempotencyKey) return null;
  const existant = await db.message.findUnique({ where: { idempotencyKey } });
  if (!existant) return null;
  const conv = await db.conversation.findUnique({ where: { id: existant.conversationId } });
  if (!conv || !estProprietaire(acteur, conv)) {
    throw new ErreurApi(409, "CLE_IDEMPOTENCE", "Cette clé d'idempotence a déjà été utilisée.");
  }
  return conv.id;
}

export async function envoyerNouveau(
  acteur: Acteur,
  raw: Record<string, unknown>,
  idempotencyKey: string | null,
  interne = false,
): Promise<MailThreadView> {
  if (acteur.role !== "enseignant") {
    return envoyerNouveauEtudiant(acteur, raw, idempotencyKey, interne);
  }
  const dejaVu = await messageExistant(acteur, idempotencyKey);
  if (dejaVu) return getThread(acteur, dejaVu, { dossier: "envoyes" });

  const contenu = await validerContenu(raw);
  const dest = await resoudreDestinataires(acteur.id, raw, true);
  if (!interne) verifierDebit(acteur);

  const conv = await trouverOuCreerConversation(acteur.id, dest, contenu.objet);
  const maintenant = new Date();
  const message = await db.message.create({
    data: {
      conversationId: conv.id,
      auteurRole: "enseignant",
      auteurId: acteur.id,
      texte: contenu.texte,
      objet: contenu.objet,
      corpsHtml: contenu.corpsHtml,
      destinataires: JSON.stringify(dest.a),
      copie: JSON.stringify(dest.cc),
      copieCachee: JSON.stringify(dest.cci),
      piecesJointes: JSON.stringify(contenu.pieces),
      statut: "envoye",
      idempotencyKey,
      creeLe: maintenant,
    },
  });
  await db.conversation.update({
    where: { id: conv.id },
    data: {
      lastMessageAt: maintenant,
      teacherLastReadAt: maintenant,
      ...(conv.teacherFolder === "corbeille" ? { teacherFolder: "reception" } : {}),
      ...(conv.studentFolder === "corbeille" ? { studentFolder: "reception" } : {}),
      ...(!conv.objet && contenu.objet ? { objet: contenu.objet } : {}),
    },
  });

  if (dest.etudiant) {
    await createNotification({
      studentId: dest.etudiant.id,
      type: "MESSAGE",
      title: `Nouveau message de ${acteur.prenom} ${acteur.nom}`,
      body: contenu.apercu.slice(0, 140),
      link: `/messages/fil/${conv.id}`,
      dedupeKey: `message:${message.id}`,
    });
  }
  await diffuser(conv, message.id);
  return getThread(acteur, conv.id, { dossier: "envoyes" });
}

async function envoyerNouveauEtudiant(
  acteur: Acteur,
  raw: Record<string, unknown>,
  idempotencyKey: string | null,
  interne = false,
): Promise<MailThreadView> {
  const dejaVu = await messageExistant(acteur, idempotencyKey);
  if (dejaVu) return getThread(acteur, dejaVu, {});
  const contenu = await validerContenu(raw);
  const dest = await resoudreDestinatairesEtudiant(acteur.id, raw, true);
  if (!interne) verifierDebit(acteur);
  const enc = await chargerEncadrementEtudiant(acteur.id);
  if (!enc) throw new ErreurApi(403, "ACCES_REFUSE", "Aucun encadrement associé à ce compte.");
  const maintenant = new Date();
  let conv = await db.conversation.findFirst({ where: { studentId: acteur.id, encadrementId: enc.id } });
  if (!conv) {
    conv = await db.conversation.create({
      data: {
        type: "encadre",
        teacherId: enc.teacherId,
        studentId: acteur.id,
        encadrementId: enc.id,
        objet: contenu.objet,
        lastMessageAt: maintenant,
        studentLastReadAt: maintenant,
      },
    });
  }
  const message = await db.message.create({
    data: {
      conversationId: conv.id,
      auteurRole: "encadre",
      auteurId: acteur.id,
      texte: contenu.texte,
      objet: contenu.objet,
      corpsHtml: contenu.corpsHtml,
      destinataires: JSON.stringify(dest.a),
      copie: JSON.stringify(dest.cc),
      copieCachee: JSON.stringify(dest.cci),
      piecesJointes: JSON.stringify(contenu.pieces),
      statut: "envoye",
      idempotencyKey,
      creeLe: maintenant,
    },
  });
  await db.conversation.update({
    where: { id: conv.id },
    data: {
      lastMessageAt: maintenant,
      studentLastReadAt: maintenant,
      ...(conv.studentFolder === "corbeille" ? { studentFolder: "reception" } : {}),
      ...(!conv.objet && contenu.objet ? { objet: contenu.objet } : {}),
    },
  });
  const destinatairesEnseignants = [...dest.a, ...dest.cc]
    .filter((p) => p.role === "enseignant")
    .map((p) => p.id);
  const aNotifier = [...new Set([conv.teacherId, ...destinatairesEnseignants])];
  for (const teacherId of aNotifier) {
    await createTeacherNotification({
      teacherId,
      type: "MESSAGE",
      title: `Nouveau message de ${acteur.prenom} ${acteur.nom}`,
      body: contenu.apercu.slice(0, 140),
      link: `/enseignant/messages/fil/${conv.id}`,
      dedupeKey: `message:${message.id}:${teacherId}`,
    });
  }
  await diffuser(conv, message.id);
  return getThread(acteur, conv.id, {});
}

async function participantsReponse(
  acteur: Acteur,
  conv: ConvChargee,
  ctx: ContexteIdentites,
  mode: MailMode,
): Promise<{ a: MailParticipant[]; cc: MailParticipant[]; cci: MailParticipant[] }> {
  const correspondant = correspondantDe(conv, ctx);
  const messages = conv.messages;
  // Dernier message reçu par l'acteur (auteur = autre partie).
  let dernierRecu: ConvChargee["messages"][number] | null = null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    const deMoi = acteur.role === "enseignant" ? m.auteurRole === "enseignant" : m.auteurRole === "encadre";
    if (!deMoi) {
      dernierRecu = m;
      break;
    }
  }
  const auteur = dernierRecu ? auteurDe(dernierRecu, conv, ctx) : correspondant;
  if (mode === "repondre" || mode === "repondre_a_tous") {
    const a: MailParticipant[] = [auteur];
    if (mode === "repondre_a_tous" && dernierRecu) {
      const autres = [...parseParticipants(dernierRecu.destinataires), ...parseParticipants(dernierRecu.copie)];
      for (const p of autres) {
        if (p.id === acteur.id) continue;
        if (p.role === acteur.role && acteur.role === "enseignant") continue;
        if (!a.some((x) => x.id === p.id)) a.push(p);
      }
    }
    return { a, cc: [], cci: [] };
  }
  // transfert : destinataires fournis par le client (résolus par l'appelant).
  return { a: [], cc: [], cci: [] };
}

export async function repondreFil(
  acteur: Acteur,
  filId: string,
  raw: Record<string, unknown>,
  idempotencyKey: string | null,
  interne = false,
): Promise<MailThreadView> {
  const dejaVu = await messageExistant(acteur, idempotencyKey);
  if (dejaVu) return getThread(acteur, dejaVu, {});

  const { conv, ctx } = await chargerConv(acteur, filId);
  const mode = normaliserMode(raw.mode);
  const contenu = await validerContenu(raw);
  if (!interne) verifierDebit(acteur);

  const dernier = conv.messages[conv.messages.length - 1] ?? null;
  const objetSource = (dernier?.objet || conv.objet || objetFilDe(conv)).trim();
  const sujet = prefixerSujet(objetSource, mode);

  let a: MailParticipant[] = [];
  let cc: MailParticipant[] = [];
  let cci: MailParticipant[] = [];
  let etudiantNotifie: { id: string } | null = null;

  if (acteur.role === "enseignant") {
    if (mode === "transferer") {
      const dest = await resoudreDestinataires(acteur.id, raw, true);
      a = dest.a;
      cc = dest.cc;
      cci = dest.cci;
      etudiantNotifie = dest.etudiant ? { id: dest.etudiant.id } : null;
    } else {
      const rep = await participantsReponse(acteur, conv, ctx, mode);
      a = rep.a.filter((p) => p.id !== acteur.id);
      cc = rep.cc;
      if (conv.type === "encadre" && conv.studentId && a.some((p) => p.id === conv.studentId)) {
        etudiantNotifie = { id: conv.studentId };
      }
    }
  } else {
    if (mode === "transferer") {
      const dest = await resoudreDestinatairesEtudiant(acteur.id, raw, true);
      a = dest.a;
      cc = dest.cc;
      cci = dest.cci;
    } else {
      const rep = await participantsReponse(acteur, conv, ctx, mode);
      a = rep.a.filter((p) => p.id !== acteur.id);
      cc = rep.cc;
    }
  }
  if (a.length === 0 && cc.length === 0 && cci.length === 0) {
    throw new ErreurApi(422, "VALIDATION", "Ajoutez au moins un destinataire.", {
      champs: { a: "Ajoutez au moins un destinataire." },
    });
  }

  const maintenant = new Date();
  const auteurRole = acteur.role === "enseignant" ? "enseignant" : "encadre";
  const message = await db.message.create({
    data: {
      conversationId: conv.id,
      auteurRole,
      auteurId: acteur.id,
      texte: contenu.texte,
      objet: sujet,
      corpsHtml: contenu.corpsHtml,
      destinataires: JSON.stringify(a),
      copie: JSON.stringify(cc),
      copieCachee: JSON.stringify(cci),
      piecesJointes: JSON.stringify(contenu.pieces),
      statut: "envoye",
      idempotencyKey,
      creeLe: maintenant,
    },
  });
  await db.conversation.update({
    where: { id: conv.id },
    data: {
      lastMessageAt: maintenant,
      ...(acteur.role === "enseignant"
        ? { teacherLastReadAt: maintenant, ...(dossierDe(conv, acteur) === "corbeille" ? { teacherFolder: "reception" } : {}), ...(conv.studentFolder === "corbeille" ? { studentFolder: "reception" } : {}) }
        : { studentLastReadAt: maintenant, ...(dossierDe(conv, acteur) === "corbeille" ? { studentFolder: "reception" } : {}), ...(conv.teacherFolder === "corbeille" ? { teacherFolder: "reception" } : {}) }),
      ...(!conv.objet && sujet ? { objet: objetSource || sujet } : {}),
    },
  });

  if (acteur.role === "enseignant") {
    if (etudiantNotifie) {
      await createNotification({
        studentId: etudiantNotifie.id,
        type: "MESSAGE",
        title: `Nouveau message de ${acteur.prenom} ${acteur.nom}`,
        body: contenu.apercu.slice(0, 140),
        link: `/messages/fil/${conv.id}`,
        dedupeKey: `message:${message.id}`,
      });
    }
  } else {
    await createTeacherNotification({
      teacherId: conv.teacherId,
      type: "MESSAGE",
      title: `Nouveau message de ${acteur.prenom} ${acteur.nom}`,
      body: contenu.apercu.slice(0, 140),
      link: `/enseignant/messages/fil/${conv.id}`,
      dedupeKey: `message:${message.id}`,
    });
  }
  await diffuser(conv, message.id);
  return getThread(acteur, conv.id, {});
}

/** Envoi programmé : valide et stocke pour libération à l'échéance. */
export async function programmerEnvoi(
  teacher: { id: string; firstName: string; lastName: string },
  raw: Record<string, unknown>,
): Promise<{ id: string; envoyer_le: string }> {
  const mode = normaliserMode(raw.mode);
  let filId: string | null = null;
  if (mode !== "nouveau") {
    filId = typeof raw.fil_id === "string" ? raw.fil_id.trim() : "";
    if (!filId) throw new ErreurApi(422, "VALIDATION", "Fil manquant pour cet envoi programmé.");
    const { conv } = await chargerConv({ role: "enseignant", id: teacher.id }, filId);
    if (!conv) throw new ErreurApi(404, "FIL_INTROUVABLE", "Ce message n'existe pas ou plus.");
  }
  const contenu = await validerContenu(raw);
  let a: MailParticipant[];
  let cc: MailParticipant[];
  let cci: MailParticipant[];
  if (mode === "transferer" || mode === "nouveau") {
    const dest = await resoudreDestinataires(teacher.id, raw, true);
    a = dest.a;
    cc = dest.cc;
    cci = dest.cci;
  } else {
    const { conv, ctx } = await chargerConv({ role: "enseignant", id: teacher.id }, filId as string);
    const acteur: Acteur = { role: "enseignant", id: teacher.id, prenom: teacher.firstName, nom: teacher.lastName };
    const rep = await participantsReponse(acteur, conv, ctx, mode);
    a = rep.a;
    cc = rep.cc;
    cci = rep.cci;
  }
  const dateBrute = typeof raw.envoyer_le === "string" ? raw.envoyer_le : "";
  const envoyerLe = new Date(dateBrute);
  if (!dateBrute || Number.isNaN(envoyerLe.getTime())) {
    throw new ErreurApi(422, "VALIDATION", "Choisissez une date et une heure d'envoi.", {
      champs: { envoyer_le: "Choisissez une date et une heure d'envoi." },
    });
  }
  if (envoyerLe.getTime() <= Date.now() + 30_000) {
    throw new ErreurApi(422, "VALIDATION", "La date d'envoi doit être dans le futur.", {
      champs: { envoyer_le: "La date d'envoi doit être dans le futur." },
    });
  }
  const cree = await db.envoiProgramme.create({
    data: {
      teacherId: teacher.id,
      filId,
      mode,
      objet: contenu.objet,
      destinataires: JSON.stringify(a),
      copie: JSON.stringify(cc),
      copieCachee: JSON.stringify(cci),
      corpsHtml: contenu.corpsHtml,
      piecesJointes: JSON.stringify(contenu.pieces),
      envoyerLe,
      statut: "programme",
    },
  });
  return { id: cree.id, envoyer_le: envoyerLe.toISOString() };
}

// ---------------------------------------------------------------------------
// Annuaire des destinataires autorisés
// ---------------------------------------------------------------------------

export async function annuaireMail(teacherId: string, q?: string | null): Promise<MailDirectoryResponse> {
  const rows = await db.encadrement.findMany({
    where: { teacherId },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, studentNumber: true } },
      conversation: { select: { id: true } },
    },
  });
  const recherche = q ? normaliser(q) : "";
  const encadres = rows
    .map((r) => ({
      id: r.student.id,
      nom: r.student.lastName,
      prenom: r.student.firstName,
      matricule: r.student.studentNumber,
      initiales: initialesDe(r.student.firstName, r.student.lastName),
      niveau_label: levelTag(r.niveau, r.annee),
      conversation_id: r.conversation?.id ?? null,
    }))
    .filter((e) => !recherche || normaliser(`${e.prenom} ${e.nom} ${e.matricule}`).includes(recherche))
    .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr"));

  const administration = [
    {
      id: ADMIN_ID,
      nom: ADMIN_LABEL,
      initiales: "AD",
      sous_titre: "Administration",
    },
  ].filter((a) => !recherche || normaliser(`${a.nom} ${a.sous_titre}`).includes(recherche));

  const interlocuteurs = [
    ...encadres.map((e) => ({
      id: e.id,
      nom: `${e.prenom} ${e.nom}`,
      initiales: e.initiales,
      sous_titre: `${e.matricule} · ${e.niveau_label}`,
      type: "encadre" as const,
    })),
    ...administration.map((a) => ({
      id: a.id,
      nom: a.nom,
      initiales: a.initiales,
      sous_titre: a.sous_titre,
      type: "administration" as const,
    })),
  ];

  return { interlocuteurs, encadres, administration };
}

// ---------------------------------------------------------------------------
// Préremplissage de la composition (réponse / transfert)
// ---------------------------------------------------------------------------

export async function prefillComposition(
  acteur: Acteur,
  filId: string,
  mode: MailMode,
): Promise<MailComposeView> {
  const { conv, ctx } = await chargerConv(acteur, filId);
  const de: MailComposeDe =
    acteur.role === "enseignant"
      ? await identiteDe(acteur.id)
      : { nom: `${acteur.prenom} ${acteur.nom}`.trim(), sous_titre: "Espace doctorant" };
  if (mode === "nouveau") {
    return {
      id: null,
      fil_id: null,
      mode,
      de,
      a: [],
      cc: [],
      cci: [],
      objet: "",
      corps_html: "",
      pieces_jointes: [],
      enregistre_le: null,
    };
  }
  const rep = await participantsReponse(acteur, conv, ctx, mode === "repondre_a_tous" ? "repondre_a_tous" : "repondre");
  const dernier = conv.messages[conv.messages.length - 1];
  const auteur = dernier ? auteurDe(dernier, conv, ctx) : correspondantDe(conv, ctx, acteur);
  const dernierHtml = dernier ? sanitizeHtml(dernier.corpsHtml ?? texteVersHtml(dernier.texte)) : "";
  const dernierObjet = dernier?.objet || conv.objet || objetFilDe(conv);
  const sujet = prefixerSujet(dernierObjet, mode);
  const corps = construireCorpsReponse({
    objet: dernierObjet,
    corpsHtml: dernierHtml,
    expediteurNom: auteur.nom,
    destinatairesNoms: parseParticipants(dernier?.destinataires).map((p) => p.nom),
    dateLabel: dernier ? formatDateHeureComplete(dernier.creeLe.toISOString()) : "",
    mode,
  });
  return {
    id: null,
    fil_id: conv.id,
    mode,
    de,
    a: mode === "transferer" ? [] : rep.a.filter((p) => p.id !== acteur.id),
    cc: mode === "transferer" ? [] : rep.cc,
    cci: [],
    objet: sujet,
    corps_html: corps,
    pieces_jointes: mode === "transferer" ? (dernier ? parsePieces(dernier.piecesJointes) : []) : [],
    enregistre_le: null,
  };
}

/** Annuaire filtré selon les interlocuteurs autorisés de l'acteur (§1.3). */
export async function annuaireInterlocuteurs(
  acteur: Pick<Acteur, "role" | "id">,
  q?: string | null,
): Promise<MailDirectoryResponse> {
  if (acteur.role === "enseignant") return annuaireMail(acteur.id, q);
  const recherche = q ? normaliser(q) : "";
  const enc = await chargerEncadrementEtudiant(acteur.id);
  const enseignants: MailDirectoryItem[] = [];
  if (enc) {
    const ajouter = (t: { id: string; firstName: string; lastName: string }) => {
      if (enseignants.some((e) => e.id === t.id)) return;
      enseignants.push({
        id: t.id,
        nom: `${t.firstName} ${t.lastName}`,
        initiales: initialesDe(t.firstName, t.lastName),
        sous_titre: "Enseignant · encadrement",
        type: "enseignant",
      });
    };
    ajouter(enc.teacher);
    for (const m of enc.membres) ajouter(m.teacher);
  }
  const administration: MailDirectoryItem[] = [
    { id: ADMIN_ID, nom: ADMIN_LABEL, initiales: "AD", sous_titre: "Administration", type: "administration" },
  ];
  const interlocuteurs = [...enseignants, ...administration].filter(
    (p) => !recherche || normaliser(`${p.nom} ${p.sous_titre}`).includes(recherche),
  );
  return { interlocuteurs, encadres: [], administration };
}

/** Fichiers téléchargeables : propriétaire du téléversement ou partie du fil. */
export async function fichierAccessible(acteur: Pick<Acteur, "role" | "id">, fichierId: string): Promise<boolean> {
  const f = await db.fichierMessage.findUnique({ where: { id: fichierId }, select: { uploadedPar: true } });
  if (!f) return false;
  if (f.uploadedPar === `${acteur.role}:${acteur.id}`) return true;
  const convs = await db.conversation.findMany({
    where: acteur.role === "enseignant" ? { teacherId: acteur.id } : { studentId: acteur.id },
    include: { messages: { select: { piecesJointes: true } } },
  });
  for (const c of convs) {
    for (const m of c.messages) {
      if (parsePieces(m.piecesJointes).some((p) => p.id === fichierId)) return true;
    }
  }
  return false;
}

export { estDossierMail, normaliserDossier, estLibelleMail, normaliserLibelle };
export type { MailSelection };
