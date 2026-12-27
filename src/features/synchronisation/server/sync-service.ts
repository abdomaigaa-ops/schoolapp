import { db } from "@/lib/db";
import {
  appliquerEvenement,
  appliquerModificationLocale,
  type EntiteLocale,
  type EvenementEntrant,
  type OperationSync,
} from "../domain/synchronisation";

export type EvenementEntrantInput = {
  idEvenement: string;
  entite: string;
  idCentral: string;
  version: number;
  date: string;
  operation: OperationSync;
  donnees: Record<string, unknown>;
  auteur?: string;
  annule?: boolean;
};

function versEvenementEntrant(row: {
  idEvenement: string;
  entite: string;
  idCentral: string;
  version: number;
  date: string;
  operation: string;
  donnees: unknown;
  auteur: string | null;
  annule: boolean;
}): EvenementEntrant {
  return {
    idEvenement: row.idEvenement,
    entite: row.entite,
    idCentral: row.idCentral,
    version: row.version,
    date: row.date,
    operation: row.operation as OperationSync,
    donnees: (row.donnees ?? {}) as Record<string, unknown>,
    auteur: row.auteur ?? undefined,
    annule: row.annule,
  };
}

/** Rejoue les événements persistés pour reconstruire l'entité locale courante. */
export async function lireEntite(entite: string, idCentral: string): Promise<EntiteLocale | null> {
  const rows = await db.syncEvenementEntrant.findMany({
    where: { entite, idCentral },
    orderBy: { dateReception: "asc" },
  });
  let current: EntiteLocale | null = null;
  for (const row of rows) {
    const res = appliquerEvenement(current, versEvenementEntrant(row), row.dateReception.toISOString());
    current = res.entite;
  }
  return current;
}

export type ResultatReception = {
  statut: "applique" | "doublon" | "obsolete" | "annulation" | "conflit";
  idEvenement: string;
  conflit?: { versionLocale: number; versionEntrante: number; valeursLocale: Record<string, unknown>; valeursEntrante: Record<string, unknown> };
};

/** Reçoit un événement central, le persiste sans doublon, retourne le statut. */
export async function recevoirEvenement(e: EvenementEntrantInput): Promise<ResultatReception> {
  // Doublon direct par idEvenement.
  const existant = await db.syncEvenementEntrant.findUnique({ where: { idEvenement: e.idEvenement } });
  if (existant) {
    return { statut: "doublon", idEvenement: e.idEvenement };
  }

  const current = await lireEntite(e.entite, e.idCentral);
  const resultat = appliquerEvenement(current, e, new Date().toISOString());

  try {
    await db.syncEvenementEntrant.create({
      data: {
        idEvenement: e.idEvenement,
        entite: e.entite,
        idCentral: e.idCentral,
        version: e.version,
        date: e.date,
        operation: e.operation,
        donnees: e.donnees as any,
        auteur: e.auteur ?? null,
        annule: e.annule ?? e.operation === "annuler",
        statut: resultat.statut,
      },
    });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return { statut: "doublon", idEvenement: e.idEvenement };
    }
    throw err;
  }

  return {
    statut: resultat.statut,
    idEvenement: e.idEvenement,
    conflit: resultat.conflit,
  };
}

// --- File sortante persistante ---

export type ElementSortantInput = {
  cle: string;
  entite: string;
  idCentral?: string;
  operation: OperationSync;
  donnees: Record<string, unknown>;
  creeLe?: string;
};

export async function enqueuerSortant(input: ElementSortantInput) {
  try {
    return await db.syncFileSortante.create({
      data: {
        cle: input.cle,
        entite: input.entite,
        idCentral: input.idCentral ?? null,
        operation: input.operation,
        donnees: input.donnees as any,
        creeLe: input.creeLe ? new Date(input.creeLe) : new Date(),
      },
    });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return db.syncFileSortante.findUnique({ where: { cle: input.cle } });
    }
    throw err;
  }
}

export async function marquerEnvoyeSortant(cle: string) {
  return db.syncFileSortante.update({
    where: { cle },
    data: { statut: "envoye", tentatives: { increment: 1 } },
  });
}

export async function acquitterSortant(cle: string, acquitteLe?: string) {
  return db.syncFileSortante.update({
    where: { cle },
    data: { statut: "acquitte", acquitteLe: acquitteLe ? new Date(acquitteLe) : new Date() },
  });
}

export async function echecSortant(cle: string, erreur: string) {
  return db.syncFileSortante.update({
    where: { cle },
    data: { statut: "echec", erreur },
  });
}

export async function listerAReenvoyer() {
  return db.syncFileSortante.findMany({
    where: { statut: { not: "acquitte" } },
    orderBy: { creeLe: "asc" },
  });
}

export async function reinitialiserEnvoyeNonAcquittes() {
  return db.syncFileSortante.updateMany({
    where: { statut: "envoye" },
    data: { statut: "en_attente" },
  });
}

// Re-export pure helper for tests.
export { appliquerModificationLocale };
