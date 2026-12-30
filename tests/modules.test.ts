import { describe, expect, it } from "vitest";
import {
  MESSAGE_REGLES_ABSENTES,
  validerReglesNotation,
  modulesAffichage,
  resumeModules,
  analyserCode,
  appliquerCompensationSemestre,
  codeModuleDe,
  computeFinalEcue,
  decisionEcue,
  erreurCoherenceSemestre,
  estCodeEcue,
  estCodeModule,
  exigerCode,
  formaterCode,
  formaterCodeEcue,
  formaterCodeModule,
  modulesDepuisLignes,
  normaliserCode,
  noteModule,
  reglesDepuisMarque,
  reglesParProfil,
  resoudreRegles,
  resumeSchemaNotation,
  semestreCompatibleCycle,
  REGLES_ECOLE_INGENIEUR,
  REGLES_UNIVERSITE_LMD,
  type NoteEcue,
} from "@/lib/modules";
import { computeFinal } from "@/lib/adapter";

function reglesCompletes(modif: Partial<{
  schema: { poidsCc: number; poidsTp: number; poidsExamen: number };
  seuilValidation: number;
  juryPeutRelever: boolean;
  meilleureSessionRattrapage: boolean;
  compensationModule: boolean;
  compensationSemestre: boolean;
  seuilCompensationSemestre: number | null;
  statutDefaillantActif: boolean;
  affichePonderations: boolean;
}> = {}) {
  return {
    schema: { poidsCc: 40, poidsTp: 20, poidsExamen: 40, ...(modif.schema ?? {}) },
    seuilValidation: 10,
    juryPeutRelever: true,
    meilleureSessionRattrapage: true,
    compensationModule: true,
    compensationSemestre: false,
    seuilCompensationSemestre: null,
    statutDefaillantActif: true,
    affichePonderations: false,
    ...modif,
  };
}

function note(partial: Partial<NoteEcue>): NoteEcue {
  return {
    code: "MAT3011",
    cc: null,
    tp: null,
    value: null,
    retake: null,
    jury: null,
    coefficient: 1,
    credits: 3,
    published: true,
    ...partial,
  };
}

describe("parseur de codes valides", () => {
  it("module MAT301 : discipline, semestre 3, ordre 01", () => {
    const r = analyserCode("MAT301");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valeur.discipline).toBe("MAT");
    expect(r.valeur.semestre).toBe(3);
    expect(r.valeur.ordre).toBe("01");
    expect(r.valeur.suffixe).toBeNull();
    expect(r.valeur.type).toBe("MODULE");
    expect(r.valeur.codeModule).toBe("MAT301");
  });

  it("matière MAT3011 et MAT301A : parent MAT301", () => {
    expect(codeModuleDe("MAT3011")).toBe("MAT301");
    expect(codeModuleDe("MAT301A")).toBe("MAT301");
    expect(estCodeEcue("MAT3011")).toBe(true);
    expect(estCodeEcue("MAT301A")).toBe(true);
    expect(estCodeModule("MAT301")).toBe(true);
    expect(estCodeModule("MAT3011")).toBe(false);
  });

  it("accepte les séparateurs en entrée, stocke canonique", () => {
    expect(normaliserCode("mat-301-1")).toBe("MAT3011");
    const r = analyserCode(" phy_302 ");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valeur.canonique).toBe("PHY302");
  });

  it("discipline de 2 à 4 lettres, semestre 1 à 6 (Licence)", () => {
    expect(analyserCode("INF601").ok).toBe(true);
    expect(analyserCode("ANG101").ok).toBe(true);
    expect(analyserCode("ABCD601").ok).toBe(true);
    expect(semestreCompatibleCycle(6, "LICENCE")).toBe(true);
    expect(semestreCompatibleCycle(7, "LICENCE")).toBe(false);
    expect(semestreCompatibleCycle(4, "MASTER")).toBe(true);
    expect(semestreCompatibleCycle(5, "MASTER")).toBe(false);
  });
});

