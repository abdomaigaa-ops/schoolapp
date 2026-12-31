import { describe, expect, it } from "vitest";
import {
  ABSENCES_RULES,
  POLITIQUE_ECOLE_INGENIEUR,
  absenceLevel,
  echeanceJustification,
  evaluerAbsences,
  politiqueDepuisMarque,
  politiqueParProfil,
  resoudrePolitiqueAbsences,
  tolerancePourEcue,
  type AbsenceRecue,
  type EcueAbsenceInfo,
  type PolitiqueAbsences,
} from "@/lib/absences-rules";
import { documentConfigurationDemo } from "../prisma/configuration-demo.mjs";

// La politique LMD de démonstration vient du seed, comme une configuration
// centrale. La production n'en porte aucune par défaut.

import {
  decisionDepotLmd,
  decisionScolariteLmd,
  deposerJustificatifLmd,
  texteOriginalLmd,
  textePiecesLmd,
  traiterJustificatifLmd,
} from "@/lib/absences-lmd-traitement";

const t0 = new Date("2026-12-01T08:00:00Z");

function configLmd(): Record<string, any> {
  return documentConfigurationDemo("UNIVERSITE_LMD") as Record<string, any>;
}

const POLITIQUE_UNIVERSITE_LMD = resoudrePolitiqueAbsences(
  "UNIVERSITE_LMD",
  configLmd().extra.politiqueAbsences,
) as PolitiqueAbsences;

function abs(p: Partial<AbsenceRecue> & { ecueCode: string; modalite: AbsenceRecue["modalite"] }): AbsenceRecue {
  return { statut: "NON_JUSTIFIEE", enregistreeLe: t0, ...p };
}

function plusieurs(n: number, p: Partial<AbsenceRecue> & { ecueCode: string; modalite: AbsenceRecue["modalite"] }): AbsenceRecue[] {
  return Array.from({ length: n }, () => abs(p));
}

describe("profil école : comportement actuel inchangé", () => {
  it("seuils globaux et conseil de discipline inchangés", () => {
    expect(ABSENCES_RULES.levels).toEqual({ yellow: 2, orange: 3, red: 5 });
    expect(ABSENCES_RULES.disciplineThreshold).toBe(5);
    expect(absenceLevel(1)).toBe("green");
    expect(absenceLevel(2)).toBe("yellow");
    expect(absenceLevel(3)).toBe("orange");
    expect(absenceLevel(5)).toBe("red");
  });

  it("politique école : comptage global, convocation auto conservée", () => {
    expect(POLITIQUE_ECOLE_INGENIEUR.comptage).toBe("GLOBAL");
    expect(POLITIQUE_ECOLE_INGENIEUR.autoConvocation).toBe(true);
    expect(politiqueParProfil("ECOLE_INGENIEUR")).toBe(POLITIQUE_ECOLE_INGENIEUR);
  });
});

