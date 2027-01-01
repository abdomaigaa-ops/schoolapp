import { db } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { duplicateNameMessage, normaliserNom, validateSupportName } from "@/features/support-cours/domain/rules";
import { formatJourMois, partsNiamey } from "../domain/format";
import {
  initialesDe,
  statutDocumentLabel,
  type DocumentCommentaireView,
  type DocumentVersionView,
  type EncadrementDocumentView,
  type EncadrementDocumentsView,
  type StatutDocument,
  type PieceJointeView,
} from "../domain/types";
import { ErreurApi } from "./http";
import { createTeacherNotification } from "./notifications";
import { capacitesEncadrement, peut } from "@/features/doctorant/domain/capacites";
import { roleEncadrement } from "./encadrement-service";
import { MESSAGE_FICHIER_MAX_BYTES, fichierAccepte } from "../domain/validation";

const TAILLE_MAX_DOCUMENT = 50 * 1024 * 1024;
const COMMENTAIRE_MAX = 2000;

function dateLabel(d: Date): string {
  const p = partsNiamey(d);
  return formatJourMois(`${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`);
}

function typeLisible(nom: string, mime?: string | null): string {
  const ext = nom.includes(".") ? nom.split(".").pop()?.toUpperCase() ?? "" : "";
  if (ext) return ext;
  if (mime?.includes("pdf")) return "PDF";
  return "Fichier";
}

function versionView(v: {
  id: string;
  numero: number;
  nomFichier: string;
  type: string;
  taille: number;
  noteVersion: string | null;
  deposePar: string;
  createdAt: Date;
}): DocumentVersionView {
  return {
    id: v.id,
    numero: v.numero,
    libelle: `v${v.numero}`,
    nom_fichier: v.nomFichier,
    type: v.type,
    taille: v.taille,
    note_version: v.noteVersion,
    depose_par: v.deposePar,
    cree_le: v.createdAt.toISOString(),
    date_label: dateLabel(v.createdAt),
  };
}

function commentaireView(c: {
  id: string;
  auteur: string;
  auteurRole: string;
  texte: string;
  createdAt: Date;
}): DocumentCommentaireView {
  return {
    id: c.id,
    auteur: c.auteur,
    auteur_role: c.auteurRole,
    texte: c.texte,
    cree_le: c.createdAt.toISOString(),
    date_label: dateLabel(c.createdAt),
  };
}

type DocBrut = {
  id: string;
  dossierId: string;
  nom: string;
  type: string;
  statut: string;
  noteVersion: string | null;
  currentVersion: number;
  createdById: string;
  createdAt: Date;
  versions: {
    id: string;
    numero: number;
    nomFichier: string;
    type: string;
    taille: number;
    noteVersion: string | null;
    deposePar: string;
    createdAt: Date;
  }[];
  commentaires: { id: string; auteur: string; auteurRole: string; texte: string; createdAt: Date }[];
};

function documentView(doc: DocBrut): EncadrementDocumentView {
  const statut: StatutDocument =
    doc.statut === "valide" || doc.statut === "commente" ? doc.statut : "a_relire";
  const versions = doc.versions
    .slice()
    .sort((a, b) => b.numero - a.numero)
    .map(versionView);
  return {
    id: doc.id,
    dossier_id: doc.dossierId,
    nom: doc.nom,
    type: doc.type,
    statut,
    statut_label: statutDocumentLabel(statut),
    version_courante: doc.currentVersion,
    note_version: doc.noteVersion,
    cree_le: doc.createdAt.toISOString(),
    date_label: dateLabel(doc.createdAt),
    versions,
    commentaires: doc.commentaires.slice().sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).map(commentaireView),
  };
}

const INCLUDE_DOC = {
  versions: { orderBy: { numero: "desc" as const } },
  commentaires: { orderBy: { createdAt: "asc" as const } },
};

async function dossierAutorise(teacherId: string, dossierId: string, encadrementId?: string) {
  const dossier = await db.encadrementDossier.findUnique({
    where: { id: dossierId },
    include: { encadrement: { include: { membres: true, student: { select: { firstName: true, lastName: true } } } } },
  });
  if (!dossier || (encadrementId && dossier.encadrementId !== encadrementId)) {
    throw new ErreurApi(404, "DOSSIER_INTROUVABLE", "Ce dossier n'existe plus.");
  }
  if (!roleEncadrement(teacherId, dossier.encadrement)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  }
  return dossier;
}