describe("parseur de codes invalides (rejet avec message clair)", () => {
  const invalides = [
    "",
    "MAT30",
    "MAT30112",
    "M301",
    "MATHE301",
    "MAT001",
    "301MAT",
    "MAT-30X",
    "MA T301X9",
  ];
  for (const code of invalides) {
    it(`rejette « ${code} »`, () => {
      const r = analyserCode(code);
      expect(r.ok).toBe(false);
      if (r.ok) return;
      expect(r.erreur).toMatch(/invalide|vide/i);
    });
  }

  it("exigerCode lève le message", () => {
    expect(() => exigerCode("MAT30")).toThrow(/invalide/i);
  });

  it("cohérence chiffre-semestre ↔ semestre du module", () => {
    expect(erreurCoherenceSemestre("MAT301", 3)).toBeNull();
    expect(erreurCoherenceSemestre("MAT3011", "S3")).toBeNull();
    expect(erreurCoherenceSemestre("MAT301", 2)).toMatch(/incohérent/i);
    expect(erreurCoherenceSemestre("MAT301", 2)).toMatch(/3/);
  });
});

describe("formateur de codes (affichage)", () => {
  it("module MAT-301, matière MAT-301-1", () => {
    expect(formaterCodeModule("MAT301")).toBe("MAT-301");
    expect(formaterCodeEcue("MAT3011")).toBe("MAT-301-1");
    expect(formaterCodeEcue("MAT301A")).toBe("MAT-301-A");
    expect(formaterCode("MAT301")).toBe("MAT-301");
    expect(formaterCode("mat3011")).toBe("MAT-301-1");
  });

  it("séparateur réglable", () => {
    expect(formaterCodeModule("MAT301", "/")).toBe("MAT/301");
    expect(formaterCodeEcue("MAT3011", "")).toBe("MAT3011");
  });
});

describe("règles école : inchangées (40 % CC + 20 % TP + 40 % examen)", () => {
  it("schéma du profil école", () => {
    expect(REGLES_ECOLE_INGENIEUR.schema).toEqual({ poidsCc: 40, poidsTp: 20, poidsExamen: 40 });
    expect(REGLES_ECOLE_INGENIEUR.seuilValidation).toBe(10);
    expect(REGLES_ECOLE_INGENIEUR.statutDefaillantActif).toBe(false);
    expect(resumeSchemaNotation(REGLES_ECOLE_INGENIEUR)).toBe("40 % CC + 20 % TP + 40 % examen");
  });

  it("computeFinalEcue = ancien computeFinal, au centième près", () => {
    const cas: { cc: number | null; tp: number | null; value: number | null; retake: number | null; jury: number | null }[] = [
      { cc: 14.5, tp: 15, value: 13.5, retake: null, jury: null },
      { cc: 10, tp: 12.5, value: 8.5, retake: 11.5, jury: null },
      { cc: 15.5, tp: 16, value: 14, retake: null, jury: 14 },
      { cc: 8.5, tp: 9, value: 7.5, retake: 8, jury: null },
      { cc: null, tp: null, value: 12, retake: null, jury: null },
      { cc: 12, tp: null, value: 10, retake: null, jury: null },
      { cc: 9, tp: 10, value: 9, retake: null, jury: 12 },
      { cc: 11, tp: null, value: null, retake: null, jury: null },
    ];
    for (const c of cas) {
      expect(computeFinalEcue(note(c), REGLES_ECOLE_INGENIEUR)).toBe(computeFinal(c));
    }
  });

  it("décisions école : VO, VRAT, VC par jury, NV", () => {
    const r = REGLES_ECOLE_INGENIEUR;
    expect(decisionEcue(note({ cc: 14, tp: 14, value: 14 }), r)).toBe("VO");
    expect(decisionEcue(note({ cc: 10, tp: 12, value: 8.5, retake: 11.5 }), r)).toBe("VRAT");
    // Jury sans compensation activée : pas de sigle VC (défaut désactivé).
    expect(decisionEcue(note({ cc: 9, tp: 10, value: 9, jury: 12 }), r)).toBe("VO");
    const avecComp = resoudreRegles("ECOLE_INGENIEUR", reglesCompletes({ compensationSemestre: true, seuilCompensationSemestre: 8 }));
    expect(decisionEcue(note({ cc: 9, tp: 10, value: 9, jury: 12 }), avecComp)).toBe("VC");
    expect(decisionEcue(note({ cc: 8, tp: 8, value: 8 }), r)).toBe("NV");
    expect(decisionEcue(note({ value: null }), r)).toBeNull();
  });
});

