import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { hashPassword } from "@/lib/password";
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

type DatabaseClient = Prisma.TransactionClient | typeof db;

export async function lireEntite(
  entite: string,
  idCentral: string,
  client: DatabaseClient = db,
): Promise<EntiteLocale | null> {
  const rows = await client.syncEvenementEntrant.findMany({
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
  statut: "applique" | "doublon" | "obsolete" | "annulation" | "conflit" | "en_attente";
  idEvenement: string;
  conflit?: { versionLocale: number; versionEntrante: number; valeursLocale: Record<string, unknown>; valeursEntrante: Record<string, unknown> };
};

/** Retire les secrets avant tout journal ou retour de conflit (jamais de mot de passe en clair). */
function sansSecrets(donnees: Record<string, unknown>): Record<string, unknown> {
  const copie: Record<string, unknown> = { ...donnees };
  for (const cle of ["motDePasseProvisoire", "motDePasse", "password", "passwordHash"]) {
    if (cle in copie) delete copie[cle];
  }
  return copie;
}

class DependanceManquante extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DependanceManquante";
  }
}

/** Doublon naturel explicite (ex. même semestre et même numéro de semaine). */
class ConflitDonnee extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflitDonnee";
  }
}

/** Statuts centraux qui autorisent la publication (formes proposées et contrat HTTP). */
function statutPublie(statut: string | null | undefined): boolean {
  return statut === "validee" || statut === "publiee" || statut === "valide" || statut === "publie" || statut === "VALIDATED" || statut === "PUBLISHED";
}

/** Statuts centraux exacts d'une note. */
const STATUTS_CENTRAUX_NOTE = new Set([
  "recue",
  "en_controle",
  "validee",
  "rejetee",
  "publiee",
  "annulee",
]);

/** Convertit les anciennes formes reçues vers les statuts exacts. */
function normaliserStatutCentralNote(valeur: unknown): string | null {
  if (valeur === null || valeur === undefined) return null;
  const brut = String(valeur).trim();
  if (!brut) return null;
  const minuscule = brut.toLowerCase();
  if (STATUTS_CENTRAUX_NOTE.has(minuscule)) return minuscule;
  const aliases: Record<string, string> = {
    recu: "recue",
    received: "recue",
    valide: "validee",
    validated: "validee",
    rejete: "rejetee",
    rejected: "rejetee",
    publie: "publiee",
    published: "publiee",
    annule: "annulee",
    cancelled: "annulee",
  };
  return aliases[minuscule] ?? brut;
}

let rejeuEnCours = false;

