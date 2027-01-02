import "server-only";
import { getDemandesDocumentEtudiant } from "@/features/documents/server/document-service";
import { getDocumentsView, getDocumentsViewEtudiant } from "@/features/encadrement/server/documents-service";
import {
  getSupportCourseFilesForDoctorant,
  getSupportCourseFilesForStudent,
  getSupportCourseFilesForTeacher,
  type SupportCourseFileRef,
} from "@/features/support-cours/server/support-service";
import { piecesJointesDuMessageDeFichier } from "@/features/encadrement/server/mail-service";
import type { Acteur } from "@/features/encadrement/server/actor";
import { toDocumentRow } from "@/lib/documents";
import { kindDeNom, typeLabelDeNom, type LecteurDocument } from "../domain/lecteur";

export type LectureDocuments = {
  documents: LecteurDocument[];
  actifId: string;
  /** Fil de messagerie d'origine (retour), null pour un document officiel. */
  conversationId: string | null;
};

function documentDepuisPiece(piece: { id: string; nom: string; type: string; taille: number }): LecteurDocument {
  // Les pièces jointes restent servies par la route existante, sans copie.
  const url = `/api/v1/fichiers/${encodeURIComponent(piece.id)}/contenu`;
  return {
    id: piece.id,
    nom: piece.nom,
    kind: kindDeNom(piece.nom),
    typeLabel: typeLabelDeNom(piece.nom),
    taille: piece.taille,
    url,
    downloadUrl: url,
    convertUrl: null,
  };
}

/**
 * Contexte de lecture d'une pièce jointe de messagerie : toutes les pièces
 * jointes du même message (barre latérale « Pièces jointes (N) »).
 * Lève ErreurApi 404 si le fichier est inconnu, 403 s'il appartient à un autre fil.
 */
export async function lecteurPiecesJointesMessage(
  acteur: Pick<Acteur, "role" | "id">,
  fichierId: string,
): Promise<LectureDocuments> {
  const ctx = await piecesJointesDuMessageDeFichier(acteur, fichierId);
  return {
    documents: ctx.pieces.map(documentDepuisPiece),
    actifId: fichierId,
    conversationId: ctx.conversationId,
  };
}

/**
 * Contexte de lecture des documents officiels de l'étudiant : les demandes
 * délivrées et téléchargeables, servies par la route existante
 * /api/documents/[id]/pdf (copie locale, contrôle d'accès dans la route).
 * Retourne null si l'identifiant n'est pas un document téléchargeable de cet étudiant.
 */
export async function lecteurDocumentsOfficielsEtudiant(
  studentId: string,
  actifId: string,
): Promise<LectureDocuments | null> {
  const rows = (await getDemandesDocumentEtudiant(studentId)).map(toDocumentRow).filter((r) => r.canDownload);
  const documents: LecteurDocument[] = rows.map((r) => {
    const url = `/api/documents/${encodeURIComponent(r.id)}/pdf`;
    return {
      id: r.id,
      nom: r.detail ? `${r.name} — ${r.detail}` : r.name,
      kind: "pdf" as const,
      typeLabel: "PDF",
      taille: 0,
      url,
      downloadUrl: url,
      convertUrl: null,
    };
  });
  if (!documents.some((d) => d.id === actifId)) return null;
  return { documents, actifId, conversationId: null };
}

type DocumentEncadrementBrut = {
  id: string;
  nom: string;
  version_courante: number;
  versions: { numero: number; nom_fichier: string; taille: number }[];
};

function documentDepuisEncadrement(
  doc: DocumentEncadrementBrut,
  urlDe: (doc: DocumentEncadrementBrut, numero: number) => string,
  versionForcee?: number | null,
): LecteurDocument {
  const version =
    (versionForcee != null ? doc.versions.find((v) => v.numero === versionForcee) : undefined) ??
    doc.versions.find((v) => v.numero === doc.version_courante) ??
    doc.versions[0];
  const nom = version?.nom_fichier || doc.nom || "Document";
  const url = urlDe(doc, version?.numero ?? doc.version_courante);
  return {
    id: doc.id,
    nom,
    kind: kindDeNom(nom),
    typeLabel: typeLabelDeNom(nom),
    taille: version?.taille ?? 0,
    url,
    downloadUrl: url,
    convertUrl: null,
  };
}

function trouverDocument<T extends { id: string }>(
  dossiers: { id: string; documents: T[] }[],
  docId: string,
): { dossier: { id: string; documents: T[] }; document: T } | null {
  for (const dossier of dossiers) {
    const document = dossier.documents.find((d) => d.id === docId);
    if (document) return { dossier, document };
  }
  return null;
}

