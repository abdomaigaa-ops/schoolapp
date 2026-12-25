export type CsvRejectReason =
  | "matricule_inconnu"
  | "matricule_double"
  | "note_hors_plage"
  | "note_illisible";

export type CsvRejectMotif =
  | "Matricule absent de cette feuille"
  | "Matricule en double"
  | "Note hors plage"
  | "Note illisible";

export type CsvRejectedLine = {
  line: number;
  matricule: string;
  nom: string;
  prenom: string;
  noteLue: string;
  motif: CsvRejectMotif;
  reason: string;
};

export type CsvReadyNote = {
  matricule: string;
  note: string;
};

export type CsvPreview = {
  fileName: string;
  totalLines: number;
  ready: CsvReadyNote[];
  rejected: CsvRejectedLine[];
  rejectedCount: number;
  unchangedCount: number;
  codeFeuille: string | null;
  fileError: string | null;
};

const MAX_SIZE_BYTES = 1 * 1024 * 1024;
const MAX_LINES = 2000;

/** Nombre maximal de lignes refusées listées dans la fenêtre d'import. */
export const MAX_REFUSED_LINES_LISTED = 2;

export function maxCsvSizeBytes(): number {
  return MAX_SIZE_BYTES;
}

export function maxCsvLines(): number {
  return MAX_LINES;
}

function stripBom(text: string): string {
  if (text.charCodeAt(0) === 0xfeff) return text.slice(1);
  return text;
}

function detectSeparator(headerLine: string): string {
  const counts = [
    { sep: ";", n: (headerLine.match(/;/g) || []).length },
    { sep: ",", n: (headerLine.match(/,/g) || []).length },
    { sep: "\t", n: (headerLine.match(/\t/g) || []).length },
    { sep: "|", n: (headerLine.match(/\|/g) || []).length },
  ];
  counts.sort((a, b) => b.n - a.n);
  if (counts[0].n === 0) return ";";
  return counts[0].sep;
}

/** Découpe une ligne ; un tableau Markdown (séparé par « | ») perd ses barres de bord. */
function splitRow(line: string, separator: string): string[] {
  if (separator === "|") {
    let body = line.trim();
    if (body.startsWith("|")) body = body.slice(1);
    if (body.endsWith("|")) body = body.slice(0, -1);
    return body.split("|").map((c) => c.trim());
  }
  return line.split(separator);
}

/** Ligne d'alignement d'un tableau Markdown, par exemple « | --- | --- | ». */
function isTableSeparatorRow(cols: string[]): boolean {
  return cols.length > 0 && cols.every((c) => /^:?-{1,}:?$/.test(c.trim()));
}

function splitLines(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function normalizeNote(raw: string): { ok: boolean; value?: string; reason?: "note_hors_plage" | "note_illisible" } {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, value: "" }; // empty = no change, not rejected
  if (/^def$/i.test(trimmed)) return { ok: true, value: "DEF" };
  const normalized = trimmed.replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return { ok: false, reason: "note_illisible" };
  }
  const n = Number(normalized);
  if (Number.isNaN(n) || n < 0 || n > 20) {
    return { ok: false, reason: "note_hors_plage" };
  }
  return { ok: true, value: trimmed };
}