async function documentAutorise(teacherId: string, documentId: string) {
  const document = await db.encadrementDocument.findUnique({
    where: { id: documentId },
    include: { dossier: { include: { encadrement: { include: { membres: true } } } } },
  });
  if (!document) throw new ErreurApi(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe plus.");
  if (!roleEncadrement(teacherId, document.dossier.encadrement)) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  }
  return document;
}

export async function getDocumentsView(
  teacherId: string,
  encadrementId: string,
  dossierId?: string | null,
): Promise<EncadrementDocumentsView | null> {
  const enc = await db.encadrement.findFirst({
    where: { id: encadrementId, OR: [{ teacherId }, { membres: { some: { teacherId } } }] },
    include: { student: { select: { id: true, firstName: true, lastName: true, studentNumber: true } } },
  });
  if (!enc) return null;

  const dossiers = await db.encadrementDossier.findMany({
    where: { encadrementId },
    include: {
      documents: { include: INCLUDE_DOC, orderBy: { updatedAt: "desc" } },
    },
    orderBy: [{ createdAt: "asc" }, { nom: "asc" }],
  });

  const choisi = dossierId ? dossiers.find((d) => d.id === dossierId) ?? null : null;
  return {
    encadrement: {
      id: enc.id,
      encadre: {
        id: enc.student.id,
        matricule: enc.student.studentNumber,
        nom: enc.student.lastName,
        prenom: enc.student.firstName,
        initiales: initialesDe(enc.student.firstName, enc.student.lastName),
      },
      niveau: enc.niveau,
      annee: enc.annee,
      mon_role: enc.teacherId === teacherId ? "directeur" : "co_encadrant",
    },
    dossiers: dossiers.map((d) => ({
      id: d.id,
      nom: d.nom,
      nombre_documents: d.documents.length,
      documents: d.documents.map((doc) => documentView(doc as DocBrut)),
    })),
    dossier_courant: choisi?.id ?? null,
    dossier_manquant: Boolean(dossierId) && choisi === null,
  };
}

export async function listerDocumentsDossier(
  teacherId: string,
  dossierId: string,
): Promise<EncadrementDocumentView[]> {
  const dossier = await dossierAutorise(teacherId, dossierId);
  const docs = await db.encadrementDocument.findMany({
    where: { dossierId: dossier.id },
    include: INCLUDE_DOC,
    orderBy: { updatedAt: "desc" },
  });
  return docs.map((d) => documentView(d as DocBrut));
}

export async function createDossier(
  teacherId: string,
  encadrementId: string,
  nomBrut: string,
): Promise<{ id: string; nom: string }> {
  const enc = await db.encadrement.findFirst({
    where: { id: encadrementId, OR: [{ teacherId }, { membres: { some: { teacherId } } }] },
    select: { id: true },
  });
  if (!enc) throw new ErreurApi(404, "ENCADREMENT_INTROUVABLE", "Cet encadré n'existe plus.");
  const validation = validateSupportName(nomBrut, "FOLDER");
  if (!validation.ok) throw new ErreurApi(422, "VALIDATION", validation.error, { champs: { nom: validation.error } });

  const existants = await db.encadrementDossier.findMany({
    where: { encadrementId },
    select: { nom: true },
  });
  if (existants.some((d) => normaliserNom(d.nom) === normaliserNom(validation.name))) {
    throw new ErreurApi(409, "DOUBLON", `Un dossier « ${validation.name} » existe déjà.`, {
      champs: { nom: `Un dossier « ${validation.name} » existe déjà.` },
    });
  }
  const cree = await db.encadrementDossier.create({
    data: { encadrementId, nom: validation.name, createdById: teacherId },
  });
  return { id: cree.id, nom: cree.nom };
}

export async function renommerDossier(
  teacherId: string,
  encadrementId: string,
  dossierId: string,
  nomBrut: string,
): Promise<{ id: string; nom: string }> {
  const dossier = await dossierAutorise(teacherId, dossierId, encadrementId);
  const validation = validateSupportName(nomBrut, "FOLDER");
  if (!validation.ok) throw new ErreurApi(422, "VALIDATION", validation.error, { champs: { nom: validation.error } });

  const autres = await db.encadrementDossier.findMany({
    where: { encadrementId: dossier.encadrementId, id: { not: dossier.id } },
    select: { nom: true },
  });
  if (autres.some((d) => normaliserNom(d.nom) === normaliserNom(validation.name))) {
    throw new ErreurApi(409, "DOUBLON", `Un dossier « ${validation.name} » existe déjà.`, {
      champs: { nom: `Un dossier « ${validation.name} » existe déjà.` },
    });
  }
  const misAJour = await db.encadrementDossier.update({
    where: { id: dossier.id },
    data: { nom: validation.name },
  });
  return { id: misAJour.id, nom: misAJour.nom };
}

