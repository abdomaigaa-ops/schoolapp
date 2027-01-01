import "server-only";
import { getDemandesDocumentEtudiant } from "@/features/documents/server/document-service";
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
