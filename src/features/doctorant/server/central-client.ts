/**
 * Interface unique vers le système central (affectations, surveillances,
 * évaluations TP, notes, audit). Implémentation par défaut : base locale
 * (Prisma). L'implémentation HTTP est désactivée par défaut ; activer avec
 * CENTRAL_CLIENT=http et CENTRAL_API_URL=https://… .
 */

import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ErreurApi } from "@/features/encadrement/server/http";
import { enqueuerSortant } from "@/features/synchronisation/server/sync-service";
import type { AffectationView, SurveillanceView } from "../domain/capacites";
import { getConfigCentrale } from "@/lib/central/config";
import { lireConfigurationLocale } from "@/lib/configuration-locale";
import { optionsAccueilPour, type OptionsAccueil } from "@/lib/options-accueil";

export type { OptionsAccueil };

export type EvaluationTpView = {
  id: string;
  responsable_id: string;
  ue: string;
  ueTitre: string;
  type: "TP";
  groupe: string;
  intitule: string;
  etudiants: { id: string; matricule: string; nom: string }[];
  notes: Record<string, number | null>;
  statut: "a_saisir" | "enregistre" | "soumis";
  enregistre_le: string | null;
  soumis_le: string | null;
  /** Année et semestre centraux de l'évaluation (null si absents). */
  annee?: string | null;
  semestre?: string | null;
};

export type IncidentView = {
  id: string;
  surveillanceId: string;
  texte: string;
  pieceJointeId: string | null;
  creeLe: string;
};

export type MetaNote = {
  acteurId: string;
  acteurRole: "enseignant" | "etudiant";
  affectationId?: string | null;
};

export type CentralClient = {
  readonly mode: "local" | "http";
  getOptions(studentId: string): Promise<OptionsAccueil>;
  getAffectations(studentId: string, statut?: string | null): Promise<AffectationView[]>;
  getSurveillances(studentId: string, filtres?: { du?: string | null; au?: string | null }): Promise<SurveillanceView[]>;
  getSurveillancesEnseignant(teacherId: string): Promise<SurveillanceView[]>;
  getEvaluationsTp(studentId: string, filtres?: { ue?: string; type?: string; groupe?: string }): Promise<EvaluationTpView[]>;
  getEvaluation(id: string): Promise<EvaluationTpView | null>;
  enregistrerNotes(evaluationId: string, notes: Record<string, number | null>, meta: MetaNote): Promise<EvaluationTpView>;
  soumettreEvaluation(evaluationId: string, meta: MetaNote): Promise<EvaluationTpView>;
  getPresences(surveillanceId: string): Promise<Record<string, "PRESENT" | "ABSENT">>;
  enregistrerPresences(
    surveillanceId: string,
    presences: Record<string, "PRESENT" | "ABSENT">,
    acteurId: string,
  ): Promise<Record<string, "PRESENT" | "ABSENT">>;
  getIncidents(surveillanceId: string): Promise<IncidentView[]>;
  signalerIncident(
    surveillanceId: string,
    texte: string,
    pieceJointeId: string | null,
    acteurId: string,
  ): Promise<IncidentView>;
};

function parseJson<T>(raw: string | null | undefined, defaut: T): T {
  if (!raw) return defaut;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return defaut;
  }
}

function affectationView(r: {
  id: string;
  ue: string;
  ueTitre: string;
  type: string;
  groupes: string;
  responsableId: string;
  responsableNom: string;
  du: string;
  au: string;
  statut: string;
}): AffectationView {
  return {
    id: r.id,
    ue: r.ue,
    ueTitre: r.ueTitre,
    type: r.type === "TP" ? "TP" : "TD",
    groupes: parseJson<string[]>(r.groupes, []),
    responsable: { id: r.responsableId, nom: r.responsableNom },
    du: r.du,
    au: r.au,
    statut: r.statut as AffectationView["statut"],
  };
}