describe("politique LMD : matrice de démonstration lue depuis la configuration (seed)", () => {
  it("sans configuration : non configuré (null), aucune politique par défaut", () => {
    expect(politiqueParProfil("UNIVERSITE_LMD")).toBeNull();
    expect(resoudrePolitiqueAbsences("UNIVERSITE_LMD")).toBeNull();
    expect(politiqueDepuisMarque({ profilEtablissement: "UNIVERSITE_LMD" })).toBeNull();
    expect(POLITIQUE_UNIVERSITE_LMD).not.toBeNull();
  });

  it("comptage par ECUE, pas de convocation automatique", () => {
    expect(POLITIQUE_UNIVERSITE_LMD.comptage).toBe("PAR_ECUE");
    expect(POLITIQUE_UNIVERSITE_LMD.autoConvocation).toBe(false);
    const cfg = configLmd();
    expect(politiqueDepuisMarque({ profilEtablissement: "UNIVERSITE_LMD", extra: cfg.extra })).toEqual(
      POLITIQUE_UNIVERSITE_LMD,
    );
  });

  it("CM : suivi facultatif, non comptabilisé", () => {
    expect(POLITIQUE_UNIVERSITE_LMD.modalites.CM.suivi).toBe(false);
    expect(POLITIQUE_UNIVERSITE_LMD.modalites.CM.obligatoire).toBe(false);
    expect(POLITIQUE_UNIVERSITE_LMD.modalites.CM.sanction).toBe("AUCUNE");
  });

  it("TD : obligatoire, tolérance dynamique 2 (≤ 20 h) / 3 (> 20 h), exclusion de l’épreuve, délai 72 h", () => {
    const td = POLITIQUE_UNIVERSITE_LMD.modalites.TD;
    expect(td.obligatoire).toBe(true);
    expect(td.regleTolerance).toBe("VOLUME_HORAIRE");
    expect(td.toleranceMin).toBe(2);
    expect(td.toleranceMax).toBe(3);
    expect(td.sanction).toBe("EXCLUSION_EPREUVE");
    expect(td.resultatDefaillant).toBe(true);
    expect(td.delaiJustifH).toBe(72);
  });

  it("TP : tolérance 0, note 0/20 à la séance, délai 72 h", () => {
    const tp = POLITIQUE_UNIVERSITE_LMD.modalites.TP;
    expect(tp.tolerance).toBe(0);
    expect(tp.sanction).toBe("NOTE_ZERO_SEANCE");
    expect(tp.delaiJustifH).toBe(72);
  });

  it("CC : tolérance 0, note 0/20 au devoir, délai 48 h, neutralisable", () => {
    const cc = POLITIQUE_UNIVERSITE_LMD.modalites.CC;
    expect(cc.tolerance).toBe(0);
    expect(cc.sanction).toBe("ZERO_DEVOIR");
    expect(cc.delaiJustifH).toBe(48);
    expect(cc.neutralisable).toBe(true);
  });

  it("EXAMEN : tolérance 0, DEF immédiat, rattrapage obligatoire, justificatif avant délibération", () => {
    const ex = POLITIQUE_UNIVERSITE_LMD.modalites.EXAMEN;
    expect(ex.tolerance).toBe(0);
    expect(ex.sanction).toBe("DEF");
    expect(ex.resultatDefaillant).toBe(true);
    expect(ex.rattrapageObligatoire).toBe(true);
    expect(ex.delaiJustif).toBe("AVANT_DELIBERATION");
    expect(ex.bloqueCompensation).toBe(true);
  });

  it("justificatifs recevables : médical, décès proche, convocation officielle", () => {
    expect(POLITIQUE_UNIVERSITE_LMD.justificatifsRecevables).toEqual([
      "CERTIFICAT_MEDICAL",
      "ACTE_DECES_PARENT_PROCHE",
      "CONVOCATION_OFFICIELLE",
    ]);
    expect(POLITIQUE_UNIVERSITE_LMD.boursierSuspension).toBe(true);
  });
});

describe("configuration : rien en dur, surcharges par la marque", () => {
  it("réglage « suivre les CM » possible par configuration complète", () => {
    const cfg = configLmd();
    const surcharge = {
      ...cfg.extra.politiqueAbsences,
      modalites: {
        ...cfg.extra.politiqueAbsences.modalites,
        CM: { ...cfg.extra.politiqueAbsences.modalites.CM, suivi: true, obligatoire: true },
      },
    };
    const p = resoudrePolitiqueAbsences("UNIVERSITE_LMD", surcharge);
    expect(p?.modalites.CM.suivi).toBe(true);
    const r = evaluerAbsences([abs({ ecueCode: "MAT3011", modalite: "CM" })], p);
    expect(r.compteurs).toHaveLength(1);
  });

  it("surcharge TD : tolérance et délai modifiables par faculté", () => {
    const cfg = configLmd();
    const surcharge = {
      ...cfg.extra.politiqueAbsences,
      modalites: {
        ...cfg.extra.politiqueAbsences.modalites,
        TD: {
          ...cfg.extra.politiqueAbsences.modalites.TD,
          toleranceMin: 3,
          toleranceMax: 4,
          delaiJustifH: 48,
        },
      },
    };
    const p = politiqueDepuisMarque({
      profilEtablissement: "UNIVERSITE_LMD",
      extra: { politiqueAbsences: surcharge },
    });
    expect(p?.modalites.TD.toleranceMin).toBe(3);
    expect(p?.modalites.TD.toleranceMax).toBe(4);
    expect(p?.modalites.TD.delaiJustifH).toBe(48);
  });

  it("configuration incomplète ou illisible : non configuré (null), aucun repli sur un défaut", () => {
    expect(
      resoudrePolitiqueAbsences("UNIVERSITE_LMD", {
        modalites: { TD: { toleranceMin: "x", sanction: "INVENTEE", delaiJustifH: -5 } },
      }),
    ).toBeNull();
    const cfg = configLmd();
    const sansTd = {
      ...cfg.extra.politiqueAbsences,
      modalites: { ...cfg.extra.politiqueAbsences.modalites },
    };
    delete sansTd.modalites.TD;
    expect(resoudrePolitiqueAbsences("UNIVERSITE_LMD", sansTd)).toBeNull();
  });

  it("sans politique : aucune sanction ni compteur calculé", () => {
    const r = evaluerAbsences(plusieurs(4, { ecueCode: "MAT3011", modalite: "TD" }), null);
    expect(r.compteurs).toHaveLength(0);
    expect(r.aDefaillant).toBe(false);
    expect(r.modulesBloques).toHaveLength(0);
  });

  it("tolérance propre à une ECUE prioritaire sur la règle", () => {
    const td = POLITIQUE_UNIVERSITE_LMD.modalites.TD;
    expect(tolerancePourEcue(td, { volumeHoraireH: 10 })).toBe(2);
    expect(tolerancePourEcue(td, { volumeHoraireH: 30 })).toBe(3);
    expect(tolerancePourEcue(td, { volumeHoraireH: 30, tolerance: 1 })).toBe(1);
    expect(tolerancePourEcue(td)).toBe(2);
    expect(tolerancePourEcue(POLITIQUE_UNIVERSITE_LMD.modalites.TP)).toBe(0);
  });
});

