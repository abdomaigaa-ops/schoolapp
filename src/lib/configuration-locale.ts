import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { invalidate } from "./cache";

/** Identifiant unique de la configuration locale de l'établissement. */
export const ID_CONFIGURATION = "default";

export type DocumentConfiguration = Record<string, unknown>;

type ModeleConfiguration = {
  findUnique: (args: {
    where: { id: string };
  }) => Promise<{ document: unknown } | null>;
  upsert: (args: {
    where: { id: string };
    create: { id: string; document: Prisma.InputJsonValue };
    update: { document: Prisma.InputJsonValue };
  }) => Promise<unknown>;
};

function modele(): ModeleConfiguration | null {
  const m = (db as unknown as { configurationEtablissement?: ModeleConfiguration })
    .configurationEtablissement;
  return m && typeof m.findUnique === "function" ? m : null;
}

/**
 * Lit la configuration locale en base (document JSON : marque, calendrier,
 * règles). Retourne null si la table est absente, vide ou illisible.
 */
export async function lireConfigurationLocale(): Promise<DocumentConfiguration | null> {
  try {
    const m = modele();
    if (!m) return null;
    const ligne = await m.findUnique({ where: { id: ID_CONFIGURATION } });
    const doc = ligne?.document;
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) return null;
    return doc as DocumentConfiguration;
  } catch {
    return null;
  }
}

/** Enregistre la configuration locale et invalide la marque en cache. */
export async function enregistrerConfigurationLocale(
  document: DocumentConfiguration,
): Promise<void> {
  const m = modele();
  if (!m) throw new Error("Table ConfigurationEtablissement indisponible.");
  const valeur = document as Prisma.InputJsonValue;
  await m.upsert({
    where: { id: ID_CONFIGURATION },
    create: { id: ID_CONFIGURATION, document: valeur },
    update: { document: valeur },
  });
  invalidate("brand");
}
