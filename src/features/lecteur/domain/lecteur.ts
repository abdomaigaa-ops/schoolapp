/**
 * Domaine pur du lecteur de documents intégré (fenêtre de lecture dans le
 * navigateur, sans bibliothèque de conversion ni accès base).
 *
 * Sources de fichiers : pièces jointes de messagerie, documents officiels de
 * l'étudiant (copie locale), servis par les routes existantes.
 */

export type KindLecteur = "pdf" | "image" | "office" | "text" | "other";

export type LecteurDocument = {
  id: string;
  nom: string;
  kind: KindLecteur;
  /** Libellé court affiché à l'utilisateur : PDF, Word, Image, Texte… */
  typeLabel: string;
  taille: number;
  /** Contenu lu par le lecteur (fetch même origine). */
  url: string;
  /** Téléchargement du fichier d'origine. */
  downloadUrl: string;
  /**
   * PDF converti côté serveur pour les formats bureautiques.
   * Null tant que la capacité de conversion n'est pas fournie par le central :
   * le lecteur affiche alors une carte de téléchargement, jamais un rendu
   * approximatif.
   */
  convertUrl?: string | null;
};

const IMAGES = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "heic", "heif"]);
const BUREAUTIQUE = new Set([
  "doc", "docx", "odt", "rtf",
  "xls", "xlsx", "ods",
  "ppt", "pptx", "odp",
]);
const TEXTES = new Set(["txt", "csv", "tsv", "md", "markdown", "log", "json", "xml", "yaml", "yml"]);

export function extensionDe(nom: string): string {
  const i = nom.lastIndexOf(".");
  return i >= 0 ? nom.slice(i + 1).toLowerCase() : "";
}

export function kindDeNom(nom: string): KindLecteur {
  const ext = extensionDe(nom);
  if (ext === "pdf") return "pdf";
  if (IMAGES.has(ext)) return "image";
  if (BUREAUTIQUE.has(ext)) return "office";
  if (TEXTES.has(ext)) return "text";
  return "other";
}

const LIBELLES: Record<string, string> = {
  pdf: "PDF",
  doc: "Word", docx: "Word", odt: "Word", rtf: "Word",
  xls: "Excel", xlsx: "Excel", ods: "Excel",
  ppt: "PowerPoint", pptx: "PowerPoint", odp: "PowerPoint",
  png: "Image", jpg: "Image", jpeg: "Image", webp: "Image", gif: "Image",
  bmp: "Image", avif: "Image", heic: "Image", heif: "Image",
  txt: "Texte", md: "Markdown", markdown: "Markdown", log: "Texte",
  csv: "CSV", tsv: "CSV",
  json: "JSON", xml: "XML", yaml: "YAML", yml: "YAML",
  zip: "Archive",
};

export function typeLabelDeNom(nom: string): string {
  const ext = extensionDe(nom);
  return LIBELLES[ext] ?? (ext ? ext.toUpperCase() : "Fichier");
}

export const LECTEUR_ZOOM_MIN = 50;
export const LECTEUR_ZOOM_MAX = 300;
export const LECTEUR_ZOOM_PAS = 25;
/** Au-delà, le PDF est rendu jusqu'à cette page et un message le signale. */
export const LECTEUR_PAGES_MAX = 200;
/** Taille maximale lue en texte (le reste reste téléchargeable). */
export const LECTEUR_TEXTE_MAX_OCTETS = 512 * 1024;
/** Taille maximale de contenu chargé dans le lecteur. */
export const LECTEUR_FICHIER_MAX_OCTETS = 50 * 1024 * 1024;

export function bornerZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 100;
  return Math.min(LECTEUR_ZOOM_MAX, Math.max(LECTEUR_ZOOM_MIN, Math.round(zoom)));
}

/** Message clair pour un échec de chargement (statut HTTP de la route existante). */
export function messageErreurLecture(status: number): string {
  if (status === 403) return "Vous n'avez pas accès à ce fichier.";
  if (status === 404) return "Ce fichier n'existe plus.";
  if (status === 410) return "Ce document a été annulé.";
  if (status === 503) return "La copie locale de ce fichier n'est pas disponible pour le moment.";
  return "Le fichier n'a pas pu être chargé. Réessayez dans un instant.";
}

/** Bandeau des formats bureautiques affichés en PDF converti. */
export function bandeauConversionPdf(typeLabel: string): string {
  return `Aperçu converti en PDF. La mise en page peut différer du fichier ${typeLabel}.`;
}

/** Sous-titre de l'en-tête téléphone : « PDF · 3 pages », « Word · affiché en PDF »… */
export function sousTitreLecteur(doc: Pick<LecteurDocument, "kind" | "typeLabel" | "convertUrl">, nbPages: number | null): string {
  if (doc.kind === "pdf") {
    if (nbPages !== null && nbPages > 0) return `${doc.typeLabel} · ${nbPages} page${nbPages > 1 ? "s" : ""}`;
    return doc.typeLabel;
  }
  if (doc.kind === "office") {
    return doc.convertUrl ? `${doc.typeLabel} · affiché en PDF` : doc.typeLabel;
  }
  return doc.typeLabel;
}