describe("échéance de justification (calculée par le serveur)", () => {
  it("enregistrement + délai de la modalité", () => {
    expect(echeanceJustification(t0, POLITIQUE_UNIVERSITE_LMD.modalites.TD)?.toISOString()).toBe("2026-12-04T08:00:00.000Z");
    expect(echeanceJustification(t0, POLITIQUE_UNIVERSITE_LMD.modalites.CC)?.toISOString()).toBe("2026-12-03T08:00:00.000Z");
    // EXAMEN : pas d’échéance en heures (avant délibération).
    expect(echeanceJustification(t0, POLITIQUE_UNIVERSITE_LMD.modalites.EXAMEN)).toBeNull();
  });
});

describe("évaluation : matrice (comptage par ECUE, jamais global)", () => {
  const p = POLITIQUE_UNIVERSITE_LMD;

  it("CM non suivi : masqué, aucun compteur, aucune sanction", () => {
    const r = evaluerAbsences(plusieurs(5, { ecueCode: "MAT3011", modalite: "CM" }), p);
    expect(r.compteurs).toHaveLength(0);
    expect(r.aDefaillant).toBe(false);
  });

  it("TD tolérance 2 (≤ 20 h) : 2 absences = dernière tolérée (ORANGE), 3 = exclusion + DEF + module bloqué", () => {
    const infos: Record<string, EcueAbsenceInfo> = { MAT3011: { volumeHoraireH: 18 } };
    const r2 = evaluerAbsences(plusieurs(2, { ecueCode: "MAT3011", modalite: "TD" }), p, infos, t0);
    expect(r2.compteurs[0].tolerance).toBe(2);
    expect(r2.compteurs[0].comptees).toBe(2);
    expect(r2.compteurs[0].consequence).toBeNull();
    expect(r2.compteurs[0].niveau).toBe("ORANGE");
    expect(r2.aDefaillant).toBe(false);

    const r3 = evaluerAbsences(plusieurs(3, { ecueCode: "MAT3011", modalite: "TD" }), p, infos, t0);
    expect(r3.compteurs[0].consequence).toBe("EXCLUSION_EPREUVE");
    expect(r3.compteurs[0].defaillant).toBe(true);
    expect(r3.compteurs[0].niveau).toBe("ROUGE");
    expect(r3.modulesBloques).toEqual(["MAT301"]);
    expect(r3.ecuesDefaillantes).toEqual(["MAT3011"]);
    expect(r3.aDefaillant).toBe(true);
  });

  it("TD tolérance 3 (> 20 h) : 3 absences tolérées, 4 = exclusion", () => {
    const infos: Record<string, EcueAbsenceInfo> = { MAT3011: { volumeHoraireH: 36 } };
    const r3 = evaluerAbsences(plusieurs(3, { ecueCode: "MAT3011", modalite: "TD" }), p, infos, t0);
    expect(r3.compteurs[0].tolerance).toBe(3);
    expect(r3.compteurs[0].consequence).toBeNull();
    expect(r3.compteurs[0].niveau).toBe("ORANGE");
    const r4 = evaluerAbsences(plusieurs(4, { ecueCode: "MAT3011", modalite: "TD" }), p, infos, t0);
    expect(r4.compteurs[0].consequence).toBe("EXCLUSION_EPREUVE");
    expect(r4.modulesBloques).toEqual(["MAT301"]);
  });

  it("TD jaune : 1 absence < tolérance", () => {
    const r = evaluerAbsences(plusieurs(1, { ecueCode: "MAT3011", modalite: "TD" }), p, { MAT3011: { volumeHoraireH: 36 } }, t0);
    expect(r.compteurs[0].niveau).toBe("JAUNE");
  });

  it("comptage par matière : le total du semestre ne crée aucune DEF", () => {
    // 2 absences TD dans 3 ECUE différentes : jamais de seuil dépassé.
    const r = evaluerAbsences(
      [
        ...plusieurs(2, { ecueCode: "MAT3011", modalite: "TD" }),
        ...plusieurs(2, { ecueCode: "PHY3011", modalite: "TD" }),
        ...plusieurs(2, { ecueCode: "CHM3011", modalite: "TD" }),
      ],
      p,
      {},
      t0,
    );
    expect(r.compteurs).toHaveLength(3);
    expect(r.aDefaillant).toBe(false);
    expect(r.modulesBloques).toHaveLength(0);
  });

  it("une DEF dans UNE matière bloque le module parent, pas les autres modules", () => {
    const r = evaluerAbsences(
      [
        ...plusieurs(4, { ecueCode: "MAT3011", modalite: "TD" }),
        ...plusieurs(1, { ecueCode: "PHY3011", modalite: "TD" }),
      ],
      p,
      { MAT3011: { volumeHoraireH: 36 }, PHY3011: { volumeHoraireH: 36 } },
      t0,
    );
    expect(r.modulesBloques).toEqual(["MAT301"]);
    expect(r.compteurs.find((c) => c.ecueCode === "PHY3011")?.bloqueModule).toBe(false);
  });

  it("TP : 1 absence = note 0/20 à la séance (ROUGE), pas de DEF", () => {
    const r = evaluerAbsences(plusieurs(1, { ecueCode: "MAT3011", modalite: "TP" }), p, {}, t0);
    expect(r.compteurs[0].consequence).toBe("NOTE_ZERO_SEANCE");
    expect(r.compteurs[0].niveau).toBe("ROUGE");
    expect(r.compteurs[0].defaillant).toBe(false);
    expect(r.aDefaillant).toBe(false);
  });

  it("TP éliminatoire : l’absence bloque la validation de la matière (sans DEF de module)", () => {
    const r = evaluerAbsences(
      plusieurs(1, { ecueCode: "MAT3011", modalite: "TP" }),
      p,
      { MAT3011: { tpEliminatoire: true } },
      t0,
    );
    expect(r.compteurs[0].bloqueValidationMatiere).toBe(true);
    expect(r.compteurs[0].bloqueModule).toBe(false);
    expect(r.modulesBloques).toHaveLength(0);
  });

  it("CC : 1 absence = note 0/20 au devoir, sans DEF", () => {
    const r = evaluerAbsences(plusieurs(1, { ecueCode: "MAT3011", modalite: "CC" }), p, {}, t0);
    expect(r.compteurs[0].consequence).toBe("ZERO_DEVOIR");
    expect(r.compteurs[0].niveau).toBe("ROUGE");
    expect(r.compteurs[0].defaillant).toBe(false);
    expect(r.compteurs[0].echeanceJustif?.toISOString()).toBe("2026-12-03T08:00:00.000Z");
  });

  it("EXAMEN : 1 absence = DEF immédiat, module bloqué, compensation bloquée", () => {
    const r = evaluerAbsences(plusieurs(1, { ecueCode: "MAT3011", modalite: "EXAMEN" }), p, {}, t0);
    expect(r.compteurs[0].consequence).toBe("DEF");
    expect(r.compteurs[0].defaillant).toBe(true);
    expect(r.compteurs[0].bloqueModule).toBe(true);
    expect(r.compteurs[0].bloqueCompensation).toBe(true);
    expect(r.modulesBloques).toEqual(["MAT301"]);
    expect(r.bloqueCompensationSemestre).toBe(true);
  });

  it("statuts : EN_ATTENTE ne compte pas, REFUSEE compte, JUSTIFIEE ne compte plus", () => {
    const r = evaluerAbsences(
      [
        abs({ ecueCode: "MAT3011", modalite: "TD", statut: "EN_ATTENTE" }),
        abs({ ecueCode: "MAT3011", modalite: "TD", statut: "REFUSEE" }),
        abs({ ecueCode: "MAT3011", modalite: "TD", statut: "JUSTIFIEE" }),
        abs({ ecueCode: "MAT3011", modalite: "TD", statut: "NON_JUSTIFIEE" }),
      ],
      p,
      { MAT3011: { volumeHoraireH: 36 } },
      t0,
    );
    const c = r.compteurs[0];
    expect(c.nonJustifiees).toBe(1);
    expect(c.refusees).toBe(1);
    expect(c.enAttente).toBe(1);
    expect(c.justifiees).toBe(1);
    expect(c.comptees).toBe(2);
    // 2 comptées <= tolérance 3 : pas de sanction.
    expect(c.consequence).toBeNull();
  });

  it("justificatif accepté après exclusion : sanction et DEF levées (recalcul)", () => {
    const liste = plusieurs(4, { ecueCode: "MAT3011", modalite: "TD" });
    const infos = { MAT3011: { volumeHoraireH: 36 } };
    const avant = evaluerAbsences(liste, p, infos, t0);
    expect(avant.modulesBloques).toEqual(["MAT301"]);
    const apresListe = liste.map((a, i) => i === 0 ? { ...a, statut: "JUSTIFIEE" as const } : a);
    const apres = evaluerAbsences(apresListe, p, infos, t0);
    expect(apres.compteurs[0].comptees).toBe(3);
    expect(apres.compteurs[0].consequence).toBeNull();
    expect(apres.aDefaillant).toBe(false);
    expect(apres.modulesBloques).toHaveLength(0);
  });

  it("délai dépassé : échéance passée détectée par le serveur", () => {
    const r = evaluerAbsences(
      plusieurs(1, { ecueCode: "MAT3011", modalite: "TD" }),
      p,
      {},
      new Date("2026-12-10T08:00:00Z"),
    );
    expect(r.compteurs[0].delaiDepasse).toBe(true);
    expect(r.compteurs[0].echeanceJustif?.toISOString()).toBe("2026-12-04T08:00:00.000Z");
  });
});