describe("règles configurables (jamais en dur)", () => {
  it("profil LMD : même schéma provisoire, DEF actif, seuil 10", () => {
    expect(REGLES_UNIVERSITE_LMD.seuilValidation).toBe(10);
    expect(REGLES_UNIVERSITE_LMD.statutDefaillantActif).toBe(true);
    expect(reglesParProfil("UNIVERSITE_LMD")).toBe(REGLES_UNIVERSITE_LMD);
    expect(reglesParProfil("ECOLE_INGENIEUR")).toBe(REGLES_ECOLE_INGENIEUR);
  });

  it("surcharge par la marque : pondérations et seuil", () => {
    const regles = reglesDepuisMarque({
      profilEtablissement: "UNIVERSITE_LMD",
      extra: { reglesNotation: reglesCompletes({ schema: { poidsCc: 30, poidsTp: 0, poidsExamen: 70 } }) },
    });
    expect(regles.schema).toEqual({ poidsCc: 30, poidsTp: 0, poidsExamen: 70 });
    expect(computeFinalEcue(note({ cc: 10, tp: 20, value: 10 }), regles)).toBe(10);
    expect(resumeSchemaNotation(regles)).toBe("30 % CC + 70 % examen");
  });

  it("règles incomplètes ou illisibles : refus sans valeur par défaut", () => {
    expect(validerReglesNotation({ schema: { poidsCc: 30, poidsTp: 0, poidsExamen: 70 }, seuilValidation: 10 })).toEqual({
      ok: false,
      erreur: MESSAGE_REGLES_ABSENTES,
    });
    expect(validerReglesNotation(reglesCompletes({ schema: { poidsCc: "x" as unknown as number, poidsTp: 0, poidsExamen: 70 } })).ok).toBe(false);
    expect(validerReglesNotation(reglesCompletes({ seuilValidation: 99 })).ok).toBe(false);
    expect(() => resoudreRegles("UNIVERSITE_LMD", { seuilValidation: 10 })).toThrow(MESSAGE_REGLES_ABSENTES);
    expect(() => reglesDepuisMarque({ profilEtablissement: "UNIVERSITE_LMD", extra: {} })).toThrow(MESSAGE_REGLES_ABSENTES);
    expect(validerReglesNotation(reglesCompletes()).ok).toBe(true);
  });

  it("compensation semestre désactivée par défaut, activable par configuration", () => {
    const modules = [
      { code: "MAT301", finale: 12, decision: "VO" as const, credits: 6, provisoire: false, aDefaillant: false, motifDefaillant: null, sourceDefaillance: null, consigneDefaillant: null, detailEcue: [] },
      { code: "PHY301", finale: 8.5, decision: "NV" as const, credits: 6, provisoire: false, aDefaillant: false, motifDefaillant: null, sourceDefaillance: null, consigneDefaillant: null, detailEcue: [] },
    ];
    expect(appliquerCompensationSemestre(modules, REGLES_UNIVERSITE_LMD)).toEqual(modules);
    const regles = resoudreRegles("UNIVERSITE_LMD", reglesCompletes({ compensationSemestre: true, seuilCompensationSemestre: 8 }));
    const apres = appliquerCompensationSemestre(modules, regles);
    // Moyenne du semestre 10.25 >= seuil 10 -> le module NV à 8.5 passe en VC.
    expect(apres[1].decision).toBe("VC");
    // Un module sous le seuil de compensation reste NV.
    const bas = [
      { code: "MAT301", finale: 14, decision: "VO" as const, credits: 6, provisoire: false, aDefaillant: false, motifDefaillant: null, sourceDefaillance: null, consigneDefaillant: null, detailEcue: [] },
      { code: "PHY301", finale: 7, decision: "NV" as const, credits: 6, provisoire: false, aDefaillant: false, motifDefaillant: null, sourceDefaillance: null, consigneDefaillant: null, detailEcue: [] },
    ];
    expect(appliquerCompensationSemestre(bas, regles)[1].decision).toBe("NV");
  });
});

