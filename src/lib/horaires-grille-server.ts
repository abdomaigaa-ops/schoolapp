import "server-only";
import { db } from "@/lib/db";
import {
  addDays,
  toIsoDate,
  parseIsoDate,
  type GrilleElement,
  type GrilleResponse,
} from "@/lib/horaires-grid";

type TeacherScope = {
  etablissement: string | null;
  faculte: string | null;
  departement: string | null;
  periode: string | null;
};

type GrilleRow = {
  id: string;
  idCentral?: string | null;
  version: string;
  fuseau: string;
  etablissement: string | null;
  faculte: string | null;
  departement: string | null;
  periode: string | null;
  valideDu: string;
  valideAu: string;
  jours: string;
  creneaux?: string | null;
  pauses?: string | null;
  elements: string;
};

function parseJours(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) =>
          typeof item === "number" ? item : item && typeof item === "object" ? Number((item as { ordre?: unknown }).ordre) : NaN,
        )
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 6);
    }
  } catch {
    console.warn("[grille] Champ jours invalide :", raw);
  }
  return [];
}

function parseStructures(creneauxRaw: string | null | undefined, pausesRaw: string | null | undefined): GrilleElement[] | null {
  if (!creneauxRaw && !pausesRaw) return null;
  const lire = (raw: string | null | undefined, type: "creneau" | "pause"): GrilleElement[] => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item.idCentral === "string" && typeof item.debut === "string" && typeof item.fin === "string")
        .map((item) => ({
          id: String(item.idCentral),
          type,
          ordre: Number(item.ordre) || 0,
          libelle: String(item.libelle ?? ""),
          debut: String(item.debut),
          fin: String(item.fin),
        }));
    } catch {
      console.warn("[grille] Structure invalide :", raw);
      return [];
    }
  };
  return [...lire(creneauxRaw, "creneau"), ...lire(pausesRaw, "pause")].sort((a, b) => a.ordre - b.ordre);
}

function parseElements(raw: string): GrilleElement[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item) => item && typeof item.id === "string" && typeof item.debut === "string" && typeof item.fin === "string")
        .map((item) => ({
          id: String(item.id),
          type: item.type === "pause" ? ("pause" as const) : ("creneau" as const),
          ordre: Number(item.ordre) || 0,
          libelle: String(item.libelle ?? ""),
          debut: String(item.debut),
          fin: String(item.fin),
        }));
    }
  } catch {
    console.warn("[grille] Champ elements invalide :", raw);
  }
  return [];
}

/** Vrai si la ligne porte une grille exploitable (fuseau, jours, créneaux/pauses). */
function rowConfiguree(row: GrilleRow): boolean {
  if (!row.fuseau || !row.fuseau.trim()) return false;
  if (parseJours(row.jours).length === 0) return false;
  const elements = parseStructures(row.creneaux, row.pauses) ?? parseElements(row.elements);
  return elements.length > 0;
}

/** Rang de priorité de la portée : période > département > faculté > établissement. */
function scopeRank(row: GrilleRow): number {
  if (row.periode) return 4;
  if (row.departement) return 3;
  if (row.faculte) return 2;
  return 1;
}

function rowMatchesScope(row: GrilleRow, scope: TeacherScope): boolean {
  if (row.etablissement && row.etablissement !== scope.etablissement) return false;
  if (row.faculte && row.faculte !== scope.faculte) return false;
  if (row.departement && row.departement !== scope.departement) return false;
  if (row.periode && row.periode !== scope.periode) return false;
  return true;
}

/**
 * Résout la grille valable pour une date donnée, selon le profil de
 * l'enseignant (établissement, faculté, département, période).
 */
export async function resolveGrilleRow(teacher: TeacherScope, date: string): Promise<GrilleRow | null> {
  const rows = (await db.horaireGrille.findMany({
    where: {
      valideDu: { lte: date },
      valideAu: { gte: date },
    },
  })) as GrilleRow[];

  const candidates = rows.filter((row) => rowMatchesScope(row, teacher) && rowConfiguree(row));
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const diff = scopeRank(b) - scopeRank(a);
    if (diff !== 0) return diff;
    // À portée égale : la version la plus récente l'emporte.
    return b.valideDu.localeCompare(a.valideDu) || b.version.localeCompare(a.version);
  });
  return candidates[0];
}

export function toGrilleResponse(row: GrilleRow, changementAu?: string | null): GrilleResponse {
  return {
    version: row.version,
    fuseau: row.fuseau,
    portee: {
      etablissement: row.etablissement,
      faculte: row.faculte,
      departement: row.departement,
      periode: row.periode,
    },
    valide_du: row.valideDu,
    valide_au: row.valideAu,
    jours: parseJours(row.jours),
    elements: parseStructures(row.creneaux, row.pauses) ?? parseElements(row.elements),
    ...(changementAu ? { changement_au: changementAu } : {}),
  };
}

/**
 * Grille du lundi de la semaine demandée. Si une autre grille commence au
 * milieu de cette semaine, renvoie la date de changement pour la ligne
 * d'information « Les horaires changent à partir du <date>. ».
 */
export async function getGrilleForWeek(
  teacher: TeacherScope,
  mondayDate: Date,
): Promise<GrilleResponse | null> {
  const monday = toIsoDate(mondayDate);
  const sunday = toIsoDate(addDays(mondayDate, 6));
  const row = await resolveGrilleRow(teacher, monday);

  let changementAu: string | null = null;
  for (let i = 1; i <= 6; i += 1) {
    const day = toIsoDate(addDays(mondayDate, i));
    const next = await resolveGrilleRow(teacher, day);
    if (next && (!row || next.version !== row.version)) {
      changementAu = day;
      break;
    }
  }

  if (!row) {
    if (!changementAu) return null;
    // Le lundi n'a pas de grille, mais une grille arrive plus tard dans la semaine.
    const later = await resolveGrilleRow(teacher, changementAu);
    return later ? toGrilleResponse(later, changementAu) : null;
  }
  return toGrilleResponse(row, changementAu);
}

/** Version la plus récente de toutes les grilles (pour le flux d'événements). */
export async function latestGrilleVersion(): Promise<string | null> {
  const rows = await db.horaireGrille.findMany({ select: { version: true }, orderBy: { createdAt: "desc" }, take: 10 });
  if (rows.length === 0) return null;
  return rows.map((r) => r.version).sort().at(-1) ?? null;
}

/** Valide une date « YYYY-MM-DD ». */
export function isValidIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseIsoDate(value);
  return toIsoDate(date) === value;
}
