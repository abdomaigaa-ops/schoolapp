/**
 * Modèle de document partagé par le serveur et l'écran Documents.
 * Ce module est PUR : aucun import de base de données, aucune génération de PDF.
 */

export const DOCUMENT_TYPES = [
  "ATTESTATION_INSCRIPTION",
  "ATTESTATION_SCOLARITE",
  "ATTESTATION_REUSSITE",
  "RELEVE_NOTES",
  "CONVENTION_STAGE",
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  ATTESTATION_INSCRIPTION: "Attestation d'inscription",
  ATTESTATION_SCOLARITE: "Attestation de scolarité",
  ATTESTATION_REUSSITE: "Attestation de réussite",
  RELEVE_NOTES: "Relevé de notes",
  CONVENTION_STAGE: "Convention de stage",
};

/** Enregistrement lu en base (les dates peuvent arriver en Date ou en chaîne). */
export type DocumentSource = {
  id: string;
  reference: string | null;
  type: string;
  academicYear: string | null;
  scope: string | null;
  semesterCode: string | null;
  stageStart: Date | string | null;
  stageEnd: Date | string | null;
  status: string;
  reason: string | null;
  serialNumber: string | null;
  createdAt: Date | string;
  processedAt: Date | string | null;
  deliveredAt: Date | string | null;
};

export type DocumentStatus = "EN_ATTENTE" | "DELIVRE" | "REFUSE";

/** Ligne prête à afficher (transportée telle quelle vers le client). */
export type DocumentRow = {
  id: string;
  ref: string;
  name: string;
  detail: string;
  referenceLine: string;
  motif: string | null;
  status: DocumentStatus;
  /** « Délivré » · « Refusé » · « En attente ». */
  statusLabel: string;
  dateShort: string;
  dateLegend: string;
  canDownload: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** « 28/11/26 » — date courte, stable en UTC. */
export function shortDate(value: Date | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear()).slice(2)}`;
}

/** « 14/12/2026 » */
export function longDate(value: Date | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** Numéro de semestre : « S3 » → « 3 ». */
export function semesterNumber(code: string | null | undefined): string {
  return (code ?? "").replace(/^S/i, "").trim();
}

/**
 * Texte de détail affiché sous le nom du document.
 * Relevé semestre → « 2026/2027 • Semestre 3 »
 * Relevé année entière → « Année entière 2024/2025 »
 * Attestations → « 2026/2027 »
 * Convention → « Stage du 01/07 au 31/08/2026 » (année de fin une seule fois)
 *              sinon « Date : 14/12/2026 »
 * Autre → l'année si elle existe, sinon rien.
 */
export function documentDetail(
  doc: Pick<DocumentSource, "type" | "academicYear" | "scope" | "semesterCode" | "stageStart" | "stageEnd">,
  demandeLe?: Date | string | null,
): string {
  const year = doc.academicYear ?? "";

  if (doc.type === "RELEVE_NOTES") {
    if (doc.scope === "ANNEE") return year ? `Année entière ${year}` : "Année entière";
    const n = semesterNumber(doc.semesterCode);
    if (year && n) return `${year} • Semestre ${n}`;
    return year || (n ? `Semestre ${n}` : "");
  }

  if (doc.type === "CONVENTION_STAGE") {
    const start = toDate(doc.stageStart);
    const end = toDate(doc.stageEnd);
    if (start && end) {
      const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
      const from = sameYear
        ? `${pad(start.getUTCDate())}/${pad(start.getUTCMonth() + 1)}`
        : longDate(start);
      return `Stage du ${from} au ${longDate(end)}`;
    }
    const ref = toDate(demandeLe);
    return ref ? `Date : ${longDate(ref)}` : "";
  }

  // Attestations : seulement l'année académique.
  return year;
}

/** Nom lisible et ASCII du fichier téléchargé. */
export function pdfFilename(doc: DocumentSource): string {
  const base: Record<string, string> = {
    RELEVE_NOTES: "Releve-de-notes",
    ATTESTATION_INSCRIPTION: "Attestation-d-inscription",
    ATTESTATION_SCOLARITE: "Attestation-de-scolarite",
    ATTESTATION_REUSSITE: "Attestation-de-reussite",
    CONVENTION_STAGE: "Convention-de-stage",
  };
  const slug = base[doc.type] ?? "Document";
  const parts = [slug];
  if (doc.type === "RELEVE_NOTES") {
    if (doc.scope === "ANNEE") parts.push("Annee-entiere");
    const n = semesterNumber(doc.semesterCode);
    if (doc.scope !== "ANNEE" && n) parts.push(`S${n}`);
  }
  if (doc.academicYear) parts.push(doc.academicYear.replace("/", "-"));
  parts.push(doc.reference ?? "DOC");
  const name = parts.join("_").replace(/[^A-Za-z0-9_\-.]+/g, "-");
  return `${name}.pdf`;
}

/** Traduit un enregistrement en ligne d'écran. */
export function toDocumentRow(doc: DocumentSource): DocumentRow {
  const delivered = doc.status === "DISPONIBLE" || doc.status === "DELIVRE";
  const refused = doc.status === "REFUSEE" || doc.status === "REFUSE";
  const ref = doc.reference ?? `DOC-${doc.id.slice(-3).toUpperCase()}`;
  const detail = documentDetail(doc, doc.createdAt);
  const shown = delivered
    ? toDate(doc.deliveredAt) ?? toDate(doc.processedAt) ?? toDate(doc.createdAt)
    : toDate(doc.createdAt);

  return {
    id: doc.id,
    ref,
    name: DOCUMENT_TYPE_LABELS[doc.type] ?? doc.type,
    detail,
    // Ligne 3 du mobile : le numéro officiel s'il existe, sinon la référence.
    referenceLine: delivered && doc.serialNumber ? `N° ${doc.serialNumber}` : ref,
    motif: refused ? (doc.reason?.trim() || "Demande refusée par la scolarité.") : null,
    status: delivered ? "DELIVRE" : refused ? "REFUSE" : "EN_ATTENTE",
    statusLabel: delivered ? "Délivré" : refused ? "Refusé" : "En attente",
    dateShort: shortDate(shown),
    dateLegend: delivered ? "délivré le" : "demandé",
    canDownload: delivered,
  };
}