/**
 * Contexte de lecture d'un document d'encadrement côté enseignant.
 * Panneau latéral : les documents du même dossier, chacun à sa version courante,
 * servis par la route existante /api/v1/documents/[docId]/versions/[n]/fichier.
 * Retourne null si l'encadrement ou le document n'est pas accessible.
 */
export async function lecteurDocumentsEncadrementEnseignant(
  teacherId: string,
  encadrementId: string,
  docId: string,
  versionNumero?: number | null,
): Promise<LectureDocuments | null> {
  const view = await getDocumentsView(teacherId, encadrementId, null);
  if (!view) return null;
  const trouve = trouverDocument(view.dossiers, docId);
  if (!trouve) return null;
  const urlDe = (doc: DocumentEncadrementBrut, numero: number) =>
    `/api/v1/documents/${encodeURIComponent(doc.id)}/versions/${numero}/fichier`;
  const documents = trouve.dossier.documents.map((doc) =>
    documentDepuisEncadrement(doc, urlDe, doc.id === docId ? versionNumero : null),
  );
  return { documents, actifId: docId, conversationId: null };
}

/**
 * Contexte de lecture d'un document de thèse côté doctorant.
 * Panneau latéral : tous ses documents, servis par la route existante
 * /api/doctorant/encadrement/documents/[docId]/fichier (version courante).
 * Retourne null si le document n'appartient pas à ce doctorant.
 */
export async function lecteurDocumentsEncadrementEtudiant(
  studentId: string,
  docId: string,
): Promise<LectureDocuments | null> {
  const view = await getDocumentsViewEtudiant(studentId, null);
  if (!view) return null;
  if (!trouverDocument(view.dossiers, docId)) return null;
  const urlDe = (doc: DocumentEncadrementBrut) =>
    `/api/doctorant/encadrement/documents/${encodeURIComponent(doc.id)}/fichier`;
  const documents = view.dossiers.flatMap((d) => d.documents.map((doc) => documentDepuisEncadrement(doc, urlDe)));
  return { documents, actifId: docId, conversationId: null };
}

function documentDepuisSupport(fichier: SupportCourseFileRef, apiBase: string): LecteurDocument {
  const url = `${apiBase}/fichiers/${encodeURIComponent(fichier.id)}/download`;
  return {
    id: fichier.id,
    nom: fichier.name,
    kind: kindDeNom(fichier.name),
    typeLabel: typeLabelDeNom(fichier.name),
    taille: fichier.sizeBytes ?? 0,
    url,
    downloadUrl: url,
    convertUrl: null,
  };
}

function lectureSupport(
  fichiers: SupportCourseFileRef[] | null,
  fileId: string,
  apiBase: string,
): LectureDocuments | null {
  if (!fichiers || !fichiers.some((f) => f.id === fileId)) return null;
  return {
    documents: fichiers.map((f) => documentDepuisSupport(f, apiBase)),
    actifId: fileId,
    conversationId: null,
  };
}

/**
 * Contexte de lecture d'un fichier de support de cours côté enseignant.
 * Panneau latéral : tous les fichiers de la matière, servis par la route
 * de téléchargement existante (lue par fetch, jamais ouverte dans l'onglet).
 * Retourne null si la matière ou le fichier n'est pas accessible.
 */
export async function lecteurFichiersSupportEnseignant(
  teacherId: string,
  courseId: string,
  fileId: string,
): Promise<LectureDocuments | null> {
  const fichiers = await getSupportCourseFilesForTeacher(teacherId, courseId);
  return lectureSupport(fichiers, fileId, "/api/enseignant/support-de-cours");
}

/** Contexte de lecture d'un fichier de support de cours côté étudiant. */
export async function lecteurFichiersSupportEtudiant(
  studentId: string,
  courseId: string,
  fileId: string,
): Promise<LectureDocuments | null> {
  const fichiers = await getSupportCourseFilesForStudent(studentId, courseId);
  return lectureSupport(fichiers, fileId, "/api/etudiant/support-de-cours");
}

/** Contexte de lecture d'un fichier de support de cours côté doctorant. */
export async function lecteurFichiersSupportDoctorant(
  studentId: string,
  courseId: string,
  fileId: string,
): Promise<LectureDocuments | null> {
  const fichiers = await getSupportCourseFilesForDoctorant(studentId, courseId);
  return lectureSupport(fichiers, fileId, "/api/doctorant/support-de-cours");
}