describe("module à une matière", () => {
  const mod = {
    code: "MAT301",
    intitule: "Analyse 3",
    semestre: 3,
    credits: 6,
    ecues: [{ code: "MAT3011", intitule: "Analyse 3", coefficient: 1, modalites: ["CM" as const] }],
  };

  it("note du module = note de l'unique ECUE", () => {
    const r = noteModule(mod, [note({ cc: 14.5, tp: 15, value: 13.5 })]);
    expect(r.finale).toBe(14.2);
    expect(r.decision).toBe("VO");
    expect(r.provisoire).toBe(false);
  });

  it("note non publiée : décision « ... », provisoire", () => {
    const r = noteModule(mod, [note({ value: null, published: false })]);
    expect(r.finale).toBeNull();
    expect(r.decision).toBe("...");
    expect(r.provisoire).toBe(true);
  });
});

describe("module à trois matières : moyenne pondérée, décision au module", () => {
  const mod = {
    code: "MAT301",
    intitule: "Analyse 3",
    semestre: 3,
    credits: 6,
    ecues: [
      { code: "MAT3011", intitule: "Suites et séries", coefficient: 2, modalites: ["CM" as const] },
      { code: "MAT3012", intitule: "Intégrales", coefficient: 1, modalites: ["TD" as const] },
      { code: "MAT3013", intitule: "Séries de fonctions", coefficient: 1, modalites: ["TP" as const] },
    ],
  };

  it("moyenne pondérée par les coefficients (2, 1, 1)", () => {
    const notes = [
      note({ code: "MAT3011", cc: 16, tp: 16, value: 16, coefficient: 2 }), // finale 16
      note({ code: "MAT3012", cc: 12, tp: 12, value: 12, coefficient: 1 }), // finale 12
      note({ code: "MAT3013", cc: 8, tp: 8, value: 8, coefficient: 1 }), // finale 8
    ];
    const r = noteModule(mod, notes);
    // (16*2 + 12*1 + 8*1) / 4 = 13
    expect(r.finale).toBe(13);
    // Compensation dans le module : une ECUE sous le seuil, module validé.
    expect(r.decision).toBe("VO");
    expect(r.detailEcue.map((d) => d.decision)).toEqual(["VO", "VO", "NV"]);
  });

  it("moyenne du module sous le seuil : NV malgré une ECUE validée", () => {
    const notes = [
      note({ code: "MAT3011", cc: 14, tp: 14, value: 14, coefficient: 2 }),
      note({ code: "MAT3012", cc: 4, tp: 4, value: 4, coefficient: 1 }),
      note({ code: "MAT3013", cc: 4, tp: 4, value: 4, coefficient: 1 }),
    ];
    const r = noteModule(mod, notes);
    expect(r.finale).toBe(9);
    expect(r.decision).toBe("NV");
  });

  it("sans compensation dans le module : une ECUE NV bloque la validation", () => {
    const regles = resoudreRegles("UNIVERSITE_LMD", reglesCompletes({ compensationModule: false }));
    const notes = [
      note({ code: "MAT3011", cc: 16, tp: 16, value: 16, coefficient: 2 }),
      note({ code: "MAT3012", cc: 12, tp: 12, value: 12, coefficient: 1 }),
      note({ code: "MAT3013", cc: 8, tp: 8, value: 8, coefficient: 1 }),
    ];
    expect(noteModule(mod, notes, regles).decision).toBe("NV");
  });
});