function surveillanceView(r: {
  id: string;
  intitule: string;
  ue: string;
  ueTitre: string;
  date: string;
  debut: string;
  fin: string;
  salle: string;
  effectif: number;
  surveillants: string;
  consignes: string;
}): SurveillanceView {
  return {
    id: r.id,
    intitule: r.intitule,
    ue: r.ue,
    ueTitre: r.ueTitre,
    date: r.date,
    debut: r.debut,
    fin: r.fin,
    salle: r.salle,
    effectif: r.effectif,
    surveillants: parseJson<string[]>(r.surveillants, []),
    consignes: r.consignes,
  };
}

/** Étudiants d'une évaluation : relation EvaluationEtudiant d'abord, liste JSON ensuite. */
async function etudiantsDeEvaluation(r: { id: string; etudiants: string }): Promise<{ id: string; matricule: string; nom: string }[]> {
  const liens = await db.evaluationEtudiant.findMany({
    where: { evaluationId: r.id },
    // Identité seule : jamais passwordHash ni les autres colonnes de Student.
    select: {
      student: { select: { id: true, studentNumber: true, firstName: true, lastName: true } },
    },
    orderBy: [{ student: { studentNumber: "asc" } }, { id: "asc" }],
  });
  if (liens.length > 0) {
    return liens.map((l) => ({
      id: l.student.id,
      matricule: l.student.studentNumber,
      nom: `${l.student.firstName} ${l.student.lastName}`.trim(),
    }));
  }
  return parseJson(r.etudiants, []);
}

async function evaluationView(
  r: {
    id: string;
    responsableId: string;
    ue: string;
    ueTitre: string;
    type: string;
    groupe: string;
    intitule: string;
    etudiants: string;
    statut: string;
    enregistreLe: Date | null;
    soumisLe: Date | null;
    annee?: { code: string } | null;
    semestre?: { code: string } | null;
  },
): Promise<EvaluationTpView> {
  const etudiants = await etudiantsDeEvaluation(r);
  const notesRows = await db.noteEvaluation.findMany({ where: { evaluationId: r.id, annule: false } });
  const notes: Record<string, number | null> = {};
  for (const etu of etudiants) notes[etu.id] = null;
  for (const n of notesRows) notes[n.etudiantId] = n.valeur;
  return {
    id: r.id,
    responsable_id: r.responsableId,
    ue: r.ue,
    ueTitre: r.ueTitre,
    type: "TP",
    groupe: r.groupe,
    intitule: r.intitule,
    etudiants,
    notes,
    statut: r.statut === "soumis" ? "soumis" : r.statut === "enregistre" ? "enregistre" : "a_saisir",
    enregistre_le: r.enregistreLe ? r.enregistreLe.toISOString() : null,
    soumis_le: r.soumisLe ? r.soumisLe.toISOString() : null,
    annee: r.annee?.code ?? null,
    semestre: r.semestre?.code ?? null,
  };
}

const STATUTS_CENTRAUX_VERROU = new Set([
  "en_controle",
  "validee",
  "publiee",
  "annulee",
]);

/** Saisie verrouillée dès en_controle (ou validé/publié), sauf rejet. */
function saisieVerrouillee(r: { statut: string; statutCentral: string | null }): boolean {
  const central = r.statutCentral?.trim() || null;
  if (central === "rejetee") return false;
  return r.statut === "soumis" || (central !== null && STATUTS_CENTRAUX_VERROU.has(central));
}

class LocalCentralClient implements CentralClient {
  readonly mode = "local" as const;

  async getOptions(studentId: string): Promise<OptionsAccueil> {
    const [etu, configuration] = await Promise.all([
      db.student.findUnique({
        where: { id: studentId },
        select: { studentNumber: true },
      }),
      lireConfigurationLocale(),
    ]);
    const extra = configuration?.extra;
    const options =
      extra && typeof extra === "object" && !Array.isArray(extra)
        ? (extra as Record<string, unknown>).optionsAccueil
        : null;
    return optionsAccueilPour(options, etu?.studentNumber ?? null);
  }