export async function supprimerDossier(
  teacherId: string,
  encadrementId: string,
  dossierId: string,
): Promise<{ id: string }> {
  const dossier = await dossierAutorise(teacherId, dossierId, encadrementId);
  await db.encadrementDossier.delete({ where: { id: dossier.id } });
  return { id: dossier.id };
}

export async function renommerDocument(
  teacherId: string,
  documentId: string,
  nomBrut: string,
): Promise<EncadrementDocumentView> {
  const doc = await documentAutorise(teacherId, documentId);
  const validation = validateSupportName(nomBrut, "FILE");
  if (!validation.ok) throw new ErreurApi(422, "VALIDATION", validation.error, { champs: { nom: validation.error } });
  const autres = await db.encadrementDocument.findMany({
    where: { dossierId: doc.dossierId, id: { not: doc.id } },
    select: { nom: true },
  });
  if (autres.some((d) => normaliserNom(d.nom) === normaliserNom(validation.name))) {
    throw new ErreurApi(409, "DOUBLON", `Un document « ${validation.name} » existe déjà ici.`, {
      champs: { nom: `Un document « ${validation.name} » existe déjà ici.` },
    });
  }
  const misAJour = await db.encadrementDocument.update({
    where: { id: doc.id },
    data: { nom: validation.name },
    include: INCLUDE_DOC,
  });
  return documentView(misAJour as DocBrut);
}

export async function supprimerDocument(teacherId: string, documentId: string): Promise<{ id: string }> {
  const doc = await documentAutorise(teacherId, documentId);
  await db.encadrementDocument.delete({ where: { id: doc.id } });
  return { id: doc.id };
}

export type DeposerDocumentInput = {
  file: File;
  nom?: string;
  noteVersion?: string;
  documentId?: string | null;
};