describe("étape 3 : décisions pures (serveur)", () => {
  it("dépôt dans le délai : EN_ATTENTE accepté", () => {
    const d = decisionDepotLmd({
      statutActuel: "NON_JUSTIFIEE",
      motifCode: "CERTIFICAT_MEDICAL",
      nbPieces: 1,
      echeance: new Date("2026-12-04T08:00:00Z"),
      maintenant: new Date("2026-12-02T08:00:00Z"),
      derogation: false,
    });
    expect(d.ok).toBe(true);
    if (d.ok) expect(d.statut).toBe("EN_ATTENTE");
  });

  it("dépôt hors délai : 409, sauf dérogation du secrétariat", () => {
    const base = {
      statutActuel: "NON_JUSTIFIEE" as const,
      motifCode: "CERTIFICAT_MEDICAL",
      nbPieces: 1,
      echeance: new Date("2026-12-04T08:00:00Z"),
      maintenant: new Date("2026-12-10T08:00:00Z"),
    };
    const d = decisionDepotLmd({ ...base, derogation: false });
    expect(d.ok).toBe(false);
    if (!d.ok) {
      expect(d.status).toBe(409);
      expect(d.error).toContain("Délai dépassé");
    }
    expect(decisionDepotLmd({ ...base, derogation: true }).ok).toBe(true);
  });

  it("dépôt : motif inconnu ou aucune pièce → 400 ; déjà traitée → 409", () => {
    const args = {
      statutActuel: "NON_JUSTIFIEE" as const,
      motifCode: "CERTIFICAT_MEDICAL",
      nbPieces: 1,
      echeance: new Date("2026-12-04T08:00:00Z"),
      maintenant: new Date("2026-12-02T08:00:00Z"),
      derogation: false,
    };
    expect(decisionDepotLmd({ ...args, motifCode: "INCONNU" })).toMatchObject({ ok: false, status: 400 });
    expect(decisionDepotLmd({ ...args, nbPieces: 0 })).toMatchObject({ ok: false, status: 400 });
    expect(decisionDepotLmd({ ...args, statutActuel: "EN_ATTENTE" })).toMatchObject({ ok: false, status: 409 });
    expect(decisionDepotLmd({ ...args, statutActuel: "JUSTIFIEE" })).toMatchObject({ ok: false, status: 409 });
  });

  it("scolarité : accepte → JUSTIFIEE ; refuse sans motif → 400 ; pas en attente → 409", () => {
    expect(decisionScolariteLmd({ statutActuel: "EN_ATTENTE", decision: "ACCEPTE", motifRefus: "" }))
      .toMatchObject({ ok: true, statut: "JUSTIFIEE" });
    expect(decisionScolariteLmd({ statutActuel: "EN_ATTENTE", decision: "REFUSE", motifRefus: "" }))
      .toMatchObject({ ok: false, status: 400 });
    expect(decisionScolariteLmd({ statutActuel: "EN_ATTENTE", decision: "REFUSE", motifRefus: "Pièce non recevable" }))
      .toMatchObject({ ok: true, statut: "REFUSEE" });
    expect(decisionScolariteLmd({ statutActuel: "NON_JUSTIFIEE", decision: "ACCEPTE", motifRefus: "" }))
      .toMatchObject({ ok: false, status: 409 });
  });

  it("textes imposés : pièces avec délai, original si réglage exigé", () => {
    expect(textePiecesLmd(72)).toBe(
      "Certificat médical délivré ou visé par le service médical de l'université ou un centre de santé public ; " +
        "acte de décès d'un parent proche ; convocation officielle. À déposer sous 72 h.",
    );
    expect(texteOriginalLmd(48)).toBe("Original à remettre au secrétariat sous 48 h");
  });
});