describe("module défaillant (DEF)", () => {
  const mod = {
    code: "CHM301",
    intitule: "Chimie organique",
    semestre: 3,
    credits: 5,
    ecues: [{ code: "CHM3011", intitule: "Chimie organique", coefficient: 1, modalites: ["CM" as const] }],
  };

  it("profil LMD : DEF explicite, finale null, motif + consigne, provisoire", () => {
    const r = noteModule(
      mod,
      [note({ code: "CHM3011", value: null, statutDefaillance: "DEFAILLANT", motifDefaillance: "Absence à l'examen", sourceDefaillance: "EXAMEN_ABSENT" })],
      REGLES_UNIVERSITE_LMD,
    );
    expect(r.decision).toBe("DEF");
    expect(r.finale).toBeNull();
    expect(r.motifDefaillant).toBe("Absence à l'examen");
    expect(r.sourceDefaillance).toBe("EXAMEN_ABSENT");
    expect(r.consigneDefaillant).toBe("Rattrapage obligatoire");
    expect(r.provisoire).toBe(true);
    expect(r.aDefaillant).toBe(true);
  });

  it("(a) note absente + NORMAL = « ... » (jamais DEF déduit)", () => {
    const r = noteModule(
      mod,
      [note({ code: "CHM3011", value: null, statutDefaillance: "NORMAL" })],
      REGLES_UNIVERSITE_LMD,
    );
    expect(r.decision).toBe("...");
    expect(r.aDefaillant).toBe(false);
    expect(r.consigneDefaillant).toBeNull();
    // Sans champ explicite (défaut NORMAL) : idem.
    const r2 = noteModule(mod, [note({ code: "CHM3011", value: null })], REGLES_UNIVERSITE_LMD);
    expect(r2.decision).toBe("...");
  });

  it("profil école : pas de DEF (règle inactive), décision « ... »", () => {
    const r = noteModule(
      mod,
      [note({ code: "CHM3011", value: null, statutDefaillance: "DEFAILLANT", motifDefaillance: "Absence à l'examen" })],
      REGLES_ECOLE_INGENIEUR,
    );
    expect(r.decision).toBe("...");
  });
});

describe("regroupement depuis les lignes actuelles (pont)", () => {
  it("des ECUE partagent le module parent ; un module école reste seul", () => {
    const modules = modulesDepuisLignes([
      { courseCode: "MAT3011", courseTitle: "Suites", cc: 12, tp: null, value: 12, retake: null, jury: null, coefficient: 2, credits: 3, semester: "S3", published: true },
      { courseCode: "MAT3012", courseTitle: "Intégrales", cc: 10, tp: null, value: 10, retake: null, jury: null, coefficient: 1, credits: 3, semester: "S3", published: true },
      { courseCode: "INF301", courseTitle: "Algorithmique", cc: 15, tp: null, value: 15, retake: null, jury: null, coefficient: 1, credits: 6, semester: "S3", published: true },
    ]);
    expect(modules.map((m) => m.code)).toEqual(["INF301", "MAT301"]);
    const mat = modules.find((m) => m.code === "MAT301");
    expect(mat?.ecues).toHaveLength(2);
    expect(mat?.credits).toBe(6);
    expect(mat?.semestre).toBe(3);
  });
});

