import { db } from "@/lib/db";
import type { Campagne, Classement, Filiere } from "../domain/types";

function toCampagne(c: {
  id: string;
  ouvertureLe: Date;
  clotureLe: Date;
  niveauxConcernes: string;
  filieres: { id: string; nom: string; position: number }[];
}): Campagne {
  return {
    id: c.id,
    ouvertureLe: c.ouvertureLe.toISOString(),
    clotureLe: c.clotureLe.toISOString(),
    niveauxConcernes: c.niveauxConcernes,
    filieres: c.filieres.map((f) => ({ id: f.id, nom: f.nom, position: f.position })),
  };
}

export async function campagneActive(): Promise<Campagne | null> {
  const c = await db.campagne.findFirst({
    include: { filieres: { orderBy: { position: "asc" } } },
  });
  if (!c) return null;
  return toCampagne(c);
}

/**
 * Campagne pertinente pour un étudiant :
 *  1. S'il a déjà un classement validé, on reste sur cette campagne
 *     (ouverte ou clôturée) — un classement validé est définitif.
 *  2. Sinon, campagne ouverte dont il est concerné.
 *  3. Sinon, toute campagne dont il est concerné.
 *  4. Sinon, première campagne (repli).
 */
export async function campagnePourEtudiant(
  etudiant: { id: string; niveau: string } | null,
): Promise<Campagne | null> {
  // 1. Classement existant => on reste sur cette campagne.
  if (etudiant) {
    const classements = await db.classementValide.findMany({
      where: { etudiantId: etudiant.id },
    });
    if (classements.length) {
      const latest = classements.reduce((a, b) => (b.version > a.version ? b : a));
      const c = await db.campagne.findUnique({
        where: { id: latest.campagneId },
        include: { filieres: { orderBy: { position: "asc" } } },
      });
      if (c) return toCampagne(c);
    }
  }

  const all = await db.campagne.findMany({
    include: { filieres: { orderBy: { position: "asc" } } },
  });
  if (!all.length) return null;

  const maintenant = Date.now();
  const estConcerne = (c: (typeof all)[number]) =>
    etudiant !== null && c.niveauxConcernes.includes(etudiant.niveau);
  const estOuverte = (c: (typeof all)[number]) => {
    const t = maintenant;
    return t >= Date.parse(c.ouvertureLe.toISOString()) && t <= Date.parse(c.clotureLe.toISOString());
  };

  // 2. Campagne ouverte dont il est concerné.
  const ouverte = all.find((c) => estOuverte(c) && estConcerne(c));
  if (ouverte) return toCampagne(ouverte);

  // 3. Toute campagne dont il est concerné.
  if (etudiant) {
    const concerne = all.find((c) => estConcerne(c));
    if (concerne) return toCampagne(concerne);
  }

  // 4. Repli : première campagne.
  return toCampagne(all[0]);
}

export async function dernierClassement(campagneId: string, etudiantId: string): Promise<Classement | null> {
  const l = await db.classementValide.findFirst({
    where: { campagneId, etudiantId },
    orderBy: { version: "desc" },
  });
  if (!l) return null;
  return { filiereIds: JSON.parse(l.ordre), valideLe: l.valideLe.toISOString(), version: l.version };
}

export async function enregistrer(
  campagneId: string,
  etudiantId: string,
  filiereIds: string[],
  versionAttendue: number,
): Promise<boolean> {
  const actuelle = (await dernierClassement(campagneId, etudiantId))?.version ?? 0;
  if (actuelle !== versionAttendue) return false;
  try {
    await db.classementValide.create({
      data: { campagneId, etudiantId, version: versionAttendue + 1, ordre: JSON.stringify(filiereIds) },
    });
    return true;
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && (e as { code: string }).code === "P2002") return false;
    throw e;
  }
}