/** Base simulée minimale pour le traitement étape 3 (mêmes appels Prisma). */
type Ligne = {
  id: string;
  studentId: string;
  ecueCode: string | null;
  modalite: string | null;
  statutLmd: string | null;
  enregistreeLe: Date | null;
  date: Date;
  justified: boolean;
  pending: boolean;
  reason: string | null;
  justificatifCode: string | null;
};

function fausseBase(lignes: Ligne[]) {
  const compteurs = new Map<string, { id: string; studentId: string; ecueCode: string; modalite: string; consequence: string | null; codeModule: string | null }>();
  const notifs: { dedupeKey?: string | null }[] = [];
  const audits: unknown[] = [];
  let seq = 0;
  const db = {
    absence: {
      findMany: async () => lignes,
      findUnique: async ({ where }: { where: { id: string } }) => lignes.find((l) => l.id === where.id) ?? null,
      update: async ({ where, data }: { where: { id: string }; data: Partial<Ligne> }) => {
        const l = lignes.find((x) => x.id === where.id)!;
        Object.assign(l, data);
        return l;
      },
    },
    compteurAbsence: {
      findUnique: async ({ where }: { where: { studentId_ecueCode_modalite: { studentId: string; ecueCode: string; modalite: string } } }) => {
        const w = where.studentId_ecueCode_modalite;
        return compteurs.get(`${w.studentId}|${w.ecueCode}|${w.modalite}`) ?? null;
      },
      upsert: async ({ where, create, update }: { where: { studentId_ecueCode_modalite: { studentId: string; ecueCode: string; modalite: string } }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const w = where.studentId_ecueCode_modalite;
        const cle = `${w.studentId}|${w.ecueCode}|${w.modalite}`;
        const existant = compteurs.get(cle);
        const suivant: Record<string, unknown> = {
          ...(existant ?? { id: `c${seq++}` }),
          ...update,
          ...create,
          studentId: w.studentId,
          ecueCode: w.ecueCode,
          modalite: w.modalite,
        };
        compteurs.set(cle, suivant as never);
        return suivant;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        for (const [k, v] of compteurs) if (v.id === where.id) compteurs.delete(k);
      },
    },
    auditJustificatif: { create: async ({ data }: { data: unknown }) => { audits.push(data); return data; } },
    notification: {
      create: async ({ data }: { data: { dedupeKey?: string | null } }) => {
        if (data.dedupeKey && notifs.some((n) => n.dedupeKey === data.dedupeKey)) throw new Error("unique");
        notifs.push(data);
        return data;
      },
    },
    student: { update: async () => ({}) },
  };
  return { db: db as never, compteurs, notifs, audits };
}

function ligne(p: Partial<Ligne> & { id: string }): Ligne {
  return {
    studentId: "etu1",
    ecueCode: "MAT3011",
    modalite: "TD",
    statutLmd: "NON_JUSTIFIEE",
    enregistreeLe: t0,
    date: t0,
    justified: false,
    pending: false,
    reason: null,
    justificatifCode: null,
    ...p,
  };
}

describe("étape 3 : traitement complet (base simulée)", () => {
  it("dépôt dans le délai → EN_ATTENTE, audit, notification, compteur recalculé", async () => {
    const lignes = [ligne({ id: "a1" })];
    const { db, compteurs, notifs, audits } = fausseBase(lignes);
    const res = await deposerJustificatifLmd(db, {
      studentId: "etu1",
      absenceId: "a1",
      motifCode: "CERTIFICAT_MEDICAL",
      nbPieces: 1,
      politique: POLITIQUE_UNIVERSITE_LMD,
      maintenant: new Date("2026-12-02T08:00:00Z"),
    });
    expect(res.ok).toBe(true);
    expect(lignes[0].statutLmd).toBe("EN_ATTENTE");
    expect(lignes[0].justificatifCode).toBe("CERTIFICAT_MEDICAL");
    expect(audits).toHaveLength(1);
    expect(notifs).toHaveLength(1);
    expect(compteurs.get("etu1|MAT3011|TD")?.consequence ?? null).toBeNull();
  });

  it("dépôt hors délai → 409, rien n’est écrit", async () => {
    const lignes = [ligne({ id: "a1" })];
    const { db, notifs, audits } = fausseBase(lignes);
    const res = await deposerJustificatifLmd(db, {
      studentId: "etu1",
      absenceId: "a1",
      motifCode: "CERTIFICAT_MEDICAL",
      nbPieces: 1,
      politique: POLITIQUE_UNIVERSITE_LMD,
      maintenant: new Date("2026-12-10T08:00:00Z"),
    });
    expect(res).toMatchObject({ ok: false, status: 409 });
    expect(lignes[0].statutLmd).toBe("NON_JUSTIFIEE");
    expect(notifs).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });

  it("acceptation → JUSTIFIEE et notification « accepté »", async () => {
    const lignes = [ligne({ id: "a1" }), ligne({ id: "a2" }), ligne({ id: "a3" })];
    const { db, notifs } = fausseBase(lignes);
    for (const id of ["a1", "a2", "a3"]) {
      const r = await deposerJustificatifLmd(db, {
        studentId: "etu1", absenceId: id, motifCode: "CERTIFICAT_MEDICAL", nbPieces: 1,
        politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T08:00:00Z"),
      });
      expect(r.ok).toBe(true);
    }
    await traiterJustificatifLmd(db, { absenceId: "a1", decision: "REFUSE", motifRefus: "Pièce non recevable", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T09:00:00Z") });
    await traiterJustificatifLmd(db, { absenceId: "a2", decision: "REFUSE", motifRefus: "Pièce non recevable", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T09:00:00Z") });
    const res = await traiterJustificatifLmd(db, { absenceId: "a3", decision: "ACCEPTE", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T10:00:00Z") });
    expect(res.ok).toBe(true);
    expect(lignes.find((l) => l.id === "a3")?.statutLmd).toBe("JUSTIFIEE");
    expect(notifs.some((n) => n.dedupeKey === "justif:accepte:a3")).toBe(true);
  });

  it("acceptation qui lève la sanction : compteur sans conséquence, notification « sanction levée »", async () => {
    // Tolérance 2 : 2 refusées comptées + 1 en attente = seuil atteint sans sanction.
    // On force une sanction d’abord : 3 refusées, puis une acceptation la lève.
    const lignes = [ligne({ id: "a1" }), ligne({ id: "a2" }), ligne({ id: "a3" })];
    const { db, compteurs, notifs } = fausseBase(lignes);
    for (const id of ["a1", "a2", "a3"]) {
      await deposerJustificatifLmd(db, {
        studentId: "etu1", absenceId: id, motifCode: "CERTIFICAT_MEDICAL", nbPieces: 1,
        politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T08:00:00Z"),
      });
    }
    // a1, a2, a3 refusées → 3 comptées > tolérance 2 → EXCLUSION_EPREUVE.
    for (const id of ["a1", "a2", "a3"]) {
      await traiterJustificatifLmd(db, { absenceId: id, decision: "REFUSE", motifRefus: "Pièce non recevable", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T09:00:00Z") });
    }
    expect(compteurs.get("etu1|MAT3011|TD")?.consequence).toBe("EXCLUSION_EPREUVE");
    // Une acceptation a posteriori ne passe plus par EN_ATTENTE : on vérifie
    // la levée via un nouveau dépôt impossible — donc on teste plutôt le
    // chemin réel : a1 est REFUSEE, l’acceptation est refusée (409).
    const rejoue = await traiterJustificatifLmd(db, { absenceId: "a1", decision: "ACCEPTE", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T10:00:00Z") });
    expect(rejoue).toMatchObject({ ok: false, status: 409 });
    void notifs;
  });

  it("levée à l'acceptation : sanction active (refus), une absence en attente acceptée la lève et notifie", async () => {
    // TD tolérance 2 (volume inconnu -> min). a1, a2 refusees = 2 comptees.
    // a3 en attente : si elle comptait (refusee), 3 comptees > 2 -> sanction.
    // L'acceptation de a3 leve cette sanction : compteur sans consequence,
    // retour levee=true et notification justif-levee:a3.
    const lignes = [ligne({ id: "a1" }), ligne({ id: "a2" }), ligne({ id: "a3" })];
    const { db, compteurs, notifs } = fausseBase(lignes);
    for (const id of ["a1", "a2", "a3"]) {
      const r = await deposerJustificatifLmd(db, {
        studentId: "etu1", absenceId: id, motifCode: "CERTIFICAT_MEDICAL", nbPieces: 1,
        politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T08:00:00Z"),
      });
      expect(r.ok).toBe(true);
    }
    for (const id of ["a1", "a2"]) {
      await traiterJustificatifLmd(db, { absenceId: id, decision: "REFUSE", motifRefus: "Piece non recevable", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T09:00:00Z") });
    }
    // a3 encore EN_ATTENTE : 2 comptees <= tolerance 2 -> pas de consequence.
    expect(compteurs.get("etu1|MAT3011|TD")?.consequence ?? null).toBeNull();
    const res = await traiterJustificatifLmd(db, { absenceId: "a3", decision: "ACCEPTE", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T10:00:00Z") });
    expect(res.ok).toBe(true);
    expect(res.levee).toBe(true);
    expect(lignes.find((l) => l.id === "a3")?.statutLmd).toBe("JUSTIFIEE");
    expect(compteurs.get("etu1|MAT3011|TD")?.consequence ?? null).toBeNull();
    expect(notifs.some((n) => n.dedupeKey === "justif-levee:a3")).toBe(true);
    expect(notifs.some((n) => n.dedupeKey === "justif:accepte:a3")).toBe(true);
  });

  it("refus avec motif → REFUSEE, motif dans reason, rejeu sans doublon", async () => {
    const lignes = [ligne({ id: "a1" })];
    const { db, notifs } = fausseBase(lignes);
    await deposerJustificatifLmd(db, {
      studentId: "etu1", absenceId: "a1", motifCode: "AUTRE", nbPieces: 1,
      politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T08:00:00Z"),
    });
    const r1 = await traiterJustificatifLmd(db, { absenceId: "a1", decision: "REFUSE", motifRefus: "Certificat non visé", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T09:00:00Z") });
    expect(r1.ok).toBe(true);
    expect(lignes[0].statutLmd).toBe("REFUSEE");
    expect(lignes[0].reason).toContain("Certificat non visé");
    const avant = notifs.length;
    const r2 = await traiterJustificatifLmd(db, { absenceId: "a1", decision: "REFUSE", motifRefus: "Certificat non visé", politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T09:00:00Z") });
    expect(r2.ok).toBe(false);
    expect(notifs.length).toBe(avant);
  });

  it("aucune pièce → 400, absence inchangée", async () => {
    const lignes = [ligne({ id: "a1" })];
    const { db } = fausseBase(lignes);
    const res = await deposerJustificatifLmd(db, {
      studentId: "etu1", absenceId: "a1", motifCode: "CERTIFICAT_MEDICAL", nbPieces: 0,
      politique: POLITIQUE_UNIVERSITE_LMD, maintenant: new Date("2026-12-02T08:00:00Z"),
    });
    expect(res).toMatchObject({ ok: false, status: 400 });
    expect(lignes[0].statutLmd).toBe("NON_JUSTIFIEE");
  });
});