export function analyzeCsv(
  text: string,
  expectedCode: string,
  studentNumbers: string[],
  fileName: string,
  fileSize: number,
  locked: boolean,
): CsvPreview {
  const base: CsvPreview = {
    fileName,
    totalLines: 0,
    ready: [],
    rejected: [],
    rejectedCount: 0,
    unchangedCount: studentNumbers.length,
    codeFeuille: null,
    fileError: null,
  };

  if (fileSize > MAX_SIZE_BYTES) {
    base.fileError = "Fichier trop gros (maximum 1 Mo).";
    return base;
  }
  if (locked) {
    base.fileError = "Feuille déjà transmise ou verrouillée.";
    return base;
  }

  const cleaned = stripBom(text);
  const allLines = splitLines(cleaned);
  const nonEmptyIndices: number[] = [];
  allLines.forEach((l, idx) => {
    if (l.trim() !== "") nonEmptyIndices.push(idx);
  });

  if (nonEmptyIndices.length === 0) {
    base.fileError = "Fichier illisible.";
    return base;
  }
  if (nonEmptyIndices.length > MAX_LINES) {
    base.fileError = "Fichier trop long (maximum 2 000 lignes).";
    return base;
  }

  base.totalLines = nonEmptyIndices.length;

  const headerLine = allLines[nonEmptyIndices[0]];
  const separator = detectSeparator(headerLine);
  const headerCols = splitRow(headerLine, separator).map((c) => c.trim().toLowerCase());

  const idxMatricule = headerCols.findIndex((c) => c === "matricule");
  const idxNote = headerCols.findIndex((c) => c === "note");
  const idxCode = headerCols.findIndex((c) => c === "code_feuille");
  const idxNom = headerCols.findIndex((c) => c === "nom");
  const idxPrenom = headerCols.findIndex((c) => c === "prenom");

  if (idxMatricule === -1 || idxNote === -1) {
    base.fileError = "Colonne matricule ou note absente.";
    return base;
  }
  if (idxCode === -1) {
    base.fileError = "Colonne code_feuille absente.";
    return base;
  }

  // First pass: collect rows
  type Row = {
    physicalLine: number;
    cols: string[];
    matricule: string;
    nom: string;
    prenom: string;
    codeFeuille: string;
    noteRaw: string;
  };
  const rows: Row[] = [];
  let skippedRows = 0;
  for (let i = 1; i < nonEmptyIndices.length; i++) {
    const physicalLine = nonEmptyIndices[i] + 1;
    const line = allLines[nonEmptyIndices[i]];
    const cols = splitRow(line, separator);
    if (separator === "|" && isTableSeparatorRow(cols)) {
      skippedRows++;
      continue;
    }
    const matricule = (cols[idxMatricule] ?? "").trim();
    const nom = idxNom >= 0 ? (cols[idxNom] ?? "").trim() : "";
    const prenom = idxPrenom >= 0 ? (cols[idxPrenom] ?? "").trim() : "";
    const codeFeuille = (cols[idxCode] ?? "").trim();
    const noteRaw = (cols[idxNote] ?? "").trim();
    rows.push({ physicalLine, cols, matricule, nom, prenom, codeFeuille, noteRaw });
  }
  if (skippedRows > 0) base.totalLines = nonEmptyIndices.length - skippedRows;

  // code_feuille validation
  for (const r of rows) {
    if (r.codeFeuille !== "" && r.codeFeuille !== expectedCode) {
      base.fileError = `Ce fichier est celui d'une autre feuille. Il porte le code ${r.codeFeuille}. Cette feuille est ${expectedCode}.`;
      base.codeFeuille = r.codeFeuille;
      return base;
    }
    if (r.codeFeuille === "") {
      base.fileError = "code_feuille absent.";
      return base;
    }
  }
  base.codeFeuille = expectedCode;

  // duplicate detection
  const counts = new Map<string, number>();
  for (const r of rows) {
    const key = r.matricule.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const studentSet = new Set(studentNumbers.map((n) => n.toLowerCase()));
  const readyMatricules = new Set<string>();

  for (const r of rows) {
    const matKey = r.matricule.toLowerCase();
    if (!studentSet.has(matKey)) {
      base.rejected.push({
        line: r.physicalLine,
        matricule: r.matricule,
        nom: r.nom,
        prenom: r.prenom,
        noteLue: r.noteRaw,
        motif: "Matricule absent de cette feuille",
        reason: "Ce matricule n'est pas dans cette feuille.",
      });
      continue;
    }
    if ((counts.get(matKey) ?? 0) > 1) {
      base.rejected.push({
        line: r.physicalLine,
        matricule: r.matricule,
        nom: r.nom,
        prenom: r.prenom,
        noteLue: r.noteRaw,
        motif: "Matricule en double",
        reason: "Matricule en double.",
      });
      continue;
    }
    const noteResult = normalizeNote(r.noteRaw);
    if (!noteResult.ok) {
      const horsPlage = noteResult.reason === "note_hors_plage";
      base.rejected.push({
        line: r.physicalLine,
        matricule: r.matricule,
        nom: r.nom,
        prenom: r.prenom,
        noteLue: r.noteRaw,
        motif: horsPlage ? "Note hors plage" : "Note illisible",
        reason: horsPlage
          ? `Note ${r.noteRaw} : elle doit être comprise entre 0 et 20.`
          : `Note « ${r.noteRaw} » illisible.`,
      });
      continue;
    }
    if (noteResult.value === "") {
      // no change, not rejected, not ready
      continue;
    }
    base.ready.push({ matricule: r.matricule, note: noteResult.value as string });
    readyMatricules.add(matKey);
  }

  base.rejectedCount = base.rejected.length;
  base.unchangedCount = studentNumbers.length - readyMatricules.size;
  return base;
}

export function neutralizeFormula(value: string): string {
  if (/^[=+\-@]/.test(value)) return "'" + value;
  return value;
}

export function buildCsvModel(
  codeFeuille: string,
  students: { number: string; lastName: string; firstName: string }[],
): string {
  const header = "code_feuille;matricule;nom;prenom;note";
  const lines = students.map((s) => {
    const nom = neutralizeFormula(s.lastName);
    const prenom = neutralizeFormula(s.firstName);
    return `${codeFeuille};${s.number};${nom};${prenom};`;
  });
  return "\uFEFF" + [header, ...lines].join("\r\n") + "\r\n";
}

export function downloadCsvBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, content: string): void {
  downloadCsvBlob(filename, new Blob([content], { type: "text/csv;charset=utf-8" }));
}