describe("projection d'affichage étape 3 (modulesAffichage)", () => {
  const lignes: import("@/lib/modules").LigneAffichageModule[] = [
    { id: "1", courseCode: "MAT3011", courseTitle: "Suites et series", cc: 16, tp: 16, value: 16, retake: null, jury: null, final: 16, coefficient: 2, credits: 3, semester: "S3", published: true },
    { id: "2", courseCode: "MAT3012", courseTitle: "Integrales", cc: 12, tp: 12, value: 12, retake: null, jury: null, final: 12, coefficient: 1, credits: 3, semester: "S3", published: true },
    { id: "3", courseCode: "MAT3013", courseTitle: "Series de fonctions", cc: 8, tp: 8, value: 8, retake: null, jury: null, final: 8, coefficient: 1, credits: 3, semester: "S3", published: true },
    { id: "4", courseCode: "CHM3011", courseTitle: "Chimie organique", cc: null, tp: null, value: null, retake: null, jury: null, final: null, coefficient: 1, credits: 5, semester: "S3", published: true },
    { id: "5", courseCode: "INF302", courseTitle: "Algorithmique", cc: 14, tp: 15, value: 16, retake: null, jury: null, final: 15, coefficient: 3, credits: 6, semester: "S3", published: true },
  ];

  it("une ligne par module, ECUE groupees, codes formats", () => {
    const mods = modulesAffichage(lignes, REGLES_UNIVERSITE_LMD);
    expect(mods.map((m) => m.code)).toEqual(["MAT301", "CHM301", "INF302"]);
    expect(mods[0].codeAffiche).toBe("MAT-301");
    expect(mods[0].ecues.map((e) => e.codeAffiche)).toEqual(["MAT-301-1", "MAT-301-2", "MAT-301-3"]);
    expect(mods[0].credits).toBe(9);
  });

  it("note et decision du module (moyenne pondeere, compensation)", () => {
    const mods = modulesAffichage(lignes, REGLES_UNIVERSITE_LMD);
    expect(mods[0].note.finale).toBe(13);
    expect(mods[0].note.decision).toBe("VO");
    expect(mods[0].note.detailEcue.map((d) => d.decision)).toEqual(["VO", "VO", "NV"]);
    expect(mods[2].note.finale).toBe(15);
  });

  it("(a) ligne publiee sans note et NORMAL = « ... » (DEF jamais deduit)", () => {
    const mods = modulesAffichage(lignes, REGLES_UNIVERSITE_LMD);
    expect(mods[1].note.decision).toBe("...");
    expect(mods[1].note.aDefaillant).toBe(false);
    const r = resumeModules(mods);
    expect(r.provisoire).toBe(false);
    expect(r.aDefaillant).toBe(false);
  });

  it("(b)+(c) DEF explicite = DEF avec motif, consigne, moyenne provisoire", () => {
    const lignesDef = lignes.map((l) =>
      l.courseCode === "CHM3011"
        ? { ...l, statutDefaillance: "DEFAILLANT" as const, motifDefaillance: "Absence à l'examen", sourceDefaillance: "EXAMEN_ABSENT" as const }
        : l,
    );
    const mods = modulesAffichage(lignesDef, REGLES_UNIVERSITE_LMD);
    expect(mods[1].note.decision).toBe("DEF");
    expect(mods[1].note.motifDefaillant).toBe("Absence à l'examen");
    expect(mods[1].note.consigneDefaillant).toBe("Rattrapage obligatoire");
    const r = resumeModules(mods);
    expect(r.aDefaillant).toBe(true);
    expect(r.provisoire).toBe(true);
    expect(r.creditsTotal).toBeGreaterThan(0);
    expect(r.creditsValides).toBeLessThan(r.creditsTotal);
  });

  it("ponderations : affichees ecole, masquees LMD par defaut", () => {
    expect(REGLES_ECOLE_INGENIEUR.affichePonderations).toBe(true);
    expect(REGLES_UNIVERSITE_LMD.affichePonderations).toBe(false);
    expect(resoudreRegles("UNIVERSITE_LMD", reglesCompletes({ affichePonderations: true })).affichePonderations).toBe(true);
  });

  it("VC module : seulement si compensation activee", () => {
    const modVC = {
      code: "MAT301", intitule: "Analyse", semestre: 3, credits: 6,
      ecues: [{ code: "MAT3011", intitule: "Analyse", coefficient: 1, modalites: ["CM" as const] }],
    };
    const n = [note({ cc: 9, tp: 10, value: 9, jury: 12 })];
    expect(noteModule(modVC, n, REGLES_UNIVERSITE_LMD).decision).toBe("VO");
    const avec = resoudreRegles("UNIVERSITE_LMD", reglesCompletes({ compensationSemestre: true, seuilCompensationSemestre: 8 }));
    expect(noteModule(modVC, n, avec).decision).toBe("VC");
  });

  it("resume du semestre : moyenne ponderee et modules valides", () => {
    const mods = modulesAffichage(lignes, REGLES_UNIVERSITE_LMD);
    const r = resumeModules(mods);
    expect(r.valides).toBe(2);
    expect(r.total).toBe(3);
    expect(r.moyenne).toBe(13.8);
    expect(r.creditsValides).toBe(15);
    expect(r.creditsTotal).toBe(20);
  });

  it("module a une matiere : pas de chevron (une seule ECUE)", () => {
    const mods = modulesAffichage(lignes, REGLES_UNIVERSITE_LMD);
    expect(mods[1].ecues).toHaveLength(1);
    expect(mods[2].ecues).toHaveLength(1);
  });
});