  async getAffectations(studentId: string, statut?: string | null): Promise<AffectationView[]> {
    const rows = await db.affectationCentrale.findMany({
      where: { studentId, ...(statut ? { statut } : {}) },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return rows.map(affectationView);
  }

  async getSurveillances(
    studentId: string,
    filtres: { du?: string | null; au?: string | null } = {},
  ): Promise<SurveillanceView[]> {
    const rows = await db.surveillanceCentrale.findMany({
      where: {
        annule: false,
        studentId,
        ...(filtres.du || filtres.au
          ? { date: { ...(filtres.du ? { gte: filtres.du } : {}), ...(filtres.au ? { lte: filtres.au } : {}) } }
          : {}),
      },
      orderBy: [{ date: "asc" }, { debut: "asc" }],
    });
    return rows.map(surveillanceView);
  }

  async getSurveillancesEnseignant(teacherId: string): Promise<SurveillanceView[]> {
    const rows = await db.surveillanceCentrale.findMany({
      where: { teacherId, annule: false },
      orderBy: [{ date: "asc" }, { debut: "asc" }],
    });
    return rows.map(surveillanceView);
  }

  async getEvaluationsTp(
    studentId: string,
    filtres: { ue?: string; type?: string; groupe?: string } = {},
  ): Promise<EvaluationTpView[]> {
    if (filtres.type && filtres.type !== "TP") return [];
    const affs = (await this.getAffectations(studentId)).filter(
      (a) => a.type === "TP" && (a.statut === "active" || a.statut === "a_venir"),
    );
    if (affs.length === 0) return [];
    const rows = await db.evaluationCentrale.findMany({
      where: { type: "TP", annule: false },
      include: { annee: { select: { code: true } }, semestre: { select: { code: true } } },
      orderBy: { id: "asc" },
    });
    const autorisees = rows.filter((r) =>
      affs.some(
        (a) =>
          a.ue === r.ue &&
          a.groupes.includes(r.groupe) &&
          (!filtres.ue || a.ue === filtres.ue) &&
          (!filtres.groupe || r.groupe === filtres.groupe),
      ),
    );
    return Promise.all(autorisees.map(evaluationView));
  }

  async getEvaluation(id: string): Promise<EvaluationTpView | null> {
    const r = await db.evaluationCentrale.findUnique({
      where: { id },
      include: { annee: { select: { code: true } }, semestre: { select: { code: true } } },
    });
    return r && !r.annule ? evaluationView(r) : null;
  }

  async enregistrerNotes(
    evaluationId: string,
    notes: Record<string, number | null>,
    meta: MetaNote,
  ): Promise<EvaluationTpView> {
    const r = await db.evaluationCentrale.findUnique({ where: { id: evaluationId } });
    if (!r || r.annule) throw new ErreurApi(404, "EVALUATION_INTROUVABLE", "Cette évaluation n'existe pas.");
    if (saisieVerrouillee(r)) {
      throw new ErreurApi(409, "EVALUATION_VERROUILLEE", "La saisie est verrouillée : cette évaluation est en contrôle ou validée.");
    }
    const etudiants = await etudiantsDeEvaluation(r);
    const maintenant = new Date();
    await db.$transaction(async (tx) => {
      for (const etu of etudiants) {
        const v = notes[etu.id];
        if (v !== undefined && v !== null) {
          if (typeof v !== "number" || Number.isNaN(v) || v < 0 || v > 20) {
            throw new ErreurApi(422, "VALIDATION", "Les notes sont comprises entre 0 et 20.");
          }
        }
        const valeur = v === undefined || v === null ? null : Math.round(v * 100) / 100;
        await tx.noteEvaluation.upsert({
          where: { evaluationId_etudiantId: { evaluationId, etudiantId: etu.id } },
          create: { evaluationId, etudiantId: etu.id, valeur, updatedBy: meta.acteurId },
          update: { valeur, updatedBy: meta.acteurId },
        });
      }
      await tx.evaluationCentrale.update({
        where: { id: evaluationId },
        data: { statut: "enregistre", enregistreLe: maintenant, enregistrePar: meta.acteurId },
      });
      await tx.auditNote.create({
        data: {
          evaluationId,
          action: "enregistrer",
          acteurId: meta.acteurId,
          acteurRole: meta.acteurRole,
          affectationId: meta.affectationId ?? null,
          details: JSON.stringify(notes).slice(0, 2000),
        },
      });
      await enqueuerSortant(
        {
          cle: `note:${evaluationId}:${randomUUID()}`,
          entite: "note",
          idCentral: evaluationId,
          operation: "mettre_a_jour",
          donnees: {
            evaluationId: r.id,
            teacherId: meta.acteurId,
            code: r.ue,
            course: r.ueTitre,
            group: r.groupe,
            evaluation: r.intitule,
            type: r.type,
            version: r.version,
            session: r.session,
            sequence: r.sequence,
            targetType: r.targetType,
            targetId: r.targetId,
            statut: "recue",
            notes: etudiants.map((etu) => ({ etudiantId: etu.id, valeur: notes[etu.id] ?? null })),
          },
        },
        tx,
      );
    });
    return (await this.getEvaluation(evaluationId))!;
  }

  async soumettreEvaluation(evaluationId: string, meta: MetaNote): Promise<EvaluationTpView> {
    const r = await db.evaluationCentrale.findUnique({ where: { id: evaluationId } });
    if (!r || r.annule) throw new ErreurApi(404, "EVALUATION_INTROUVABLE", "Cette évaluation n'existe pas.");
    if (saisieVerrouillee(r)) {
      throw new ErreurApi(409, "EVALUATION_VERROUILLEE", "La saisie est verrouillée : cette évaluation est en contrôle ou validée.");
    }
    const maintenant = new Date();
    const etudiants = await etudiantsDeEvaluation(r);
    const notesRows = await db.noteEvaluation.findMany({ where: { evaluationId } });
    const notes: Record<string, number | null> = {};
    for (const etu of etudiants) notes[etu.id] = null;
    for (const n of notesRows) notes[n.etudiantId] = n.valeur;
    await db.$transaction(async (tx) => {
      await tx.evaluationCentrale.update({
        where: { id: evaluationId },
        data: { statut: "soumis", soumisLe: maintenant, soumisPar: meta.acteurId },
      });
      await tx.auditNote.create({
        data: {
          evaluationId,
          action: "soumettre",
          acteurId: meta.acteurId,
          acteurRole: meta.acteurRole,
          details: "",
        },
      });
      await enqueuerSortant(
        {
          cle: `note:${evaluationId}:${randomUUID()}`,
          entite: "note",
          idCentral: evaluationId,
          operation: "mettre_a_jour",
          donnees: {
            evaluationId: r.id,
            teacherId: meta.acteurId,
            code: r.ue,
            course: r.ueTitre,
            group: r.groupe,
            evaluation: r.intitule,
            type: r.type,
            version: r.version,
            session: r.session,
            sequence: r.sequence,
            targetType: r.targetType,
            targetId: r.targetId,
            statut: "en_controle",
            notes: etudiants.map((etu) => ({ etudiantId: etu.id, valeur: notes[etu.id] ?? null })),
          },
        },
        tx,
      );
    });
    return (await this.getEvaluation(evaluationId))!;
  }

  async getPresences(surveillanceId: string) {
    const rows = await db.presenceSurveillance.findMany({ where: { surveillanceId, annule: false } });
    const res: Record<string, "PRESENT" | "ABSENT"> = {};
    for (const r of rows) res[r.etudiantId] = r.statut === "ABSENT" ? "ABSENT" : "PRESENT";
    return res;
  }

  async enregistrerPresences(
    surveillanceId: string,
    presences: Record<string, "PRESENT" | "ABSENT">,
    acteurId: string,
  ) {
    await db.$transaction(async (tx) => {
      for (const [etudiantId, statut] of Object.entries(presences)) {
        await tx.presenceSurveillance.upsert({
          where: { surveillanceId_etudiantId: { surveillanceId, etudiantId } },
          create: { surveillanceId, etudiantId, statut, enregistrePar: acteurId },
          update: { statut, enregistrePar: acteurId, enregistreLe: new Date() },
        });
      }
      await enqueuerSortant(
        {
          cle: `presence:${surveillanceId}:${randomUUID()}`,
          entite: "presence",
          idCentral: surveillanceId,
          operation: "mettre_a_jour",
          donnees: {
            surveillanceId,
            acteurId,
            entries: Object.entries(presences).map(([etudiantId, statut]) => ({ etudiantId, statut })),
          },
        },
        tx,
      );
    });
    return this.getPresences(surveillanceId);
  }

  async getIncidents(surveillanceId: string): Promise<IncidentView[]> {
    const rows = await db.incidentSurveillance.findMany({
      where: { surveillanceId, annule: false },
      orderBy: { creeLe: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      surveillanceId: r.surveillanceId,
      texte: r.texte,
      pieceJointeId: r.pieceJointeId,
      creeLe: r.creeLe.toISOString(),
    }));
  }

  async signalerIncident(
    surveillanceId: string,
    texte: string,
    pieceJointeId: string | null,
    acteurId: string,
  ): Promise<IncidentView> {
    const t = texte.trim();
    if (!t) throw new ErreurApi(422, "VALIDATION", "Décrivez l'incident.");
    const r = await db.$transaction(async (tx) => {
      const cree = await tx.incidentSurveillance.create({
        data: { surveillanceId, texte: t.slice(0, 1000), pieceJointeId, creePar: acteurId },
      });
      await enqueuerSortant(
        {
          cle: `incident:${cree.id}`,
          entite: "incident",
          idCentral: cree.id,
          operation: "creer",
          donnees: { surveillanceId, texte: cree.texte, pieceJointeId, creePar: acteurId },
        },
        tx,
      );
      return cree;
    });
    return {
      id: r.id,
      surveillanceId: r.surveillanceId,
      texte: r.texte,
      pieceJointeId: r.pieceJointeId,
      creeLe: r.creeLe.toISOString(),
    };
  }
}

/** Client HTTP central — désactivé par défaut, sans configuration réseau dans ce dépôt. */
/** Client HTTP central — désactivé par défaut, commutable par CENTRAL_CLIENT=http. */
export class HttpCentralClient implements CentralClient {
  readonly mode = "http" as const;
  private base: string;
  private timeoutMs: number;
  private apiKey: string;

  constructor(
    base = getConfigCentrale().baseUrl,
    timeoutMs = getConfigCentrale().timeoutMs,
    apiKey = getConfigCentrale().apiKey,
  ) {
    this.base = base.replace(/\/+$/, "");
    this.timeoutMs = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 8000;
    this.apiKey = apiKey;
  }

  private async requete<T>(methode: string, chemin: string, corps?: unknown): Promise<T> {
    if (!this.base) {
      throw new ErreurApi(503, "CENTRAL_INDISPONIBLE", "Le système central n'est pas configuré (CENTRAL_API_URL absent).");
    }
    const controleur = new AbortController();
    const minuteur = setTimeout(() => controleur.abort(), this.timeoutMs);
    let reponse: Response;
    try {
      reponse = await fetch(`${this.base}${chemin}`, {
        method: methode,
        headers: {
          Accept: "application/json",
          ...(corps !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
          // Toute écriture directe porte une clé d'idempotence (Q11).
          ...(methode !== "GET" && methode !== "HEAD"
            ? { "Idempotency-Key": crypto.randomUUID() }
            : {}),
        },
        body: corps !== undefined ? JSON.stringify(corps) : undefined,
        signal: controleur.signal,
        cache: "no-store",
      });
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") {
        throw new ErreurApi(504, "CENTRAL_DELAI_DEPASSE", "Le système central n'a pas répondu à temps.");
      }
      throw new ErreurApi(502, "CENTRAL_INJOIGNABLE", "Le système central est injoignable.");
    } finally {
      clearTimeout(minuteur);
    }
    let data: unknown = null;
    const texteReponse = await reponse.text();
    if (texteReponse) {
      try {
        data = JSON.parse(texteReponse);
      } catch {
        data = null;
      }
    }
    if (!reponse.ok) {
      const err = (data as { erreur?: { code?: string; message?: string } } | null)?.erreur;
      const status = reponse.status >= 400 && reponse.status < 600 ? reponse.status : 502;
      throw new ErreurApi(status, err?.code ?? "CENTRAL_ERREUR", err?.message ?? `Le système central a répondu ${reponse.status}.`);
    }
    return data as T;
  }

  async getOptions(studentId: string) {
    return this.requete<OptionsAccueil>("GET", `/etudiants/${encodeURIComponent(studentId)}/options`);
  }
  async getAffectations(studentId: string, statut?: string | null) {
    const p = new URLSearchParams();
    if (statut) p.set("statut", statut);
    const qs = p.toString() ? `?${p.toString()}` : "";
    return this.requete<AffectationView[]>("GET", `/etudiants/${encodeURIComponent(studentId)}/affectations${qs}`);
  }
  async getSurveillances(studentId: string, filtres: { du?: string | null; au?: string | null } = {}) {
    const p = new URLSearchParams();
    if (filtres.du) p.set("du", filtres.du);
    if (filtres.au) p.set("au", filtres.au);
    const qs = p.toString() ? `?${p.toString()}` : "";
    return this.requete<SurveillanceView[]>("GET", `/etudiants/${encodeURIComponent(studentId)}/surveillances${qs}`);
  }
  async getSurveillancesEnseignant(teacherId: string) {
    return this.requete<SurveillanceView[]>("GET", `/enseignants/${encodeURIComponent(teacherId)}/surveillances`);
  }
  async getEvaluationsTp(studentId: string, filtres: { ue?: string; type?: string; groupe?: string } = {}) {
    const p = new URLSearchParams();
    if (filtres.ue) p.set("ue", filtres.ue);
    if (filtres.type) p.set("type", filtres.type);
    if (filtres.groupe) p.set("groupe", filtres.groupe);
    const qs = p.toString() ? `?${p.toString()}` : "";
    return this.requete<EvaluationTpView[]>("GET", `/etudiants/${encodeURIComponent(studentId)}/evaluations-tp${qs}`);
  }
  async getEvaluation(id: string) {
    try {
      return await this.requete<EvaluationTpView>("GET", `/evaluations/${encodeURIComponent(id)}`);
    } catch (e) {
      if (e instanceof ErreurApi && e.status === 404) return null;
      throw e;
    }
  }
  async enregistrerNotes(evaluationId: string, notes: Record<string, number | null>, meta: MetaNote) {
    return this.requete<EvaluationTpView>("PUT", `/evaluations/${encodeURIComponent(evaluationId)}/notes`, { notes, meta });
  }
  async soumettreEvaluation(evaluationId: string, meta: MetaNote) {
    return this.requete<EvaluationTpView>("POST", `/evaluations/${encodeURIComponent(evaluationId)}/soumission`, { meta });
  }
  async getPresences(surveillanceId: string) {
    return this.requete<Record<string, "PRESENT" | "ABSENT">>("GET", `/surveillances/${encodeURIComponent(surveillanceId)}/presences`);
  }
  async enregistrerPresences(surveillanceId: string, presences: Record<string, "PRESENT" | "ABSENT">, acteurId: string) {
    return this.requete<Record<string, "PRESENT" | "ABSENT">>("PUT", `/surveillances/${encodeURIComponent(surveillanceId)}/presences`, { presences, acteurId });
  }
  async getIncidents(surveillanceId: string) {
    return this.requete<IncidentView[]>("GET", `/surveillances/${encodeURIComponent(surveillanceId)}/incidents`);
  }
  async signalerIncident(surveillanceId: string, texte: string, pieceJointeId: string | null, acteurId: string) {
    return this.requete<IncidentView>("POST", `/surveillances/${encodeURIComponent(surveillanceId)}/incidents`, { texte, piece_jointe_id: pieceJointeId, acteurId });
  }
}

const g = globalThis as unknown as { __uconnectCentralClient?: CentralClient };

export function getCentralClient(): CentralClient {
  if (!g.__uconnectCentralClient) {
    g.__uconnectCentralClient = process.env.CENTRAL_CLIENT === "http" ? new HttpCentralClient() : new LocalCentralClient();
  }
  return g.__uconnectCentralClient;
}

const localCentralClient = new LocalCentralClient();

/**
 * Client local unique des écrans doctorant/enseignant : lit et écrit la base
 * locale, sans appel réseau. Les saisies partent par la file sortante.
 */
export function getLocalCentralClient(): LocalCentralClient {
  return localCentralClient;
}