async function appliquerSurTables(
  e: EvenementEntrantInput,
  client: DatabaseClient = db,
): Promise<void> {
  const db = client;
  const d = (e.donnees ?? {}) as Record<string, any>;
  const annulation = e.operation === "annuler" || e.annule === true;

  if (e.entite === "grille") {
    const lireStructure = (valeur: unknown): Record<string, unknown>[] =>
      Array.isArray(valeur) ? (valeur as Record<string, unknown>[]) : [];
    const normaliser = (valeur: unknown, defautLibelle: string) =>
      lireStructure(valeur).map((item, index) => ({
        idCentral: String(item.idCentral ?? ""),
        libelle: item.libelle !== undefined && item.libelle !== null ? String(item.libelle) : defautLibelle,
        debut: String(item.debut ?? ""),
        fin: String(item.fin ?? ""),
        ordre: item.ordre !== undefined && item.ordre !== null ? Number(item.ordre) : index + 1,
      }));
    const creneaux = normaliser(d.creneaux, "");
    const pauses = normaliser(d.pauses, "");
    const jours = Array.isArray(d.jours) ? d.jours : [];
    const elements = [
      ...creneaux.map((c) => ({ id: c.idCentral, type: "creneau", ordre: c.ordre, libelle: c.libelle, debut: c.debut, fin: c.fin })),
      ...pauses.map((p) => ({ id: p.idCentral, type: "pause", ordre: p.ordre, libelle: p.libelle, debut: p.debut, fin: p.fin })),
    ].sort((a, b) => a.ordre - b.ordre);
    const data = {
      idCentral: e.idCentral,
      version: String(d.version ?? ""),
      fuseau: String(d.fuseau ?? ""),
      etablissement: d.etablissement !== undefined ? (d.etablissement === null ? null : String(d.etablissement)) : null,
      faculte: d.faculte !== undefined ? (d.faculte === null ? null : String(d.faculte)) : null,
      departement: d.departement !== undefined ? (d.departement === null ? null : String(d.departement)) : null,
      periode: d.periode !== undefined ? (d.periode === null ? null : String(d.periode)) : null,
      valideDu: String(d.valideDu ?? ""),
      valideAu: String(d.valideAu ?? ""),
      jours: JSON.stringify(jours),
      creneaux: JSON.stringify(creneaux),
      pauses: JSON.stringify(pauses),
      elements: JSON.stringify(elements),
    };
    await db.horaireGrille.upsert({
      where: { idCentral: e.idCentral },
      create: { id: e.idCentral, ...data },
      update: data,
    });
    return;
  }

  if (e.entite === "note" || e.entite === "evaluation") {
    const evaluationId = e.idCentral;
    if (annulation) {
      const quand = new Date();
      await db.evaluationCentrale.updateMany({ where: { id: evaluationId }, data: { annule: true, annuleLe: quand } });
      await db.noteEvaluation.updateMany({ where: { evaluationId }, data: { annule: true, annuleLe: quand } });
      return;
    }
    const existante = await db.evaluationCentrale.findUnique({ where: { id: evaluationId } });
    const statutRecu = d.statut !== undefined ? String(d.statut) : undefined;
    const statutRecuNormalise = normaliserStatutCentralNote(d.statut);
    const recuEstCentral = statutRecuNormalise !== null && STATUTS_CENTRAUX_NOTE.has(statutRecuNormalise);
    const statutCentral =
      d.statutCentral !== undefined
        ? normaliserStatutCentralNote(d.statutCentral)
        : recuEstCentral
          ? statutRecuNormalise
          : (existante?.statutCentral ?? null);
    const statutLocal =
      statutRecu !== undefined && !recuEstCentral
        ? statutRecu
        : (existante?.statut ?? "a_saisir");
    const typeBrute = d.type !== undefined ? String(d.type).trim().toUpperCase() : (existante?.type ?? "");
    if (!typeBrute) throw new ConflitDonnee("type d'evaluation manquant");
    const type = typeBrute;
    const etudiantsJson =
      typeof d.etudiants === "string"
        ? d.etudiants
        : JSON.stringify(Array.isArray(d.etudiants) ? d.etudiants : []);
    const data = {
      responsableId: String(d.responsableId ?? d.teacherId ?? ""),
      ue: String(d.code ?? ""),
      ueTitre: String(d.course ?? ""),
      type,
      version: d.version !== undefined && d.version !== null ? Number(d.version) : (existante?.version ?? null),
      session: d.session !== undefined ? (d.session === null ? null : String(d.session)) : (existante?.session ?? null),
      sequence: d.sequence !== undefined && d.sequence !== null ? Number(d.sequence) : (existante?.sequence ?? null),
      groupe: String(d.group ?? ""),
      intitule: String(d.evaluation ?? ""),
      etudiants: etudiantsJson,
      statut: statutLocal,
      statutCentral,
      targetType: d.targetType !== undefined ? (d.targetType === null ? null : String(d.targetType).trim().toUpperCase()) : (existante?.targetType ?? null),
      targetId: d.targetId !== undefined ? (d.targetId === null ? null : String(d.targetId)) : (existante?.targetId ?? null),
      annule: false,
      annuleLe: null,
    };
    await db.evaluationCentrale.upsert({
      where: { id: evaluationId },
      create: { id: evaluationId, ...data },
      update: data,
    });
    // Liste des étudiants reçue du central (relation EvaluationEtudiant).
    let bruts: Record<string, unknown>[] = [];
    if (typeof d.etudiants === "string") {
      try {
        const parsed = JSON.parse(d.etudiants);
        if (Array.isArray(parsed)) bruts = parsed as Record<string, unknown>[];
      } catch {
        bruts = [];
      }
    } else if (Array.isArray(d.etudiants)) {
      bruts = d.etudiants as Record<string, unknown>[];
    }
    for (const brut of bruts) {
      const idCentral = brut?.idCentral ? String(brut.idCentral) : brut?.id ? String(brut.id) : "";
      const matricule = brut?.matricule ? String(brut.matricule) : "";
      let student =
        (idCentral ? await db.student.findUnique({ where: { id: idCentral } }) : null) ??
        (matricule ? await db.student.findUnique({ where: { studentNumber: matricule } }) : null);
      if (!student) throw new DependanceManquante("etudiant manquant");
      await db.evaluationEtudiant.upsert({
        where: { evaluationId_studentId: { evaluationId, studentId: student.id } },
        create: { evaluationId, studentId: student.id },
        update: {},
      });
    }
    const notes = Array.isArray(d.notes) ? d.notes : [];
    for (const n of notes) {
      await db.noteEvaluation.upsert({
        where: { evaluationId_etudiantId: { evaluationId, etudiantId: String(n.etudiantId) } },
        create: { evaluationId, etudiantId: String(n.etudiantId), valeur: n.valeur ?? null, updatedBy: String(d.teacherId ?? ""), annule: false },
        update: { valeur: n.valeur ?? null, updatedBy: String(d.teacherId ?? ""), annule: false, annuleLe: null },
      });
    }
    return;
  }

  if (e.entite === "appel") {
    const entries = Array.isArray(d.entries) ? d.entries : [];
    const recordedAt = d.recordedAt ? new Date(d.recordedAt) : new Date();
    for (const entry of entries) {
      await db.sessionAttendance.upsert({
        where: { slotId_studentId: { slotId: String(d.slotId), studentId: String(entry.studentId) } },
        create: {
          slotId: String(d.slotId),
          studentId: String(entry.studentId),
          status: String(entry.status),
          recordedById: String(d.teacherId ?? ""),
          recordedAt,
        },
        update: { status: String(entry.status), recordedById: String(d.teacherId ?? ""), recordedAt },
      });
    }
    return;
  }

  if (e.entite === "message") {
    const conversationId = String(d.conversationId ?? "");
    const conv = await db.conversation.findUnique({ where: { id: conversationId } });
    if (!conv) return;
    const existant = await db.message.findUnique({ where: { id: e.idCentral } });
    if (existant) return;
    await db.message.create({
      data: {
        id: e.idCentral,
        conversationId,
        auteurRole: String(d.auteurRole ?? "enseignant"),
        auteurId: d.auteurId ? String(d.auteurId) : null,
        texte: String(d.texte ?? ""),
        piecesJointes: JSON.stringify(d.pieces ?? []),
        statut: "envoye",
        creeLe: d.creeLe ? new Date(d.creeLe) : new Date(),
      },
    });
    return;
  }

  if (e.entite === "configuration") {
    const id = String(d.id ?? "default");
    await db.configurationEtablissement.upsert({
      where: { id },
      create: { id, document: (d.document ?? {}) as any },
      update: { document: (d.document ?? {}) as any },
    });
    return;
  }

  if (e.entite === "inscriptionAnnuelle") {
    const id = e.idCentral;
    if (annulation) {
      await db.inscriptionAnnuelle.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date() } });
      return;
    }
    const studentId = String(d.studentId ?? "");
    const [student, formation, niveau, annee] = await Promise.all([
      db.student.findUnique({ where: { id: studentId } }),
      db.formation.findUnique({ where: { idCentral: String(d.formationId ?? "") } }),
      db.niveau.findUnique({ where: { idCentral: String(d.niveauId ?? "") } }),
      db.anneeScolaire.findUnique({ where: { idCentral: String(d.anneeId ?? "") } }),
    ]);
    if (!student || !formation || !niveau || !annee) throw new DependanceManquante("inscription annuelle : dependance manquante");
    const groupeTdId = d.groupeTdId ? String(d.groupeTdId) : null;
    const groupeTpId = d.groupeTpId ? String(d.groupeTpId) : null;
    const groupes = await db.groupe.findMany({
      where: { idCentral: { in: [groupeTdId, groupeTpId].filter((x): x is string => Boolean(x)) } },
      select: { idCentral: true, code: true },
    });
    if ((groupeTdId && !groupes.some((g) => g.idCentral === groupeTdId)) || (groupeTpId && !groupes.some((g) => g.idCentral === groupeTpId))) {
      throw new DependanceManquante("inscription annuelle : groupe manquant");
    }
    const data = {
      studentId,
      formationId: formation.idCentral,
      niveauId: niveau.idCentral,
      anneeId: annee.idCentral,
      groupeTdId,
      groupeTpId,
      statut: String(d.statut ?? "Active"),
      dateDebut: d.dateDebut ? new Date(String(d.dateDebut)) : null,
      dateFin: d.dateFin ? new Date(String(d.dateFin)) : null,
      annule: false,
      annuleLe: null,
    };
    await db.inscriptionAnnuelle.upsert({
      where: { idCentral: id },
      create: { idCentral: id, ...data },
      update: data,
    });
    // Projection de compatibilité : les écrans lisent encore la fiche Student.
    const statutStudent: Record<string, string> = {
      Active: "INSCRIT",
      Suspendue: "SUSPENDU",
      Annulee: "ANNULE",
      Cloturee: "CLOTURE",
    };
    await db.student.update({
      where: { id: studentId },
      data: {
        program: formation.libelle,
        level: niveau.libelle,
        group: groupes.map((g) => g.code).join(", "),
        startYear: annee.code,
        enrollmentStatus: statutStudent[data.statut] ?? "INSCRIT",
      },
    });
    return;
  }

  if (e.entite === "groupe") {
    const id = e.idCentral;
    const existante = await db.groupe.findUnique({ where: { idCentral: id } });
    const niveauId = String(d.niveauId ?? existante?.niveauId ?? "");
    const versionProgrammeId = String(d.versionProgrammeId ?? existante?.versionProgrammeId ?? "");
    const anneeId = String(d.anneeId ?? existante?.anneeId ?? "");
    const code = String(d.code ?? existante?.code ?? "");
    const type = String(d.type ?? existante?.type ?? "");
    if (!annulation) {
      const niveau = await db.niveau.findUnique({ where: { idCentral: niveauId } });
      if (!niveau) throw new DependanceManquante("niveau manquant");
      const vp = await db.versionProgramme.findUnique({ where: { idCentral: versionProgrammeId } });
      if (!vp) throw new DependanceManquante("versionProgramme manquant");
      const annee = await db.anneeScolaire.findUnique({ where: { idCentral: anneeId } });
      if (!annee) throw new DependanceManquante("annee manquante");
      const autre = await db.groupe.findUnique({ where: { anneeId_versionProgrammeId_niveauId_type_code: { anneeId, versionProgrammeId, niveauId, type, code } } });
      if (autre && autre.idCentral !== id) throw new ConflitDonnee("groupe deja present");
    }
    if (annulation) {
      await db.groupe.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date(), motifAnnulation: d.motifAnnulation !== undefined && d.motifAnnulation !== null ? String(d.motifAnnulation) : (existante?.motifAnnulation ?? null) } });
      return;
    }
    const data = {
      niveauId,
      versionProgrammeId,
      anneeId,
      code,
      libelle: String(d.libelle ?? existante?.libelle ?? ""),
      type,
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
      motifAnnulation: d.motifAnnulation !== undefined ? (d.motifAnnulation === null ? null : String(d.motifAnnulation)) : (existante?.motifAnnulation ?? null),
    };
    await db.groupe.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "ecue") {
    const id = e.idCentral;
    const existante = await db.eCUE.findUnique({ where: { idCentral: id } });
    const ueId = String(d.ueId ?? existante?.ueId ?? "");
    if (!annulation) {
      const ue = await db.uE.findUnique({ where: { idCentral: ueId } });
      if (!ue) throw new DependanceManquante("ue manquante");
    }
    if (annulation) {
      await db.eCUE.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date(), motifAnnulation: d.motifAnnulation !== undefined && d.motifAnnulation !== null ? String(d.motifAnnulation) : (existante?.motifAnnulation ?? null) } });
      return;
    }
    const credits = d.credits === undefined ? (existante?.credits ?? null) : (d.credits === null ? null : Number(d.credits));
    const coefficient = d.coefficient === undefined ? (existante?.coefficient ?? null) : (d.coefficient === null ? null : Number(d.coefficient));
    const data = {
      ueId,
      code: String(d.code ?? existante?.code ?? ""),
      libelle: String(d.libelle ?? existante?.libelle ?? ""),
      description: d.description !== undefined ? (d.description === null ? null : String(d.description)) : (existante?.description ?? null),
      credits,
      coefficient,
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
      motifAnnulation: d.motifAnnulation !== undefined ? (d.motifAnnulation === null ? null : String(d.motifAnnulation)) : (existante?.motifAnnulation ?? null),
    };
    await db.eCUE.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "ue") {
    const id = e.idCentral;
    const existante = await db.uE.findUnique({ where: { idCentral: id } });
    const semestreId = String(d.semestreId ?? existante?.semestreId ?? "");
    if (!annulation) {
      const semestre = await db.semestre.findUnique({ where: { idCentral: semestreId } });
      if (!semestre) throw new DependanceManquante("semestre manquant");
    }
    if (annulation) {
      await db.uE.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date(), motifAnnulation: d.motifAnnulation !== undefined && d.motifAnnulation !== null ? String(d.motifAnnulation) : (existante?.motifAnnulation ?? null) } });
      return;
    }
    const credits = d.credits === undefined ? (existante?.credits ?? null) : (d.credits === null ? null : Number(d.credits));
    const coefficient = d.coefficient === undefined ? (existante?.coefficient ?? null) : (d.coefficient === null ? null : Number(d.coefficient));
    const data = {
      semestreId,
      code: String(d.code ?? existante?.code ?? ""),
      libelle: String(d.libelle ?? existante?.libelle ?? ""),
      credits,
      coefficient,
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
      motifAnnulation: d.motifAnnulation !== undefined ? (d.motifAnnulation === null ? null : String(d.motifAnnulation)) : (existante?.motifAnnulation ?? null),
    };
    await db.uE.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "semestre") {
    const id = e.idCentral;
    const existante = await db.semestre.findUnique({ where: { idCentral: id } });
    const anneeId = String(d.anneeId ?? existante?.anneeId ?? "");
    if (!annulation) {
      const annee = await db.anneeScolaire.findUnique({ where: { idCentral: anneeId } });
      if (!annee) throw new DependanceManquante("annee manquante");
    }
    if (annulation) {
      await db.semestre.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date(), motifAnnulation: d.motifAnnulation !== undefined && d.motifAnnulation !== null ? String(d.motifAnnulation) : (existante?.motifAnnulation ?? null) } });
      return;
    }
    const data = {
      anneeId,
      code: String(d.code ?? existante?.code ?? ""),
      libelle: String(d.libelle ?? existante?.libelle ?? ""),
      ordre: d.ordre !== undefined ? (d.ordre === null ? null : Number(d.ordre)) : (existante?.ordre ?? null),
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
      motifAnnulation: d.motifAnnulation !== undefined ? (d.motifAnnulation === null ? null : String(d.motifAnnulation)) : (existante?.motifAnnulation ?? null),
    };
    await db.semestre.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "niveauSemestre") {
    const id = e.idCentral;
    const existante = await db.niveauSemestre.findUnique({ where: { idCentral: id } });
    const niveauId = String(d.niveauId ?? existante?.niveauId ?? "");
    const semestreId = String(d.semestreId ?? existante?.semestreId ?? "");
    if (!annulation) {
      const niveau = await db.niveau.findUnique({ where: { idCentral: niveauId } });
      if (!niveau) throw new DependanceManquante("niveau manquant");
      const semestre = await db.semestre.findUnique({ where: { idCentral: semestreId } });
      if (!semestre) throw new DependanceManquante("semestre manquant");
      const autre = await db.niveauSemestre.findUnique({ where: { niveauId_semestreId: { niveauId, semestreId } } });
      if (autre && autre.idCentral !== id) throw new ConflitDonnee("niveauSemestre deja present");
    }
    if (annulation) {
      await db.niveauSemestre.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date() } });
      return;
    }
    const data = {
      niveauId,
      semestreId,
      ordre: d.ordre !== undefined ? (d.ordre === null ? null : Number(d.ordre)) : (existante?.ordre ?? null),
      annule: false,
      annuleLe: null,
    };
    await db.niveauSemestre.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "niveau") {
    const id = e.idCentral;
    const existante = await db.niveau.findUnique({ where: { idCentral: id } });
    const formationId = String(d.formationId ?? existante?.formationId ?? "");
    const versionProgrammeId = String(d.versionProgrammeId ?? existante?.versionProgrammeId ?? "");
    if (!annulation) {
      const formation = await db.formation.findUnique({ where: { idCentral: formationId } });
      if (!formation) throw new DependanceManquante("formation manquante");
      const vp = await db.versionProgramme.findUnique({ where: { idCentral: versionProgrammeId } });
      if (!vp) throw new DependanceManquante("versionProgramme manquant");
    }
    if (annulation) {
      await db.niveau.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date(), motifAnnulation: d.motifAnnulation !== undefined && d.motifAnnulation !== null ? String(d.motifAnnulation) : (existante?.motifAnnulation ?? null) } });
      return;
    }
    const data = {
      formationId,
      versionProgrammeId,
      code: String(d.code ?? existante?.code ?? ""),
      libelle: String(d.libelle ?? existante?.libelle ?? ""),
      ordre: d.ordre !== undefined ? (d.ordre === null ? null : Number(d.ordre)) : (existante?.ordre ?? null),
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
      motifAnnulation: d.motifAnnulation !== undefined ? (d.motifAnnulation === null ? null : String(d.motifAnnulation)) : (existante?.motifAnnulation ?? null),
    };
    await db.niveau.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "versionProgrammeAnnee") {
    const id = e.idCentral;
    const existante = await db.versionProgrammeAnnee.findUnique({ where: { idCentral: id } });
    const versionProgrammeId = String(d.versionProgrammeId ?? d.versionId ?? existante?.versionId ?? "");
    const anneeId = String(d.anneeId ?? existante?.anneeId ?? "");
    if (!annulation) {
      const vp = await db.versionProgramme.findUnique({ where: { idCentral: versionProgrammeId } });
      if (!vp) throw new DependanceManquante("versionProgramme manquant");
      const annee = await db.anneeScolaire.findUnique({ where: { idCentral: anneeId } });
      if (!annee) throw new DependanceManquante("annee manquante");
      const autre = await db.versionProgrammeAnnee.findUnique({ where: { versionId_anneeId: { versionId: versionProgrammeId, anneeId } } });
      if (autre && autre.idCentral !== id) throw new ConflitDonnee("versionProgrammeAnnee deja presente");
    }
    if (annulation) {
      await db.versionProgrammeAnnee.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date() } });
      return;
    }
    const data = {
      versionId: versionProgrammeId,
      anneeId,
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
    };
    await db.versionProgrammeAnnee.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "versionProgramme") {
    const id = e.idCentral;
    const existante = await db.versionProgramme.findUnique({ where: { idCentral: id } });
    const formationId = String(d.formationId ?? existante?.formationId ?? "");
    if (!annulation) {
      const formation = await db.formation.findUnique({ where: { idCentral: formationId } });
      if (!formation) throw new DependanceManquante("formation manquante");
    }
    if (annulation) {
      await db.versionProgramme.updateMany({ where: { idCentral: id }, data: { annule: true, annuleLe: new Date(), motifAnnulation: d.motifAnnulation !== undefined && d.motifAnnulation !== null ? String(d.motifAnnulation) : (existante?.motifAnnulation ?? null) } });
      return;
    }
    const data = {
      formationId,
      code: d.code !== undefined ? (d.code === null ? null : String(d.code)) : (existante?.code ?? null),
      libelle: d.libelle !== undefined ? (d.libelle === null ? null : String(d.libelle)) : (existante?.libelle ?? null),
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
      motifAnnulation: d.motifAnnulation !== undefined ? (d.motifAnnulation === null ? null : String(d.motifAnnulation)) : (existante?.motifAnnulation ?? null),
    };
    await db.versionProgramme.upsert({ where: { idCentral: id }, create: { idCentral: id, ...data }, update: data });
    return;
  }

  if (e.entite === "formation") {
    const id = e.idCentral;
    const existante = await db.formation.findUnique({ where: { idCentral: id } });
    if (annulation) {
      await db.formation.updateMany({
        where: { idCentral: id },
        data: {
          annule: true,
          annuleLe: new Date(),
          motifAnnulation: d.motifAnnulation !== undefined && d.motifAnnulation !== null ? String(d.motifAnnulation) : (existante?.motifAnnulation ?? null),
        },
      });
      return;
    }
    const data = {
      code: String(d.code ?? existante?.code ?? ""),
      libelle: String(d.libelle ?? existante?.libelle ?? ""),
      description: d.description !== undefined ? (d.description === null ? null : String(d.description)) : (existante?.description ?? null),
      statut: d.statut !== undefined ? (d.statut === null ? null : String(d.statut)) : (existante?.statut ?? null),
      annule: false,
      annuleLe: null,
      motifAnnulation: d.motifAnnulation !== undefined ? (d.motifAnnulation === null ? null : String(d.motifAnnulation)) : (existante?.motifAnnulation ?? null),
    };
    await db.formation.upsert({
      where: { idCentral: id },
      create: { idCentral: id, ...data },
      update: data,
    });
    return;
  }

  if (e.entite === "etudiant" || e.entite === "compte") {
    const id = e.idCentral;
    const student = await db.student.findUnique({ where: { id } });
    if (annulation) {
      if (student) await db.student.update({ where: { id }, data: { enrollmentStatus: "DESACTIVE" } });
      await db.studentSession.updateMany({ where: { studentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      return;
    }
    // F6 : mot de passe haché dès réception, jamais conservé en clair.
    // Une synchro ordinaire n'écrase jamais le mot de passe choisi : seule la
    // présence explicite de motDePasseProvisoire (réinitialisation centrale) le fait.
    const provisoire = typeof d.motDePasseProvisoire === "string" && d.motDePasseProvisoire.length > 0
      ? hashPassword(String(d.motDePasseProvisoire))
      : null;
    const expiration = d.motDePasseExpireLe ? new Date(String(d.motDePasseExpireLe)) : null;
    const personalEmail = typeof d.personalEmail === "string" && d.personalEmail.trim()
      ? d.personalEmail.trim()
      : student?.personalEmail ?? null;
    const motDePasseCreation = provisoire ?? (d.passwordHash ? String(d.passwordHash) : "");
    await db.student.upsert({
      where: { id },
      create: {
        id,
        studentNumber: String(d.studentNumber ?? id),
        firstName: String(d.firstName ?? ""),
        lastName: String(d.lastName ?? ""),
        email: String(d.email ?? ""),
        personalEmail,
        passwordHash: motDePasseCreation,
        mustChangePassword: Boolean(provisoire),
        passwordExpiresAt: provisoire ? expiration : null,
        program: String(d.program ?? ""),
        level: String(d.level ?? ""),
        group: String(d.group ?? ""),
        profilDonnees: String(d.profilDonnees ?? "UNIVERSITE_LMD"),
        enrollmentStatus: String(d.enrollmentStatus ?? "INSCRIT"),
        startYear: String(d.startYear ?? ""),
      },
      update: {
        studentNumber: String(d.studentNumber ?? id),
        firstName: String(d.firstName ?? ""),
        lastName: String(d.lastName ?? ""),
        email: d.email !== undefined ? String(d.email) : student?.email ?? "",
        personalEmail,
        // Les champs académiques viennent d'inscriptionAnnuelle ; une synchro
        // d'identité ne les efface pas.
        program: d.program !== undefined ? String(d.program) : (student?.program ?? ""),
        level: d.level !== undefined ? String(d.level) : (student?.level ?? ""),
        group: d.group !== undefined ? String(d.group) : (student?.group ?? ""),
        profilDonnees: String(d.profilDonnees ?? student?.profilDonnees ?? "UNIVERSITE_LMD"),
        enrollmentStatus:
          d.enrollmentStatus !== undefined
            ? String(d.enrollmentStatus)
            : (student?.enrollmentStatus ?? "INSCRIT"),
        startYear: d.startYear !== undefined ? String(d.startYear) : (student?.startYear ?? ""),
        ...(provisoire
          ? { passwordHash: provisoire, mustChangePassword: true, passwordExpiresAt: expiration }
          : {}),
      },
    });
    if (provisoire) {
      // Nouveau mot de passe provisoire : toutes les sessions existantes sont fermées.
      await db.studentSession.updateMany({ where: { studentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await db.sessionChangementMotDePasse.deleteMany({ where: { acteurType: "ETUDIANT", acteurId: id } });
    }
    if (String(d.enrollmentStatus ?? "INSCRIT") !== "INSCRIT") {
      await db.studentSession.updateMany({ where: { studentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    return;
  }

  if (e.entite === "enseignant") {
    const id = e.idCentral;
    const teacher = await db.teacher.findUnique({ where: { id } });
    if (annulation) {
      if (teacher) await db.teacher.update({ where: { id }, data: { accountStatus: "SUSPENDU" } });
      await db.teacherSession.updateMany({ where: { teacherId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      return;
    }
    const provisoire = typeof d.motDePasseProvisoire === "string" && d.motDePasseProvisoire.length > 0
      ? hashPassword(String(d.motDePasseProvisoire))
      : null;
    const expiration = d.motDePasseExpireLe ? new Date(String(d.motDePasseExpireLe)) : null;
    const personalEmail = typeof d.personalEmail === "string" && d.personalEmail.trim()
      ? d.personalEmail.trim()
      : teacher?.personalEmail ?? null;
    const affiliationsJson = Array.isArray(d.affiliations) ? JSON.stringify(d.affiliations) : null;
    await db.teacher.upsert({
      where: { id },
      create: {
        id,
        teacherNumber: String(d.teacherNumber ?? id),
        firstName: String(d.firstName ?? ""),
        lastName: String(d.lastName ?? ""),
        email: String(d.email ?? ""),
        personalEmail,
        passwordHash: provisoire ?? (d.passwordHash ? String(d.passwordHash) : ""),
        mustChangePassword: Boolean(provisoire),
        passwordExpiresAt: provisoire ? expiration : null,
        roleCode: String(d.roleCode ?? "ENSEIGNANT"),
        gradeCode: d.gradeCode ? String(d.gradeCode) : null,
        accountStatus: String(d.accountStatus ?? "ACTIF"),
        profileDonnees: String(d.profilDonnees ?? "UNIVERSITE_LMD"),
        etablissement: d.etablissement ? String(d.etablissement) : null,
        faculte: d.faculte ? String(d.faculte) : null,
        departement: d.departement ? String(d.departement) : null,
        periode: d.periode ? String(d.periode) : null,
        affiliations: affiliationsJson,
      },
      update: {
        teacherNumber: String(d.teacherNumber ?? id),
        firstName: String(d.firstName ?? ""),
        lastName: String(d.lastName ?? ""),
        email: d.email !== undefined ? String(d.email) : teacher?.email ?? "",
        personalEmail,
        roleCode: String(d.roleCode ?? teacher?.roleCode ?? "ENSEIGNANT"),
        gradeCode: d.gradeCode !== undefined ? (d.gradeCode ? String(d.gradeCode) : null) : teacher?.gradeCode ?? null,
        accountStatus: String(d.accountStatus ?? teacher?.accountStatus ?? "ACTIF"),
        profileDonnees: String(d.profilDonnees ?? teacher?.profileDonnees ?? "UNIVERSITE_LMD"),
        etablissement: d.etablissement !== undefined ? (d.etablissement ? String(d.etablissement) : null) : teacher?.etablissement ?? null,
        faculte: d.faculte !== undefined ? (d.faculte ? String(d.faculte) : null) : teacher?.faculte ?? null,
        departement: d.departement !== undefined ? (d.departement ? String(d.departement) : null) : teacher?.departement ?? null,
        periode: d.periode !== undefined ? (d.periode ? String(d.periode) : null) : teacher?.periode ?? null,
        affiliations: d.affiliations !== undefined ? affiliationsJson : teacher?.affiliations ?? null,
        ...(provisoire
          ? { passwordHash: provisoire, mustChangePassword: true, passwordExpiresAt: expiration }
          : {}),
      },
    });
    if (provisoire) {
      await db.teacherSession.updateMany({ where: { teacherId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await db.sessionChangementMotDePasse.deleteMany({ where: { acteurType: "ENSEIGNANT", acteurId: id } });
    }
    return;
  }

  if (e.entite === "semaine") {
    const id = e.idCentral;
    if (annulation) {
      await db.semainePedagogique.updateMany({ where: { id }, data: { annule: true, annuleLe: new Date() } });
      return;
    }
    const data = {
      semestre: String(d.semestre ?? ""),
      numero: Number(d.numero),
      dateDebut: String(d.dateDebut ?? ""),
      dateFin: String(d.dateFin ?? ""),
      affichee: d.affichee !== undefined ? Boolean(d.affichee) : true,
      annule: false,
      annuleLe: null,
    };
    // Doublon naturel (même semestre et même numéro, autre identifiant) : conflit explicite.
    // Aucune suppression physique : la ligne existante est conservée et l'événement est marqué en conflit.
    const autre = await db.semainePedagogique.findUnique({
      where: { semestre_numero: { semestre: data.semestre, numero: data.numero } },
    });
    if (autre && autre.id !== id) {
      throw new ConflitDonnee("semaine deja presente pour ce semestre et ce numero");
    }
    await db.semainePedagogique.upsert({ where: { id }, create: { id, ...data }, update: data });
    return;
  }

  if (e.entite === "periodeSurveillance") {
    const id = e.idCentral;
    if (annulation) {
      await db.periodeSurveillance.updateMany({ where: { id }, data: { annule: true, active: false } });
      return;
    }
    const data = {
      libelle: String(d.libelle ?? ""),
      du: String(d.du ?? ""),
      au: String(d.au ?? ""),
      active: d.active !== undefined ? Boolean(d.active) : false,
      annule: false,
    };
    await db.periodeSurveillance.upsert({ where: { id }, create: { id, ...data }, update: data });
    return;
  }

  if (e.entite === "campagne") {
    const id = e.idCentral;
    if (annulation) {
      // Annulation par statut : campagne et filières conservées, marquées annulées.
      const quand = new Date();
      await db.filiere.updateMany({ where: { campagneId: id }, data: { annule: true, annuleLe: quand } });
      await db.campagne.updateMany({ where: { id }, data: { annule: true, annuleLe: quand } });
      return;
    }
    const niveaux = Array.isArray(d.niveauxConcernes)
      ? (d.niveauxConcernes as unknown[]).map(String).join(",")
      : String(d.niveauxConcernes ?? "");
    const data = {
      ouvertureLe: new Date(String(d.ouvertureLe)),
      clotureLe: new Date(String(d.clotureLe)),
      niveauxConcernes: niveaux,
      annule: false,
      annuleLe: null,
    };
    await db.campagne.upsert({ where: { id }, create: { id, ...data }, update: data });
    const filieres = Array.isArray(d.filieres) ? d.filieres : [];
    const existantes = await db.filiere.findMany({ where: { campagneId: id } });
    const gardees = new Set<string>();
    let position = 1;
    for (const f of filieres) {
      const item = f as Record<string, unknown>;
      const nom = String(item.nom ?? "");
      const idCentral = item.idCentral ? String(item.idCentral) : null;
      const pos = Number(item.position ?? position);
      const existante = existantes.find(
        (x) => (idCentral !== null && x.idCentral === idCentral) || x.nom === nom,
      );
      if (existante) {
        gardees.add(existante.id);
        await db.filiere.update({
          where: { id: existante.id },
          data: { nom, position: pos, idCentral: idCentral ?? existante.idCentral, annule: false, annuleLe: null },
        });
      } else {
        const creee = await db.filiere.create({
          data: { campagneId: id, nom, position: pos, idCentral },
        });
        gardees.add(creee.id);
      }
      position += 1;
    }
    // Filières retirées : marquées annulées, jamais supprimées.
    for (const x of existantes) {
      if (!gardees.has(x.id)) {
        await db.filiere.update({
          where: { id: x.id },
          data: { annule: true, annuleLe: new Date() },
        });
      }
    }
    return;
  }

  if (e.entite === "inscription") {
    const studentId = e.idCentral;
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    if (annulation) {
      await db.student.update({
        where: { id: studentId },
        data: { enrollmentStatus: "ANNULE", annule: true, annuleLe: new Date() },
      });
      return;
    }
    await db.student.update({
      where: { id: studentId },
      data: {
        annule: false,
        annuleLe: null,
        enrollmentStatus: String(d.enrollmentStatus ?? "INSCRIT"),
        program: d.program ? String(d.program) : student.program,
        level: d.level ? String(d.level) : student.level,
        group: d.group ? String(d.group) : student.group,
        startYear: d.startYear ? String(d.startYear) : student.startYear,
      },
    });
    return;
  }

  if (e.entite === "cours") {
    const id = e.idCentral;
    if (annulation) {
      await db.course.updateMany({ where: { id }, data: { annule: true, annuleLe: new Date() } });
      return;
    }
    const data = {
      code: String(d.code ?? id),
      title: String(d.title ?? ""),
      teacher: String(d.teacher ?? ""),
      credits: Number(d.credits ?? 0),
      semester: String(d.semester ?? ""),
      year: String(d.year ?? ""),
      description: String(d.description ?? ""),
      annule: false,
      annuleLe: null,
    };
    await db.course.upsert({
      where: { id },
      create: { id, ...data },
      update: data,
    });
    return;
  }

  if (e.entite === "affectation") {
    const teacherId = String(d.teacherId ?? "");
    const courseId = String(d.courseId ?? "");
    const teacher = await db.teacher.findUnique({ where: { id: teacherId } });
    const course = await db.course.findUnique({ where: { id: courseId } });
    if (!teacher || !course) throw new DependanceManquante("enseignant ou cours manquant");
    const groupCode = String(d.groupCode ?? "");
    const modality = String(d.modality ?? "CM");
    const academicYear = String(d.academicYear ?? "");
    const semester = String(d.semester ?? "");
    const existing = await db.teachingAssignment.findFirst({
      where: { teacherId, courseId, groupCode, modality, academicYear, semester },
    });
    if (annulation) {
      if (existing) {
        await db.teachingAssignment.update({
          where: { id: existing.id },
          data: { status: "REVOQUEE", annule: true, annuleLe: new Date() },
        });
      }
      return;
    }
    if (existing) {
      await db.teachingAssignment.update({
        where: { id: existing.id },
        data: {
          status: String(d.status ?? existing.status),
          responsibility: String(d.responsibility ?? existing.responsibility),
          permissionCodes: d.permissionCodes ? JSON.stringify(d.permissionCodes) : existing.permissionCodes,
          annule: false,
          annuleLe: null,
        },
      });
    } else {
      await db.teachingAssignment.create({
        data: {
          id: e.idCentral,
          idCentral: e.idCentral,
          teacherId,
          courseId,
          groupCode,
          modality,
          responsibility: String(d.responsibility ?? ""),
          academicYear,
          semester,
          status: String(d.status ?? ""),
          permissionCodes: d.permissionCodes ? JSON.stringify(d.permissionCodes) : "",
        },
      });
    }
    return;
  }

  if (e.entite === "emploiDuTemps") {
    const courseId = String(d.courseId ?? "");
    const course = await db.course.findUnique({ where: { id: courseId } });
    if (!course) throw new DependanceManquante("cours manquant");
    const id = e.idCentral;
    if (annulation) {
      await db.scheduleSlot.updateMany({ where: { id }, data: { cancelled: true } });
      return;
    }
    await db.scheduleSlot.upsert({
      where: { id },
      create: {
        id,
        courseId,
        week: Number(d.week),
        day: Number(d.day),
        start: String(d.start ?? ""),
        end: String(d.end ?? ""),
        kind: String(d.kind ?? ""),
        room: String(d.room ?? ""),
        teacher: String(d.teacher ?? ""),
        group: String(d.group ?? ""),
        semester: String(d.semester ?? ""),
        year: String(d.year ?? ""),
        cancelled: Boolean(d.cancelled ?? false),
        teacherId: d.teacherId ? String(d.teacherId) : null,
        groupeId: d.groupeId ? String(d.groupeId) : null,
      },
      update: {
        courseId,
        week: Number(d.week),
        day: Number(d.day),
        start: String(d.start ?? ""),
        end: String(d.end ?? ""),
        kind: String(d.kind ?? ""),
        room: String(d.room ?? ""),
        teacher: String(d.teacher ?? ""),
        group: String(d.group ?? ""),
        semester: String(d.semester ?? ""),
        year: String(d.year ?? ""),
        cancelled: Boolean(d.cancelled ?? false),
        teacherId: d.teacherId ? String(d.teacherId) : null,
        groupeId: d.groupeId ? String(d.groupeId) : null,
      },
    });
    return;
  }

  if (e.entite === "resultat") {
    const studentId = String(d.studentId ?? "");
    const courseId = String(d.courseId ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    const course = await db.course.findUnique({ where: { id: courseId } });
    if (!student || !course) throw new DependanceManquante("etudiant ou cours manquant");
    const year = String(d.year ?? "");
    const semester = String(d.semester ?? "");
    if (annulation) {
      await db.grade.updateMany({
        where: { studentId, courseId, year, semester },
        data: { annule: true, annuleLe: new Date() },
      });
      return;
    }
    const existing =
      (await db.grade.findUnique({ where: { idCentral: e.idCentral } })) ??
      (await db.grade.findFirst({ where: { studentId, courseId, year, semester } }));
    const statutCentral =
      d.status !== undefined ? (d.status === null ? null : String(d.status)) : (existing?.status ?? null);
    // publishedAt n'est accepté que si le central le fournit avec un statut validé/publié.
    const publie = statutPublie(statutCentral);
    const data = {
      cc: d.cc !== undefined ? (d.cc === null ? null : Number(d.cc)) : (existing?.cc ?? null),
      tp: d.tp !== undefined ? (d.tp === null ? null : Number(d.tp)) : (existing?.tp ?? null),
      value: d.value !== undefined ? (d.value === null ? null : Number(d.value)) : (existing?.value ?? null),
      retake: d.retake !== undefined ? (d.retake === null ? null : Number(d.retake)) : (existing?.retake ?? null),
      jury: d.jury !== undefined ? (d.jury === null ? null : Number(d.jury)) : (existing?.jury ?? null),
      // Coefficient et crédits : valeurs reçues du central, sans valeur par défaut inventée.
      coefficient: d.coefficient !== undefined && d.coefficient !== null ? Number(d.coefficient) : (existing?.coefficient as number),
      credits: d.credits !== undefined && d.credits !== null ? Number(d.credits) : (existing?.credits as number),
      final: d.final !== undefined ? (d.final === null ? null : Number(d.final)) : (existing?.final ?? null),
      status: statutCentral,
      validationCode:
        d.validationCode !== undefined
          ? (d.validationCode === null ? null : String(d.validationCode))
          : (existing?.validationCode ?? null),
      statutDefaillance: String(d.statutDefaillance ?? existing?.statutDefaillance ?? "NORMAL"),
      motifDefaillance: d.motifDefaillance !== undefined ? (d.motifDefaillance === null ? null : String(d.motifDefaillance)) : (existing?.motifDefaillance ?? null),
      sourceDefaillance: d.sourceDefaillance !== undefined ? (d.sourceDefaillance === null ? null : String(d.sourceDefaillance)) : (existing?.sourceDefaillance ?? null),
      publishedAt: publie
        ? (d.publishedAt ? new Date(String(d.publishedAt)) : (existing?.publishedAt ?? null))
        : null,
      idCentral: e.idCentral,
      targetType: d.targetType !== undefined ? (d.targetType === null ? null : String(d.targetType).trim().toUpperCase()) : (existing?.targetType ?? null),
      targetId: d.targetId !== undefined ? (d.targetId === null ? null : String(d.targetId)) : (existing?.targetId ?? null),
      ecueId: d.ecueId ? String(d.ecueId) : (existing?.ecueId ?? null),
      inscriptionId: d.inscriptionId ? String(d.inscriptionId) : (existing?.inscriptionId ?? null),
    };
    if (existing) {
      await db.grade.update({ where: { id: existing.id }, data: { ...data, annule: false, annuleLe: null } });
    } else {
      await db.grade.create({ data: { id: e.idCentral.startsWith("g") ? e.idCentral : undefined, studentId, courseId, year, semester, ...data, annule: false, annuleLe: null } });
    }
    return;
  }

  if (e.entite === "absence") {
    const studentId = String(d.studentId ?? e.idCentral.split(":")[0] ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    const date = new Date(d.date);
    if (annulation) {
      await db.absence.updateMany({ where: { studentId, date }, data: { annule: true } });
      return;
    }
    const existing = await db.absence.findFirst({ where: { studentId, date, start: String(d.start ?? ""), end: String(d.end ?? "") } });
    const data = {
      courseCode: d.courseCode ? String(d.courseCode) : null,
      ecueCode: d.ecueCode ? String(d.ecueCode) : null,
      modalite: d.modalite ? String(d.modalite) : null,
      statutLmd: d.statutLmd ? String(d.statutLmd) : null,
      enregistreeLe: d.enregistreeLe ? new Date(d.enregistreeLe) : null,
      justificatifCode: d.justificatifCode ? String(d.justificatifCode) : null,
      start: String(d.start ?? "08:00"),
      end: String(d.end ?? "10:00"),
      kind: String(d.kind ?? "CM"),
      justified: Boolean(d.justified ?? false),
      pending: Boolean(d.pending ?? false),
      reason: d.reason ? String(d.reason) : null,
    };
    if (existing) {
      await db.absence.update({ where: { id: existing.id }, data: { ...data, annule: false } });
    } else {
      await db.absence.create({ data: { studentId, date, ...data, annule: false } });
    }
    return;
  }

  if (e.entite === "convocation") {
    const studentId = String(d.studentId ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    const reference = d.reference ? String(d.reference) : e.idCentral;
    if (annulation) {
      await db.convocation.updateMany({ where: { reference }, data: { status: "Annulée" } });
      return;
    }
    const existing = await db.convocation.findFirst({ where: { reference } });
    const data = {
      date: d.date ? new Date(d.date) : new Date(),
      location: String(d.location ?? ""),
      object: String(d.object ?? "Conseil de discipline"),
      status: String(d.status ?? "Programmée"),
      origin: d.origin ? String(d.origin) : null,
      convenedBy: d.convenedBy ? String(d.convenedBy) : null,
      deadline: d.deadline ? new Date(d.deadline) : null,
    };
    if (existing) {
      await db.convocation.update({ where: { id: existing.id }, data });
    } else {
      await db.convocation.create({ data: { studentId, reference, ...data } });
    }
    return;
  }

  if (e.entite === "sanction") {
    const studentId = String(d.studentId ?? "");
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw new DependanceManquante("etudiant manquant");
    const reference = d.reference ? String(d.reference) : e.idCentral;
    if (annulation) {
      await db.sanction.updateMany({ where: { reference }, data: { status: "Annulée" } });
      return;
    }
    const existing = await db.sanction.findFirst({ where: { reference } });
    const data = {
      date: d.date ? new Date(d.date) : new Date(),
      motif: String(d.motif ?? ""),
      decision: String(d.decision ?? ""),
      status: String(d.status ?? "Active"),
      detailedMotif: d.detailedMotif ? String(d.detailedMotif) : null,
      startDate: d.startDate ? new Date(d.startDate) : null,
      endDate: d.endDate ? new Date(d.endDate) : null,
      appealDelay: d.appealDelay ? String(d.appealDelay) : null,
    };
    if (existing) {
      await db.sanction.update({ where: { id: existing.id }, data });
    } else {
      await db.sanction.create({ data: { studentId, reference, ...data } });
    }
    return;
  }

  if (e.entite === "annonce") {
    const id = e.idCentral;
    if (annulation) {
      await db.announcement.updateMany({ where: { id }, data: { annule: true } });
      return;
    }
    await db.announcement.upsert({
      where: { id },
      create: {
        id,
        title: String(d.title ?? ""),
        body: String(d.body ?? ""),
        publishedAt: d.publishedAt ? new Date(d.publishedAt) : new Date(),
        category: String(d.category ?? "INFORMATION"),
        audience: String(d.audience ?? "STUDENT"),
        program: d.program ? String(d.program) : null,
        level: d.level ? String(d.level) : null,
        group: d.group ? String(d.group) : null,
        attachmentName: d.attachmentName ? String(d.attachmentName) : null,
        attachmentSize: d.attachmentSize ? Number(d.attachmentSize) : null,
        attachmentUrl: d.attachmentUrl ? String(d.attachmentUrl) : null,
        actionLabel: d.actionLabel ? String(d.actionLabel) : null,
        actionUrl: d.actionUrl ? String(d.actionUrl) : null,
        pinned: d.pinned === true,
        pinnedUntil: d.pinnedUntil ? new Date(d.pinnedUntil) : null,
        annule: false,
      },
      update: {
        title: String(d.title ?? ""),
        body: String(d.body ?? ""),
        publishedAt: d.publishedAt ? new Date(d.publishedAt) : new Date(),
        category: String(d.category ?? "INFORMATION"),
        audience: String(d.audience ?? "STUDENT"),
        program: d.program ? String(d.program) : null,
        level: d.level ? String(d.level) : null,
        group: d.group ? String(d.group) : null,
        attachmentName: d.attachmentName ? String(d.attachmentName) : null,
        attachmentSize: d.attachmentSize ? Number(d.attachmentSize) : null,
        attachmentUrl: d.attachmentUrl ? String(d.attachmentUrl) : null,
        actionLabel: d.actionLabel ? String(d.actionLabel) : null,
        actionUrl: d.actionUrl ? String(d.actionUrl) : null,
        pinned: d.pinned === true,
        pinnedUntil: d.pinnedUntil ? new Date(d.pinnedUntil) : null,
        annule: false,
      },
    });
    return;
  }

  if (e.entite === "affectationCentrale") {
    const id = e.idCentral;
    if (annulation) {
      await db.affectationCentrale.updateMany({ where: { id }, data: { statut: "revoquee" } });
      return;
    }
    const data = {
      studentId: String(d.studentId ?? ""),
      ue: String(d.ue ?? ""),
      ueTitre: String(d.ueTitre ?? ""),
      type: String(d.type ?? "TP"),
      groupes: typeof d.groupes === "string" ? d.groupes : JSON.stringify(Array.isArray(d.groupes) ? d.groupes : []),
      responsableId: String(d.responsableId ?? ""),
      responsableNom: String(d.responsableNom ?? ""),
      du: String(d.du ?? ""),
      au: String(d.au ?? ""),
      statut: String(d.statut ?? "active"),
    };
    await db.affectationCentrale.upsert({ where: { id }, create: { id, ...data }, update: data });
    return;
  }

  if (e.entite === "surveillance") {
    const id = e.idCentral;
    if (annulation) {
      await db.surveillanceCentrale.updateMany({ where: { id }, data: { annule: true } });
      return;
    }
    const data = {
      studentId: String(d.studentId ?? ""),
      teacherId: d.teacherId ? String(d.teacherId) : null,
      intitule: String(d.intitule ?? ""),
      ue: String(d.ue ?? ""),
      ueTitre: String(d.ueTitre ?? ""),
      date: String(d.date ?? ""),
      debut: String(d.debut ?? ""),
      fin: String(d.fin ?? ""),
      salle: String(d.salle ?? ""),
      effectif: Number(d.effectif ?? 0),
      surveillants: typeof d.surveillants === "string" ? d.surveillants : JSON.stringify(Array.isArray(d.surveillants) ? d.surveillants : []),
      consignes: String(d.consignes ?? ""),
    };
    await db.surveillanceCentrale.upsert({ where: { id }, create: { id, ...data, annule: false }, update: { ...data, annule: false } });
    return;
  }

  if (e.entite === "presence") {
    const surveillanceId = String(d.surveillanceId ?? "");
    const etudiantId = String(d.etudiantId ?? "");
    if (annulation) {
      await db.presenceSurveillance.updateMany({ where: { surveillanceId, etudiantId }, data: { annule: true } });
      return;
    }
    const data = {
      statut: String(d.statut ?? "PRESENT"),
      enregistrePar: String(d.enregistrePar ?? ""),
    };
    await db.presenceSurveillance.upsert({
      where: { surveillanceId_etudiantId: { surveillanceId, etudiantId } },
      create: { surveillanceId, etudiantId, ...data, annule: false },
      update: { ...data, annule: false },
    });
    return;
  }

  if (e.entite === "incident") {
    const id = e.idCentral;
    if (annulation) {
      await db.incidentSurveillance.updateMany({ where: { id }, data: { annule: true } });
      return;
    }
    const data = {
      surveillanceId: String(d.surveillanceId ?? ""),
      texte: String(d.texte ?? ""),
      pieceJointeId: d.pieceJointeId ? String(d.pieceJointeId) : null,
      creePar: String(d.creePar ?? ""),
    };
    await db.incidentSurveillance.upsert({
      where: { id },
      create: { id, ...data, annule: false },
      update: { ...data, annule: false },
    });
    return;
  }

  if (e.entite === "signalement") {
    const reference = String(d.reference ?? e.idCentral);
    const existant = await db.scheduleChangeRequest.findUnique({ where: { reference } });
    if (existant) return;
    await db.scheduleChangeRequest.create({
      data: {
        reference,
        slotId: String(d.slotId),
        teacherId: String(d.teacherId),
        type: String(d.type),
        motif: String(d.motif),
        status: String(d.status ?? "EN_ATTENTE"),
        proposedRoom: d.proposedRoom ?? null,
        proposedDay: d.proposedDay ?? null,
        proposedStart: d.proposedStart ?? null,
        proposedEnd: d.proposedEnd ?? null,
        makeupInfo: d.makeupInfo ?? null,
      },
    });
    return;
  }
}

async function rejouerEnAttente() {
  if (rejeuEnCours) return;
  rejeuEnCours = true;
  try {
    let changed = true;
    while (changed) {
      changed = false;
      const enAttente = await db.syncEvenementEntrant.findMany({
        where: { statut: "en_attente" },
        orderBy: { dateReception: "asc" },
      });
      for (const row of enAttente) {
        const e: EvenementEntrantInput = {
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
        try {
          const applique = await db.$transaction(async (tx) => {
            const actuel = await tx.syncEvenementEntrant.findUnique({
              where: { idEvenement: row.idEvenement },
            });
            if (!actuel || actuel.statut !== "en_attente") return false;
            await appliquerSurTables(e, tx);
            await tx.syncEvenementEntrant.update({
              where: { idEvenement: row.idEvenement },
              data: { statut: "applique" },
            });
            return true;
          });
          changed = changed || applique;
        } catch (err: any) {
          if (err?.name === "DependanceManquante") {
            // reste en attente
          } else if (err?.name === "ConflitDonnee") {
            await db.syncEvenementEntrant.update({
              where: { idEvenement: row.idEvenement },
              data: { statut: "conflit" },
            });
          } else {
            throw err;
          }
        }
      }
    }
  } finally {
    rejeuEnCours = false;
  }
}

export async function recevoirEvenement(e: EvenementEntrantInput): Promise<ResultatReception> {
  await rejouerEnAttente();

  for (let tentative = 0; ; tentative += 1) {
    try {
      const resultat = await db.$transaction(
        async (tx): Promise<ResultatReception> => {
          const existant = await tx.syncEvenementEntrant.findUnique({
            where: { idEvenement: e.idEvenement },
          });
          if (existant) return { statut: "doublon", idEvenement: e.idEvenement };

          const current = await lireEntite(e.entite, e.idCentral, tx);
          // Journal et détection de conflit : sans aucun secret (mot de passe, empreinte).
          const eJournal = { ...e, donnees: sansSecrets(e.donnees) };
          const application = appliquerEvenement(current, eJournal, new Date().toISOString());

          await tx.syncEvenementEntrant.create({
            data: {
              idEvenement: e.idEvenement,
              entite: e.entite,
              idCentral: e.idCentral,
              version: e.version,
              date: e.date,
              operation: e.operation,
              donnees: eJournal.donnees as any,
              auteur: e.auteur ?? null,
              annule: e.annule ?? e.operation === "annuler",
              statut: application.statut,
            },
          });

          let statut: ResultatReception["statut"] = application.statut;
          if (statut === "applique" || statut === "annulation") {
            try {
              await appliquerSurTables(e, tx);
            } catch (error) {
              if (error instanceof ConflitDonnee) {
                statut = "conflit";
              } else if (error instanceof DependanceManquante) {
                statut = "en_attente";
              } else {
                throw error;
              }
              await tx.syncEvenementEntrant.update({
                where: { idEvenement: e.idEvenement },
                data: { statut },
              });
            }
          }

          return {
            statut,
            idEvenement: e.idEvenement,
            conflit: application.conflit,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      await rejouerEnAttente();
      return resultat;
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2002"
      ) {
        const evenementExistant = await db.syncEvenementEntrant.findUnique({
          where: { idEvenement: e.idEvenement },
        });
        if (evenementExistant) {
          return { statut: "doublon", idEvenement: e.idEvenement };
        }
      }
      if (
        tentative < 2 &&
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2034"
      ) {
        continue;
      }
      throw error;
    }
  }
}

export type ElementSortantInput = {
  cle: string;
  entite: string;
  idCentral?: string;
  operation: OperationSync;
  donnees: Record<string, unknown>;
  creeLe?: string;
};

export async function enqueuerSortant(input: ElementSortantInput, client: any = db) {
  return client.syncFileSortante.upsert({
    where: { cle: input.cle },
    create: {
      cle: input.cle,
      entite: input.entite,
      idCentral: input.idCentral ?? null,
      operation: input.operation,
      donnees: input.donnees as any,
      creeLe: input.creeLe ? new Date(input.creeLe) : new Date(),
    },
    update: {},
  });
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

/** Pagination de la file sortante : bornes (un seul élément = petites pages). */
export const FILE_SORTANTE_DEFAUT = 200;
export const FILE_SORTANTE_MAX = 1000;

export type OptionsFileSortante = { limite?: number; apres?: string | null };

export type PageFileSortante = {
  elements: Awaited<ReturnType<typeof db.syncFileSortante.findMany>>;
  /** Identifiant à passer en `apres` pour la page suivante, ou null en fin de file. */
  prochain: string | null;
};

function bornerLimite(limite: number | undefined): number {
  if (limite === undefined || !Number.isFinite(limite)) return FILE_SORTANTE_DEFAUT;
  return Math.min(Math.max(Math.trunc(limite), 1), FILE_SORTANTE_MAX);
}

/**
 * Page de la file sortante non acquittée, ordonnée par création puis id.
 * `apres` est l'identifiant du dernier élément de la page précédente.
 */
/** Curseur `apres` inconnu : la route répond 400. */
export class CurseurInconnu extends Error {
  constructor() {
    super("Curseur inconnu");
    this.name = "CurseurInconnu";
  }
}

export async function listerPageSortante(options: OptionsFileSortante = {}): Promise<PageFileSortante> {
  const limite = bornerLimite(options.limite);
  if (options.apres) {
    const existe = await db.syncFileSortante.findUnique({
      where: { id: options.apres },
      select: { id: true },
    });
    if (!existe) throw new CurseurInconnu();
  }
  const rows = await db.syncFileSortante.findMany({
    where: { statut: { not: "acquitte" } },
    orderBy: [{ creeLe: "asc" }, { id: "asc" }],
    take: limite + 1,
    ...(options.apres ? { cursor: { id: options.apres }, skip: 1 } : {}),
  });
  const elements = rows.slice(0, limite);
  const prochain = rows.length > limite ? (elements[elements.length - 1]?.id ?? null) : null;
  return { elements, prochain };
}

export async function listerAReenvoyer(options: OptionsFileSortante = {}) {
  const { elements } = await listerPageSortante(options);
  return elements;
}

export async function reinitialiserEnvoyeNonAcquittes() {
  return db.syncFileSortante.updateMany({
    where: { statut: "envoye" },
    data: { statut: "en_attente" },
  });
}

export { appliquerModificationLocale };
