import { analyserCode } from "@/lib/modules";
import { getFuseauActif } from "@/lib/fuseau";

export const SUPPORT_NAME_MAX_LENGTH = 60;
export const SUPPORT_UPLOAD_NAME_MAX_LENGTH = 180;
export const SUPPORT_FORBIDDEN_NAME_CHARS = /[/\\:*?"<>|]/;
export const SUPPORT_FORBIDDEN_NAME_LABEL = `/ \\ : * ? " < > |`;
export const SUPPORT_MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export const SUPPORT_VISIBLE_BY = "Tous les étudiants de la matière";
export const SUPPORT_VISIBLE_BY_LINE = "Visible par : tous les étudiants de la matière";
export const SUPPORT_HINT_TOUCH = "Touchez les trois points d'un dossier pour voir les actions.";
export const SUPPORT_HINT_DESKTOP = "Cliquez sur les trois points d'un dossier pour voir les actions.";
export const SUPPORT_FOREIGN_DELETE_MESSAGE =
  "Ce dossier contient des éléments ajoutés par d'autres enseignants.";
export const SUPPORT_ALREADY_DELETED_MESSAGE = "Cet élément a déjà été supprimé. La liste a été mise à jour.";

export type SupportItemKind = "FOLDER" | "FILE";

const ROLE_LABELS: Record<string, string> = {
  CM: "Cours magistral",
  TD: "Chargé de TD",
  TP: "Chargé de TP",
};

const ROLE_ORDER = ["CM", "TD", "TP"];

/** Libellés affichés pour une personne connectée, selon ses modalités. */
export function libellesRole(modalities: readonly string[]): string[] {
  const uniques = [...new Set(modalities.map((m) => m.trim().toUpperCase()).filter(Boolean))];
  // Les modalités inconnues ne sont pas affichées comme un rôle inventé.
  return ROLE_ORDER.filter((m) => uniques.includes(m)).map((m) => ROLE_LABELS[m]);
}

/** Code matière lisible, sans tiret : MAT3011 → « MAT 3011 », INF-303-1 → « INF 3031 ». */
export function formatCodeMatiere(code: string): string {
  const analyse = analyserCode(code);
  if (analyse.ok) {
    const { discipline, semestre, ordre, suffixe } = analyse.valeur;
    return `${discipline} ${semestre}${ordre}${suffixe ?? ""}`;
  }
  const compact = code.replace(/[-\s_]+/g, "");
  return compact.replace(/^([A-Za-z]+)(?=\d)/, "$1 ").trim();
}

export function normaliserNom(nom: string): string {
  return nom.trim().normalize("NFC").toLocaleLowerCase("fr");
}

export type NameValidation =
  | { ok: true; name: string; nameKey: string }
  | { ok: false; error: string };

function validateName(raw: unknown, maxLength: number, label: "dossier" | "fichier"): NameValidation {
  if (typeof raw !== "string") {
    return { ok: false, error: `Le nom du ${label} est obligatoire.` };
  }
  const name = raw.trim().normalize("NFC");
  if (name.length === 0) {
    return { ok: false, error: `Le nom du ${label} est obligatoire.` };
  }
  if (name.length > maxLength) {
    return { ok: false, error: `Le nom ne doit pas dépasser ${maxLength} caractères.` };
  }
  if (/[\u0000-\u001f\u007f]/.test(name)) {
    return { ok: false, error: "Le nom ne doit pas contenir de retour à la ligne." };
  }
  if (SUPPORT_FORBIDDEN_NAME_CHARS.test(name)) {
    return { ok: false, error: `Le nom ne doit pas contenir les caractères ${SUPPORT_FORBIDDEN_NAME_LABEL}.` };
  }
  return { ok: true, name, nameKey: normaliserNom(name) };
}

/** Validation d'un dossier créé ou renommé, et d'un fichier renommé : 1 à 60 caractères. */
export function validateSupportName(raw: unknown, kind: SupportItemKind): NameValidation {
  return validateName(raw, SUPPORT_NAME_MAX_LENGTH, kind === "FOLDER" ? "dossier" : "fichier");
}

/** Un fichier envoyé garde son nom d'origine (limite plus large), avec les mêmes interdits. */
export function validateUploadedFileName(raw: unknown): NameValidation {
  return validateName(raw, SUPPORT_UPLOAD_NAME_MAX_LENGTH, "fichier");
}

export function duplicateNameMessage(kind: SupportItemKind, name: string): string {
  return kind === "FOLDER"
    ? `Un dossier « ${name} » existe déjà ici.`
    : `Un fichier « ${name} » existe déjà ici.`;
}

export type SupportItemMeta = {
  id: string;
  parentId: string | null;
  kind: SupportItemKind;
  name: string;
  createdById: string;
};

export function canModifyItem(teacherId: string, item: Pick<SupportItemMeta, "createdById">): boolean {
  return item.createdById === teacherId;
}

/** Nombre d'éléments directs d'un dossier : fichiers et sous-dossiers, sans récursion. */
export function compterElementsDirects(
  items: readonly Pick<SupportItemMeta, "parentId">[],
  folderId: string,
): number {
  let count = 0;
  for (const item of items) {
    if (item.parentId === folderId) count += 1;
  }
  return count;
}

/** Tous les descendants d'un dossier (dossiers et fichiers), sans limite de profondeur. */
export function collectDescendants<T extends Pick<SupportItemMeta, "id" | "parentId">>(
  items: readonly T[],
  folderId: string,
): T[] {
  const parParent = new Map<string | null, T[]>();
  for (const item of items) {
    if (item.id === folderId) continue;
    const liste = parParent.get(item.parentId) ?? [];
    liste.push(item);
    parParent.set(item.parentId, liste);
  }
  const resultat: T[] = [];
  const vus = new Set<string>([folderId]);
  const pile = [folderId];
  while (pile.length > 0) {
    const courant = pile.pop() as string;
    for (const enfant of parParent.get(courant) ?? []) {
      if (vus.has(enfant.id)) continue;
      vus.add(enfant.id);
      resultat.push(enfant);
      pile.push(enfant.id);
    }
  }
  return resultat;
}

export type FolderDeleteAnalysis = {
  allowed: boolean;
  reason: "not-owner" | "foreign-content" | null;
  count: number;
  containsForeign: boolean;
};

/** Analyse la suppression d'un dossier possédé par teacherId. */
export function analyserSuppressionDossier(
  teacherId: string,
  folderId: string,
  items: readonly SupportItemMeta[],
): FolderDeleteAnalysis {
  const folder = items.find((item) => item.id === folderId);
  if (!folder) {
    return { allowed: false, reason: "not-owner", count: 0, containsForeign: false };
  }
  const descendants = collectDescendants(items, folderId);
  const containsForeign = descendants.some((item) => item.createdById !== teacherId);
  const count = descendants.length;
  if (folder.createdById !== teacherId) {
    return { allowed: false, reason: "not-owner", count, containsForeign };
  }
  if (containsForeign) {
    return { allowed: false, reason: "foreign-content", count, containsForeign };
  }
  return { allowed: true, reason: null, count, containsForeign };
}

export function messageSuppressionDossier(count: number): string {
  if (count <= 0) return "Le dossier sera supprimé pour tous.";
  if (count === 1) return "Le dossier et 1 élément seront supprimés pour tous.";
  return `Le dossier et ses ${count} éléments seront supprimés pour tous.`;
}

export function messageSuppressionFichier(): string {
  return "Le fichier sera supprimé pour tous.";
}

export function formatTailleFichier(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
  }
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${bytes} o`;
}

function dateNiameyParts(date: Date) {
  const fuseau = getFuseauActif();
  const format = new Intl.DateTimeFormat("fr-FR", {
    ...(fuseau ? { timeZone: fuseau } : {}),
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return format.formatToParts(date);
}

/** Date courte dans le fuseau configuré : « 2 déc. » (année ajoutée si différente de l'année de référence). */
export function formatDateNiamey(iso: string | Date, referenceYear = new Date().getFullYear()): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "";
  const fuseau = getFuseauActif();
  const parts = new Intl.DateTimeFormat("fr-FR", {
    ...(fuseau ? { timeZone: fuseau } : {}),
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const jour = get("day");
  const mois = get("month").replace(/\.$/, "");
  const annee = get("year");
  return String(Number(annee)) === String(referenceYear) ? `${jour} ${mois}.` : `${jour} ${mois}. ${annee}`;
}

/** Date et heure complètes dans le fuseau configuré, pour l'attribut title. */
export function formatDateHeureNiamey(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "";
  const parts = dateNiameyParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const jour = get("day");
  const mois = get("month").replace(/\.$/, "");
  const annee = get("year");
  const heure = get("hour");
  const minute = get("minute");
  return `${jour} ${mois} ${annee} à ${heure}:${minute}`;
}

export type FileTypeInfo = {
  category: "pdf" | "word" | "excel" | "powerpoint" | "image" | "archive" | "audio" | "video" | "text" | "other";
  label: string;
  color: string;
};

const TYPE_BY_EXTENSION: Record<string, Omit<FileTypeInfo, "label">> = {
  pdf: { category: "pdf", color: "#B42318" },
  doc: { category: "word", color: "#1B4B89" },
  docx: { category: "word", color: "#1B4B89" },
  odt: { category: "word", color: "#1B4B89" },
  rtf: { category: "word", color: "#1B4B89" },
  xls: { category: "excel", color: "#166534" },
  xlsx: { category: "excel", color: "#166534" },
  ods: { category: "excel", color: "#166534" },
  csv: { category: "excel", color: "#166534" },
  ppt: { category: "powerpoint", color: "#B45309" },
  pptx: { category: "powerpoint", color: "#B45309" },
  odp: { category: "powerpoint", color: "#B45309" },
  png: { category: "image", color: "#6D28D9" },
  jpg: { category: "image", color: "#6D28D9" },
  jpeg: { category: "image", color: "#6D28D9" },
  gif: { category: "image", color: "#6D28D9" },
  webp: { category: "image", color: "#6D28D9" },
  svg: { category: "image", color: "#6D28D9" },
  zip: { category: "archive", color: "#A16207" },
  rar: { category: "archive", color: "#A16207" },
  "7z": { category: "archive", color: "#A16207" },
  tar: { category: "archive", color: "#A16207" },
  gz: { category: "archive", color: "#A16207" },
  mp3: { category: "audio", color: "#0E7490" },
  wav: { category: "audio", color: "#0E7490" },
  ogg: { category: "audio", color: "#0E7490" },
  m4a: { category: "audio", color: "#0E7490" },
  mp4: { category: "video", color: "#0E7490" },
  webm: { category: "video", color: "#0E7490" },
  mov: { category: "video", color: "#0E7490" },
  txt: { category: "text", color: "#4B5563" },
  md: { category: "text", color: "#4B5563" },
  tex: { category: "text", color: "#4B5563" },
};

export function extensionFichier(nom: string): string {
  const base = nom.trim();
  const point = base.lastIndexOf(".");
  if (point <= 0 || point === base.length - 1) return "";
  return base.slice(point + 1).toLowerCase();
}

export function typeFichier(nom: string): FileTypeInfo {
  const ext = extensionFichier(nom);
  const connu = TYPE_BY_EXTENSION[ext];
  const label = (ext || "FICHIER").slice(0, 7).toUpperCase();
  if (connu) return { ...connu, label };
  return { category: "other", color: "#4B5563", label };
}

export function cheminDestination(titreMatiere: string, nomsDossiers: readonly string[]): string {
  return [titreMatiere, ...nomsDossiers].filter(Boolean).join(" > ");
}

export function accordElement(n: number): string {
  return `${n} élément${n > 1 ? "s" : ""}`;
}