export async function deposerDocument(
  teacherId: string,
  dossierId: string,
  input: DeposerDocumentInput,
): Promise<EncadrementDocumentView> {
  const dossier = await dossierAutorise(teacherId, dossierId);
  const enc = dossier.encadrement;
  const file = input.file;
  if (!file || file.size <= 0) throw new ErreurApi(422, "FICHIER_VIDE", "Choisissez un fichier à déposer.");
  if (file.size > TAILLE_MAX_DOCUMENT) {
    throw new ErreurApi(413, "FICHIER_TROP_VOLUMINEUX", "Le fichier dépasse 50 Mo.");
  }
  const noteVersion = (input.noteVersion ?? "").trim().slice(0, 300) || null;
  const teacher = await db.teacher.findUnique({
    where: { id: teacherId },
    select: { firstName: true, lastName: true },
  });
  const nomEnseignant = teacher ? `${teacher.firstName} ${teacher.lastName}` : "L'enseignant";
  const content = Buffer.from(await file.arrayBuffer());
  const type = typeLisible(file.name, file.type);
  const maintenant = new Date();
  let documentId: string;
  let numero: number;

  if (input.documentId) {
    const doc = await db.encadrementDocument.findFirst({
      where: { id: input.documentId, dossierId },
    });
    if (!doc) throw new ErreurApi(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe plus.");
    numero = doc.currentVersion + 1;
    await db.encadrementDocument.update({
      where: { id: doc.id },
      data: {
        currentVersion: numero,
        statut: "a_relire",
        noteVersion: noteVersion ?? doc.noteVersion,
        updatedAt: maintenant,
      },
    });
    await db.encadrementDocumentVersion.create({
      data: {
        documentId: doc.id,
        numero,
        nomFichier: file.name.slice(0, 180),
        type,
        taille: file.size,
        noteVersion,
        content,
        deposePar: "enseignant",
        deposeParId: teacherId,
        createdAt: maintenant,
      },
    });
    documentId = doc.id;
  } else {
    const nomChoisi = (input.nom ?? "").trim().slice(0, 180) || file.name.slice(0, 180);
    const cree = await db.encadrementDocument.create({
      data: {
        dossierId,
        nom: nomChoisi,
        type,
        statut: "a_relire",
        noteVersion,
        currentVersion: 1,
        createdById: teacherId,
        createdAt: maintenant,
        updatedAt: maintenant,
      },
    });
    await db.encadrementDocumentVersion.create({
      data: {
        documentId: cree.id,
        numero: 1,
        nomFichier: file.name.slice(0, 180),
        type,
        taille: file.size,
        noteVersion,
        content,
        deposePar: "enseignant",
        deposeParId: teacherId,
        createdAt: maintenant,
      },
    });
    documentId = cree.id;
    numero = 1;
  }

  const complet = await db.encadrementDocument.findUnique({
    where: { id: documentId },
    include: INCLUDE_DOC,
  });
  const vue = documentView(complet as DocBrut);

  await createNotification({
    studentId: enc.studentId,
    type: "DOCUMENT",
    title: `Document déposé — ${vue.nom}`,
    body: `${nomEnseignant} a déposé la version v${numero} de « ${vue.nom} »${noteVersion ? ` : ${noteVersion}` : "."}`,
    link: await lienDocumentsEtudiant(enc.studentId),
    dedupeKey: `doc-version:${vue.id}:v${numero}`,
  });

  return vue;
}

export async function modifierStatutDocument(
  teacherId: string,
  documentId: string,
  statut: string,
): Promise<EncadrementDocumentView> {
  if (statut !== "a_relire" && statut !== "commente" && statut !== "valide") {
    throw new ErreurApi(422, "VALIDATION", "Statut de document invalide.");
  }
  const doc = await documentAutorise(teacherId, documentId);
  const role = roleEncadrement(teacherId, doc.dossier.encadrement);
  if (!role) throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à cet espace.");
  if (statut === "valide") {
    const caps = capacitesEncadrement(role);
    if (!peut(caps, "encadrement.valider_document", { role })) {
      throw new ErreurApi(403, "ACCES_REFUSE", "La validation d'un document est réservée au directeur de thèse.");
    }
  }
  const updated = await db.encadrementDocument.update({
    where: { id: documentId },
    data: { statut, updatedAt: new Date() },
    include: INCLUDE_DOC,
  });
  const vue = documentView(updated as DocBrut);
  if (statut === "valide") {
    await db.auditEncadrement.create({
      data: { cible: "document", cibleId: documentId, action: "valider", acteurId: teacherId, acteurRole: role === "directeur" ? "directeur" : "co_encadrant" },
    });
  }
  await createNotification({
    studentId: doc.dossier.encadrement.studentId,
    type: "DOCUMENT",
    title: `Document ${statutDocumentLabel(statut).toLowerCase()} — ${vue.nom}`,
    body: `Le document « ${vue.nom} » (v${vue.version_courante}) est maintenant : ${statutDocumentLabel(statut)}.`,
    link: await lienDocumentsEtudiant(doc.dossier.encadrement.studentId),
  });
  return vue;
}

export async function ajouterCommentaire(
  teacherId: string,
  documentId: string,
  texteBrut: string,
): Promise<EncadrementDocumentView> {
  const texte = texteBrut.trim();
  if (!texte) throw new ErreurApi(422, "VALIDATION", "Le commentaire est obligatoire.", { champs: { texte: "Le commentaire est obligatoire." } });
  if (texte.length > COMMENTAIRE_MAX) {
    throw new ErreurApi(422, "VALIDATION", `Le commentaire ne doit pas dépasser ${COMMENTAIRE_MAX} caractères.`);
  }
  const doc = await documentAutorise(teacherId, documentId);
  const teacher = await db.teacher.findUnique({ where: { id: teacherId }, select: { firstName: true, lastName: true } });
  const maintenant = new Date();
  await db.encadrementDocumentCommentaire.create({
    data: {
      documentId,
      auteur: teacher ? `${teacher.firstName} ${teacher.lastName}` : "Enseignant",
      auteurRole: "enseignant",
      texte,
      createdAt: maintenant,
    },
  });
  await db.encadrementDocument.update({
    where: { id: documentId },
    data: {
      statut: doc.statut === "a_relire" ? "commente" : doc.statut,
      updatedAt: maintenant,
    },
  });
  const complet = await db.encadrementDocument.findUnique({ where: { id: documentId }, include: INCLUDE_DOC });
  const vue = documentView(complet as DocBrut);
  await createNotification({
    studentId: doc.dossier.encadrement.studentId,
    type: "DOCUMENT",
    title: `Document commenté — ${vue.nom}`,
    body: `Un commentaire de relecture a été ajouté sur « ${vue.nom} » (v${vue.version_courante}) : ${texte.slice(0, 120)}`,
    link: await lienDocumentsEtudiant(doc.dossier.encadrement.studentId),
  });
  return vue;
}


/**
 * Pièce jointe de messagerie préparée depuis la version courante d'un document
 * d'encadrement (réponse de l'enseignant au doctorant). La copie porte un
 * identifiant déterministe : une seule pièce par document et par version.
 * Retourne null si le contenu est absent, trop volumineux ou d'un format refusé
 * en pièce jointe de messagerie.
 */
export async function pieceJointeDocument(teacherId: string, documentId: string): Promise<PieceJointeView | null> {
  const doc = await documentAutorise(teacherId, documentId);
  const version = await db.encadrementDocumentVersion.findUnique({
    where: { documentId_numero: { documentId, numero: doc.currentVersion } },
  });
  if (!version || !version.content || version.content.length === 0) return null;
  const content = Buffer.from(version.content);
  if (content.length > MESSAGE_FICHIER_MAX_BYTES) return null;
  if (!fichierAccepte(version.nomFichier)) return null;
  const id = `doc-enc-${documentId}-v${version.numero}`;
  const existant = await db.fichierMessage.findUnique({ where: { id } });
  const fiche = existant ?? (await db.fichierMessage.create({
    data: {
      id,
      nom: version.nomFichier.slice(0, 180),
      type: version.type || typeLisible(version.nomFichier),
      taille: content.length,
      version: `v${version.numero}`,
      content,
      uploadedPar: `enseignant:${teacherId}`,
    },
  }));
  return { id: fiche.id, nom: fiche.nom, type: fiche.type, taille: fiche.taille, version: fiche.version };
}

export async function getVersionFichier(
  teacherId: string,
  documentId: string,
  numero: number,
): Promise<{ nomFichier: string; type: string; content: Buffer | null }> {
  await documentAutorise(teacherId, documentId);
  const version = await db.encadrementDocumentVersion.findUnique({
    where: { documentId_numero: { documentId, numero } },
  });
  if (!version) throw new ErreurApi(404, "VERSION_INTROUVABLE", "Cette version n'existe plus.");
  return { nomFichier: version.nomFichier, type: version.type, content: version.content ? Buffer.from(version.content) : null };
}

export async function getDocumentDetail(
  teacherId: string,
  documentId: string,
): Promise<EncadrementDocumentView> {
  await documentAutorise(teacherId, documentId);
  const doc = await db.encadrementDocument.findUnique({ where: { id: documentId }, include: INCLUDE_DOC });
  if (!doc) throw new ErreurApi(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe plus.");
  return documentView(doc as DocBrut);
}

// ---------------------------------------------------------------------------
// Espace doctorant / encadré : lecture et dépôt de versions (sans validation)
// ---------------------------------------------------------------------------

const EXTENSIONS_DOCUMENT = ["pdf", "docx", "xlsx", "pptx", "png", "jpg", "jpeg"];

/** Type réel du fichier (extension autorisée + signature binaire), ou null si refusé. */
export function typeFichierDocument(nom: string, bytes: Uint8Array | Buffer): string | null {
  const ext = nom.includes(".") ? nom.split(".").pop()?.toLowerCase() ?? "" : "";
  if (!EXTENSIONS_DOCUMENT.includes(ext)) return null;
  const tete = Array.from(bytes.slice(0, 8));
  const estPdf = tete.length >= 4 && tete[0] === 0x25 && tete[1] === 0x50 && tete[2] === 0x44 && tete[3] === 0x46;
  const estPng = tete.length >= 4 && tete[0] === 0x89 && tete[1] === 0x50 && tete[2] === 0x4e && tete[3] === 0x47;
  const estJpg = tete.length >= 3 && tete[0] === 0xff && tete[1] === 0xd8 && tete[2] === 0xff;
  const estZip = tete.length >= 4 && tete[0] === 0x50 && tete[1] === 0x4b && tete[2] === 0x03 && tete[3] === 0x04;
  if (ext === "pdf") return estPdf ? "PDF" : null;
  if (ext === "png") return estPng ? "PNG" : null;
  if (ext === "jpg" || ext === "jpeg") return estJpg ? "JPEG" : null;
  // docx / xlsx / pptx sont des archives ZIP OOXML.
  return estZip ? ext.toUpperCase() : null;
}

export type DossierTheseEtudiantView = { id: string; nom: string; documents: EncadrementDocumentView[] };

export async function getDocumentsEtudiant(
  studentId: string,
): Promise<{ encadrementId: string; dossiers: DossierTheseEtudiantView[] } | null> {
  const enc = await db.encadrement.findFirst({
    where: { studentId },
    include: {
      dossiers: {
        orderBy: [{ createdAt: "asc" }, { nom: "asc" }],
        include: { documents: { include: INCLUDE_DOC, orderBy: { updatedAt: "desc" } } },
      },
    },
  });
  if (!enc) return null;
  return {
    encadrementId: enc.id,
    dossiers: enc.dossiers.map((d) => ({
      id: d.id,
      nom: d.nom,
      documents: d.documents.map((doc) => documentView(doc as DocBrut)),
    })),
  };
}

async function documentEtudiant(studentId: string, documentId: string) {
  const doc = await db.encadrementDocument.findUnique({
    where: { id: documentId },
    include: { dossier: { include: { encadrement: true } } },
  });
  if (!doc || doc.dossier.encadrement.studentId !== studentId) {
    throw new ErreurApi(404, "DOCUMENT_INTROUVABLE", "Ce document n'existe plus.");
  }
  return doc;
}

async function lireFichierValide(file: File): Promise<{ content: Buffer; type: string }> {
  if (!file || file.size <= 0) throw new ErreurApi(422, "FICHIER_VIDE", "Choisissez un fichier à déposer.");
  if (file.size > TAILLE_MAX_DOCUMENT) {
    throw new ErreurApi(413, "FICHIER_TROP_VOLUMINEUX", "Le fichier dépasse 50 Mo.");
  }
  const content = Buffer.from(await file.arrayBuffer());
  const type = typeFichierDocument(file.name, content);
  if (!type) {
    throw new ErreurApi(422, "TYPE_REFUSE", "Format non autorisé. Utilisez PDF, DOCX, XLSX, PPTX, PNG ou JPG.");
  }
  return { content, type };
}

function nomEtudiant(s: { firstName: string; lastName: string }): string {
  return `${s.firstName} ${s.lastName}`.trim();
}

/** Lien vers les documents de la thèse pour un doctorant, sinon Documents. */
async function lienDocumentsEtudiant(studentId: string): Promise<string> {
  const etu = await db.student.findUnique({ where: { id: studentId }, select: { level: true } });
  return etu && /^doctorat/i.test(etu.level.trim()) ? "/ma-these/documents" : "/documents";
}

export async function deposerVersionEtudiant(
  student: { id: string; firstName: string; lastName: string },
  documentId: string,
  input: { file: File; noteVersion?: string },
): Promise<EncadrementDocumentView> {
  const doc = await documentEtudiant(student.id, documentId);
  const { content, type } = await lireFichierValide(input.file);
  const noteVersion = (input.noteVersion ?? "").trim().slice(0, 300) || null;
  const maintenant = new Date();
  const numero = doc.currentVersion + 1;
  const contentDb = new Uint8Array(content);
  await db.$transaction([
    db.encadrementDocument.update({
      where: { id: doc.id },
      data: { currentVersion: numero, statut: "a_relire", noteVersion: noteVersion ?? doc.noteVersion, updatedAt: maintenant },
    }),
    db.encadrementDocumentVersion.create({
      data: {
        documentId: doc.id,
        numero,
        nomFichier: input.file.name.slice(0, 180),
        type,
        taille: input.file.size,
        noteVersion,
        content: contentDb,
        deposePar: "encadre",
        deposeParId: student.id,
        createdAt: maintenant,
      },
    }),
    db.auditEncadrement.create({
      data: {
        cible: "document",
        cibleId: doc.id,
        action: "deposer_version",
        acteurId: student.id,
        acteurRole: "encadre",
        details: `v${numero}`,
      },
    }),
  ]);
  const complet = await db.encadrementDocument.findUnique({ where: { id: doc.id }, include: INCLUDE_DOC });
  const vue = documentView(complet as DocBrut);
  await createTeacherNotification({
    teacherId: doc.dossier.encadrement.teacherId,
    type: "DOCUMENT",
    title: `Document déposé — ${vue.nom}`,
    body: `${nomEtudiant(student)} a déposé la version v${numero} de « ${vue.nom} »${noteVersion ? ` : ${noteVersion}` : "."}`,
    link: `/enseignant/encadres/${doc.dossier.encadrementId}/documents`,
    dedupeKey: `doc-version-etu:${vue.id}:v${numero}`,
  });
  return vue;
}

export async function creerDocumentEtudiant(
  student: { id: string; firstName: string; lastName: string },
  dossierId: string,
  input: { nom: string; file: File; noteVersion?: string },
): Promise<EncadrementDocumentView> {
  const dossier = await db.encadrementDossier.findUnique({ where: { id: dossierId }, include: { encadrement: true } });
  if (!dossier || dossier.encadrement.studentId !== student.id) {
    throw new ErreurApi(404, "DOSSIER_INTROUVABLE", "Ce dossier n'existe plus.");
  }
  const { content, type } = await lireFichierValide(input.file);
  const nom = input.nom.trim().slice(0, 180) || input.file.name.slice(0, 180);
  const noteVersion = (input.noteVersion ?? "").trim().slice(0, 300) || null;
  const maintenant = new Date();
  const cree = await db.encadrementDocument.create({
    data: {
      dossierId,
      nom,
      type,
      statut: "a_relire",
      noteVersion,
      currentVersion: 1,
      createdById: student.id,
      createdAt: maintenant,
      updatedAt: maintenant,
      versions: {
        create: {
          numero: 1,
          nomFichier: input.file.name.slice(0, 180),
          type,
          taille: input.file.size,
          noteVersion,
          content: new Uint8Array(content),
          deposePar: "encadre",
          deposeParId: student.id,
          createdAt: maintenant,
        },
      },
    },
    include: INCLUDE_DOC,
  });
  await db.auditEncadrement.create({
    data: { cible: "document", cibleId: cree.id, action: "deposer_version", acteurId: student.id, acteurRole: "encadre", details: "v1" },
  });
  await createTeacherNotification({
    teacherId: dossier.encadrement.teacherId,
    type: "DOCUMENT",
    title: `Document déposé — ${cree.nom}`,
    body: `${nomEtudiant(student)} a déposé « ${cree.nom} » dans le dossier « ${dossier.nom} ».`,
    link: `/enseignant/encadres/${dossier.encadrementId}/documents`,
    dedupeKey: `doc-cree-etu:${cree.id}`,
  });
  return documentView(cree as unknown as DocBrut);
}

export async function getVersionFichierEtudiant(
  studentId: string,
  documentId: string,
  numero: number,
): Promise<{ nomFichier: string; type: string; content: Buffer | null }> {
  await documentEtudiant(studentId, documentId);
  const version = await db.encadrementDocumentVersion.findUnique({
    where: { documentId_numero: { documentId, numero } },
  });
  if (!version) throw new ErreurApi(404, "VERSION_INTROUVABLE", "Cette version n'existe plus.");
  return { nomFichier: version.nomFichier, type: version.type, content: version.content ? Buffer.from(version.content) : null };
}

/** Version courante d'un document de la thèse, pour le téléchargement. */
export async function getVersionCouranteFichierEtudiant(
  studentId: string,
  documentId: string,
): Promise<{ nomFichier: string; type: string; content: Buffer | null }> {
  const doc = await documentEtudiant(studentId, documentId);
  return getVersionFichierEtudiant(studentId, documentId, doc.currentVersion);
}

// ---------------------------------------------------------------------------
// Espace doctorant : même espace documents que le support de cours
// ---------------------------------------------------------------------------

export async function getDocumentsViewEtudiant(
  studentId: string,
  dossierId?: string | null,
): Promise<EncadrementDocumentsView | null> {
  const enc = await db.encadrement.findFirst({
    where: { studentId },
    include: { student: { select: { id: true, firstName: true, lastName: true, studentNumber: true } } },
  });
  if (!enc) return null;

  const dossiers = await db.encadrementDossier.findMany({
    where: { encadrementId: enc.id },
    include: { documents: { include: INCLUDE_DOC, orderBy: { updatedAt: "desc" } } },
    orderBy: [{ createdAt: "asc" }, { nom: "asc" }],
  });
  const choisi = dossierId ? dossiers.find((d) => d.id === dossierId) ?? null : null;
  return {
    encadrement: {
      id: enc.id,
      encadre: {
        id: enc.student.id,
        matricule: enc.student.studentNumber,
        nom: enc.student.lastName,
        prenom: enc.student.firstName,
        initiales: initialesDe(enc.student.firstName, enc.student.lastName),
      },
      niveau: enc.niveau,
      annee: enc.annee,
    },
    dossiers: dossiers.map((d) => ({
      id: d.id,
      nom: d.nom,
      owned: d.createdById === studentId,
      nombre_documents: d.documents.length,
      documents: d.documents.map((doc) => ({
        ...documentView(doc as DocBrut),
        owned: doc.createdById === studentId,
      })),
    })),
    dossier_courant: choisi?.id ?? null,
    dossier_manquant: Boolean(dossierId) && choisi === null,
  };
}

async function dossierEtudiant(studentId: string, dossierId: string) {
  const dossier = await db.encadrementDossier.findUnique({
    where: { id: dossierId },
    include: { encadrement: { select: { studentId: true } } },
  });
  if (!dossier || dossier.encadrement.studentId !== studentId) {
    throw new ErreurApi(404, "DOSSIER_INTROUVABLE", "Ce dossier n'existe plus.");
  }
  return dossier;
}

async function verifierProprietaireDossier(studentId: string, dossierId: string) {
  const dossier = await dossierEtudiant(studentId, dossierId);
  if (dossier.createdById !== studentId) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Seul le créateur du dossier peut le modifier.");
  }
  return dossier;
}

export async function creerDossierEtudiant(studentId: string, nomBrut: string): Promise<{ id: string; nom: string }> {
  const enc = await db.encadrement.findFirst({ where: { studentId }, select: { id: true } });
  if (!enc) throw new ErreurApi(404, "ENCADREMENT_INTROUVABLE", "Aucune thèse n'est associée à ce compte.");
  const validation = validateSupportName(nomBrut, "FOLDER");
  if (!validation.ok) throw new ErreurApi(422, "VALIDATION", validation.error, { champs: { nom: validation.error } });
  const existants = await db.encadrementDossier.findMany({
    where: { encadrementId: enc.id },
    select: { nom: true },
  });
  if (existants.some((d) => normaliserNom(d.nom) === normaliserNom(validation.name))) {
    const message = `Un dossier « ${validation.name} » existe déjà.`;
    throw new ErreurApi(409, "DOUBLON", message, { champs: { nom: message } });
  }
  const cree = await db.encadrementDossier.create({
    data: { encadrementId: enc.id, nom: validation.name, createdById: studentId },
  });
  return { id: cree.id, nom: cree.nom };
}

export async function renommerDossierEtudiant(
  studentId: string,
  dossierId: string,
  nomBrut: string,
): Promise<{ id: string; nom: string }> {
  const dossier = await verifierProprietaireDossier(studentId, dossierId);
  const validation = validateSupportName(nomBrut, "FOLDER");
  if (!validation.ok) throw new ErreurApi(422, "VALIDATION", validation.error, { champs: { nom: validation.error } });
  const autres = await db.encadrementDossier.findMany({
    where: { encadrementId: dossier.encadrementId, id: { not: dossier.id } },
    select: { nom: true },
  });
  if (autres.some((d) => normaliserNom(d.nom) === normaliserNom(validation.name))) {
    const message = `Un dossier « ${validation.name} » existe déjà.`;
    throw new ErreurApi(409, "DOUBLON", message, { champs: { nom: message } });
  }
  const misAJour = await db.encadrementDossier.update({
    where: { id: dossier.id },
    data: { nom: validation.name },
  });
  return { id: misAJour.id, nom: misAJour.nom };
}

export async function supprimerDossierEtudiant(studentId: string, dossierId: string): Promise<{ id: string }> {
  const dossier = await verifierProprietaireDossier(studentId, dossierId);
  await db.encadrementDossier.delete({ where: { id: dossier.id } });
  return { id: dossier.id };
}

export async function renommerDocumentEtudiant(
  studentId: string,
  documentId: string,
  nomBrut: string,
): Promise<EncadrementDocumentView> {
  const doc = await documentEtudiant(studentId, documentId);
  if (doc.createdById !== studentId) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Seul le créateur du document peut le renommer.");
  }
  const validation = validateSupportName(nomBrut, "FILE");
  if (!validation.ok) throw new ErreurApi(422, "VALIDATION", validation.error, { champs: { nom: validation.error } });
  const autres = await db.encadrementDocument.findMany({
    where: { dossierId: doc.dossierId, id: { not: doc.id } },
    select: { nom: true },
  });
  if (autres.some((d) => normaliserNom(d.nom) === normaliserNom(validation.name))) {
    const message = duplicateNameMessage("FILE", validation.name);
    throw new ErreurApi(409, "DOUBLON", message, { champs: { nom: message } });
  }
  const misAJour = await db.encadrementDocument.update({
    where: { id: doc.id },
    data: { nom: validation.name },
    include: INCLUDE_DOC,
  });
  return { ...documentView(misAJour as DocBrut), owned: true };
}

export async function supprimerDocumentEtudiant(studentId: string, documentId: string): Promise<{ id: string }> {
  const doc = await documentEtudiant(studentId, documentId);
  if (doc.createdById !== studentId) {
    throw new ErreurApi(403, "ACCES_REFUSE", "Seul le créateur du document peut le supprimer.");
  }
  await db.encadrementDocument.delete({ where: { id: doc.id } });
  return { id: doc.id };
}
