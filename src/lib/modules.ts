/**
 * Modèle des modules (UE) et des matières (ECUE), codification officielle,
 * et règles de calcul configurables. Étape 2 : aucun écran ne change.
 *
 * Codification canonique (stockage, sans séparateur) :
 *   lettres de discipline (2 à 4 majuscules) + 1 chiffre = semestre
 *   + 2 chiffres = numéro d'ordre du module dans le semestre.
 *   Module : MAT301 · Matière (ECUE) : MAT3011 ou MAT301A
 *   (code du module + 1 caractère, chiffre ou lettre).
 * Affichage : MAT-301 et MAT-301-1 (séparateur réglable).
 *
 * Les notes sont saisies au niveau ECUE. La note du module est la moyenne
 * pondérée des ECUE (coefficients). La décision se prend au niveau du module.
 * Les règles (pondérations, seuil, compensation, rattrapage, DEF) viennent
 * de la configuration du profil, jamais codées en dur dans les écrans.
 * Le schéma par défaut du profil école reproduit les règles actuelles.
 */

import type { ProfilEtablissement } from "./vocabulaire";

/* ------------------------------------------------------------------ */
/* Codes                                                               */
/* ------------------------------------------------------------------ */

export type TypeCode = "MODULE" | "ECUE";

export type CodeAnalyse = {
  /** Code canonique, sans séparateur, en majuscules. */
  canonique: string;
  discipline: string;
  /** Chiffre du semestre présent dans le code (1 à 9). */
  semestre: number;
  /** Numéro d'ordre du module, sur 2 chiffres. */
  ordre: string;
  /** Caractère de la matière (ECUE) ; null pour un module. */
  suffixe: string | null;
  type: TypeCode;
  /** Code canonique du module parent (lui-même pour un module). */
  codeModule: string;
};

export type ResultatAnalyse =
  | { ok: true; valeur: CodeAnalyse }
  | { ok: false; erreur: string };

const CODE_RE = /^([A-Z]{2,4})([1-9])([0-9]{2})([0-9A-Z])?$/;

/** Met le code en forme canonique : majuscules, sans séparateur. */
export function normaliserCode(entree: unknown): string {
  if (typeof entree !== "string") return "";
  return entree.trim().toUpperCase().replace(/[-_\s]/g, "");
}

/**
 * Analyse un code de module ou de matière.
 * Accepte les séparateurs en entrée (« mat-301 »), le stockage reste
 * canonique. En cas de rejet, message clair en français.
 */
export function analyserCode(entree: unknown): ResultatAnalyse {
  const canonique = normaliserCode(entree);
  if (!canonique) {
    return { ok: false, erreur: "Code vide : saisissez un code comme MAT301 (module) ou MAT3011 (matière)." };
  }
  const m = CODE_RE.exec(canonique);
  if (!m) {
    return {
      ok: false,
      erreur: `Code « ${String(entree).trim()} » invalide : format attendu MAT301 pour un module, MAT3011 ou MAT301A pour une matière (2 à 4 lettres, 1 chiffre de semestre, 2 chiffres d'ordre, suffixe facultatif).`,
    };
  }
  const [, discipline, semestreTxt, ordre, suffixe] = m;
  const type: TypeCode = suffixe ? "ECUE" : "MODULE";
  return {
    ok: true,
    valeur: {
      canonique,
      discipline,
      semestre: Number(semestreTxt),
      ordre,
      suffixe: suffixe ?? null,
      type,
      codeModule: type === "ECUE" ? canonique.slice(0, -1) : canonique,
    },
  };
}

/** Lève une erreur claire si le code est invalide. */
export function exigerCode(entree: unknown): CodeAnalyse {
  const r = analyserCode(entree);
  if (!r.ok) throw new Error(r.erreur);
  return r.valeur;
}

/** Code canonique du module parent d'un code ECUE (ou du module lui-même). */
export function codeModuleDe(entree: unknown): string | null {
  const r = analyserCode(entree);
  return r.ok ? r.valeur.codeModule : null;
}

export function estCodeModule(entree: unknown): boolean {
  const r = analyserCode(entree);
  return r.ok && r.valeur.type === "MODULE";
}

export function estCodeEcue(entree: unknown): boolean {
  const r = analyserCode(entree);
  return r.ok && r.valeur.type === "ECUE";
}

function semestreEnNombre(semestre: number | string): number | null {
  if (typeof semestre === "number") return Number.isFinite(semestre) ? semestre : null;
  const brut = String(semestre).trim();
  const n = Number(brut.replace(/^S/i, ""));
  return Number.isFinite(n) && brut !== "" ? n : null;
}

/**
 * Cohérence entre le chiffre du semestre dans le code et le semestre
 * déclaré du module. Retourne null si tout est cohérent, sinon le message.
 */
export function erreurCoherenceSemestre(
  code: unknown,
  semestre: number | string,
): string | null {
  const r = analyserCode(code);
  if (!r.ok) return r.erreur;
  const attendu = semestreEnNombre(semestre);
  if (attendu === null) return `Semestre « ${semestre} » illisible pour le code ${r.valeur.canonique}.`;
  if (r.valeur.semestre !== attendu) {
    return `Code « ${r.valeur.canonique} » incohérent : le chiffre du semestre est ${r.valeur.semestre}, le semestre déclaré est ${attendu}.`;
  }
  return null;
}

/** Semestre compatible avec le cycle : Licence 1 à 6, Master 1 à 4. */
export function semestreCompatibleCycle(
  semestre: number | string,
  cycle: "LICENCE" | "MASTER" = "LICENCE",
): boolean {
  const n = semestreEnNombre(semestre);
  if (n === null) return false;
  return cycle === "MASTER" ? n >= 1 && n <= 4 : n >= 1 && n <= 6;
}

/** Module : MAT301 → « MAT-301 » (séparateur réglable, défaut « - »). */
export function formaterCodeModule(entree: unknown, separateur = "-"): string {
  const r = analyserCode(entree);
  if (!r.ok) return String(entree ?? "");
  const v = r.valeur;
  return `${v.discipline}${separateur}${v.semestre}${v.ordre}`;
}

/** Matière : MAT3011 → « MAT-301-1 » (séparateur réglable, défaut « - »). */
export function formaterCodeEcue(entree: unknown, separateur = "-"): string {
  const r = analyserCode(entree);
  if (!r.ok) return String(entree ?? "");
  const v = r.valeur;
  const base = `${v.discipline}${separateur}${v.semestre}${v.ordre}`;
  return v.suffixe ? `${base}${separateur}${v.suffixe}` : base;
}

/** Formate un module ou une matière selon son type. */
export function formaterCode(entree: unknown, separateur = "-"): string {
  return estCodeEcue(entree) ? formaterCodeEcue(entree, separateur) : formaterCodeModule(entree, separateur);
}

/* ------------------------------------------------------------------ */
/* Modèle UE / ECUE                                                    */
/* ------------------------------------------------------------------ */

export type ModaliteSeance = "CM" | "TD" | "TP";

/** Pondérations d'une matière ou d'un profil (total visé : 100). */
export type SchemaNotation = {
  poidsCc: number;
  poidsTp: number;
  poidsExamen: number;
};

export type Ecue = {
  code: string;
  intitule: string;
  /** Coefficient central. Null s'il n'est pas fourni : aucune valeur inventée. */
  coefficient: number | null;
  credits?: number | null;
  modalites: ModaliteSeance[];
  schemaNotation?: SchemaNotation;
};

export type ModuleUe = {
  code: string;
  intitule: string;
  semestre: number;
  credits: number | null;
  ecues: Ecue[];
};

/** Une ligne de notes saisie au niveau ECUE (mêmes champs que la base). */
export type StatutDefaillance = "NORMAL" | "DEFAILLANT";
export type SourceDefaillance = "EXAMEN_ABSENT" | "EXCLUSION_TD" | "SAISIE_SCOLARITE";

export type NoteEcue = {
  code: string;
  cc: number | null;
  tp: number | null;
  /** Session ordinaire (« Ord. »). */
  value: number | null;
  /** Rattrapage (« Rat. »). */
  retake: number | null;
  jury: number | null;
  coefficient: number | null;
  credits: number | null;
  published?: boolean;
  /** La matière comporte un CC : la note de CC est exigée pour la note finale. */
  aCc?: boolean;
  /** La matière comporte un TP : la note de TP est exigée pour la note finale. */
  aTp?: boolean;
  /**
   * Défaillance EXPLICITE saisie par la scolarité. Défaut NORMAL.
   * « DEF » n'apparaît que si statutDefaillance === "DEFAILLANT".
   * Une note absente avec NORMAL reste « … » (en cours), jamais DEF.
   */
  statutDefaillance?: StatutDefaillance;
  motifDefaillance?: string | null;
  sourceDefaillance?: SourceDefaillance | null;
};

/* ------------------------------------------------------------------ */
/* Règles de calcul et de validation (configurables)                   */
/* ------------------------------------------------------------------ */

export type ReglesNotation = {
  schema: SchemaNotation;
  /** Seuil de validation d'un module (défaut 10/20, à confirmer). */
  seuilValidation: number;
  /** La note du jury peut relever la note finale. */
  juryPeutRelever: boolean;
  /** L'examen retenu est la meilleure des deux sessions. */
  meilleureSessionRattrapage: boolean;
  /** Compensation à l'intérieur du module (moyenne pondérée des ECUE). */
  compensationModule: boolean;
  /** Compensation à l'intérieur du semestre (module VC sous le seuil). */
  compensationSemestre: boolean;
  /** Note minimale pour une VC de semestre ; null = jamais. */
  seuilCompensationSemestre: number | null;
  /** Statut DEF (défaillant) actif pour ce profil. */
  statutDefaillantActif: boolean;
  /**
   * Affiche les pondérations (40 % CC…) dans la note grise.
   * true pour le profil école, false par défaut en LMD.
   * Les pondérations LMD restent dans la configuration, « à confirmer ».
   */
  affichePonderations: boolean;
};

/** Règles actuelles du profil école : 40 % CC + 20 % TP + 40 % examen. */
export const REGLES_ECOLE_INGENIEUR: ReglesNotation = {
  schema: { poidsCc: 40, poidsTp: 20, poidsExamen: 40 },
  seuilValidation: 10,
  juryPeutRelever: true,
  meilleureSessionRattrapage: true,
  compensationModule: true,
  compensationSemestre: false,
  seuilCompensationSemestre: null,
  statutDefaillantActif: false,
  affichePonderations: true,
};

/**
 * Règles LMD provisoires : même schéma en attendant la maquette officielle
 * de la formation (pondérations UAM à confirmer). Seuil 10/20 par défaut.
 */
export const REGLES_UNIVERSITE_LMD: ReglesNotation = {
  ...REGLES_ECOLE_INGENIEUR,
  statutDefaillantActif: true,
  // Pondérations provisoires (« à confirmer ») : mêmes valeurs en attendant
  // la maquette officielle, mais non affichées par défaut (voir la note grise).
  affichePonderations: false,
};

export function reglesParProfil(profil: ProfilEtablissement): ReglesNotation {
  return profil === "UNIVERSITE_LMD" ? REGLES_UNIVERSITE_LMD : REGLES_ECOLE_INGENIEUR;
}

export const MESSAGE_REGLES_ABSENTES = "Règles de notation absentes ou incomplètes.";

export type ResultatReglesNotation =
  | { ok: true; regles: ReglesNotation }
  | { ok: false; erreur: string };

function nombreDansPlage(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
}

/**
 * Valide strictement extra.reglesNotation. Aucune valeur par défaut n'est
 * ajoutée : chaque clé officielle est requise avec son type et ses bornes.
 */
export function validerReglesNotation(surcharge: unknown): ResultatReglesNotation {
  if (!surcharge || typeof surcharge !== "object" || Array.isArray(surcharge)) {
    return { ok: false, erreur: MESSAGE_REGLES_ABSENTES };
  }
  const s = surcharge as Record<string, unknown>;
  const schema = s.schema;
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    return { ok: false, erreur: MESSAGE_REGLES_ABSENTES };
  }
  const sc = schema as Record<string, unknown>;
  if (
    !nombreDansPlage(sc.poidsCc, 0, 100) ||
    !nombreDansPlage(sc.poidsTp, 0, 100) ||
    !nombreDansPlage(sc.poidsExamen, 0, 100) ||
    !nombreDansPlage(s.seuilValidation, 0, 20) ||
    !(s.seuilCompensationSemestre === null || nombreDansPlage(s.seuilCompensationSemestre, 0, 20)) ||
    typeof s.juryPeutRelever !== "boolean" ||
    typeof s.meilleureSessionRattrapage !== "boolean" ||
    typeof s.compensationModule !== "boolean" ||
    typeof s.compensationSemestre !== "boolean" ||
    typeof s.statutDefaillantActif !== "boolean" ||
    typeof s.affichePonderations !== "boolean"
  ) {
    return { ok: false, erreur: MESSAGE_REGLES_ABSENTES };
  }
  return {
    ok: true,
    regles: {
      schema: { poidsCc: sc.poidsCc, poidsTp: sc.poidsTp, poidsExamen: sc.poidsExamen },
      seuilValidation: s.seuilValidation,
      juryPeutRelever: s.juryPeutRelever,
      meilleureSessionRattrapage: s.meilleureSessionRattrapage,
      compensationModule: s.compensationModule,
      compensationSemestre: s.compensationSemestre,
      seuilCompensationSemestre: s.seuilCompensationSemestre,
      statutDefaillantActif: s.statutDefaillantActif,
      affichePonderations: s.affichePonderations,
    },
  };
}

/**
 * Applique extra.reglesNotation sans repli : une règle absente ou illisible
 * lève une erreur claire et aucun calcul n'est lancé.
 */
export function resoudreRegles(
  _profil: ProfilEtablissement,
  surcharge?: unknown,
): ReglesNotation {
  const resultat = validerReglesNotation(surcharge);
  if (!resultat.ok) throw new Error(resultat.erreur);
  return resultat.regles;
}

export function validerReglesDepuisMarque(brand: {
  profilEtablissement: ProfilEtablissement;
  extra?: Record<string, unknown>;
}): ResultatReglesNotation {
  return validerReglesNotation(brand.extra?.reglesNotation);
}

/** Règles lues depuis la marque (stricte, sans valeur par défaut). */
export function reglesDepuisMarque(brand: {
  profilEtablissement: ProfilEtablissement;
  extra?: Record<string, unknown>;
}): ReglesNotation {
  const resultat = validerReglesDepuisMarque(brand);
  if (!resultat.ok) throw new Error(resultat.erreur);
  return resultat.regles;
}

/** Texte de la formule, généré depuis le schéma (pour l'écran Notes, étape 3). */
export function resumeSchemaNotation(regles: ReglesNotation): string {
  const { poidsCc, poidsTp, poidsExamen } = regles.schema;
  const parties: string[] = [];
  if (poidsCc > 0) parties.push(`${poidsCc} % CC`);
  if (poidsTp > 0) parties.push(`${poidsTp} % TP`);
  if (poidsExamen > 0) parties.push(`${poidsExamen} % examen`);
  return parties.length ? parties.join(" + ") : "Examen seul";
}

/* ------------------------------------------------------------------ */
/* Calculs                                                             */
/* ------------------------------------------------------------------ */

function arrondi2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Note finale d'une ECUE sans l'effet du jury (base de comparaison VC). */
function finaleSansJury(n: NoteEcue, regles: ReglesNotation): number | null {
  if (n.value === null) return null;
  // La note finale attend toutes les composantes de la matière (CC, TP, examen).
  if (n.aCc && n.cc === null) return null;
  if (n.aTp && n.tp === null) return null;
  const exam =
    regles.meilleureSessionRattrapage && n.retake !== null ? Math.max(n.value, n.retake) : n.value;
  const { poidsCc, poidsTp, poidsExamen } = regles.schema;
  let total: number;
  if (n.cc === null) {
    total = exam;
  } else if (poidsCc === 40 && poidsTp === 20 && poidsExamen === 40) {
    // Schéma école : calcul historique inchangé, au centième près.
    total = n.tp === null ? n.cc * 0.4 + exam * 0.6 : n.cc * 0.4 + n.tp * 0.2 + exam * 0.4;
  } else if (n.tp === null) {
    const somme = poidsCc + poidsExamen;
    total = somme > 0 ? (n.cc * poidsCc + exam * poidsExamen) / somme : exam;
  } else {
    const somme = poidsCc + poidsTp + poidsExamen;
    total = somme > 0 ? (n.cc * poidsCc + n.tp * poidsTp + exam * poidsExamen) / somme : exam;
  }
  return total;
}

/**
 * Note finale d'une ECUE. Avec les règles école (défaut), résultat
 * strictement identique à l'ancien calcul : CC 40 %, TP 20 %, examen 40 % ;
 * sans TP : CC 40 %, examen 60 % ; sans CC : examen seul ; meilleure session ;
 * le jury peut relever la note.
 */
export function computeFinalEcue(
  n: NoteEcue,
  regles: ReglesNotation = REGLES_ECOLE_INGENIEUR,
): number | null {
  const base = finaleSansJury(n, regles);
  if (base === null) return null;
  const total = regles.juryPeutRelever && n.jury !== null ? Math.max(base, n.jury) : base;
  return arrondi2(total);
}

export type DecisionEcue = "VO" | "VRAT" | "VC" | "NV" | "DEF" | null;

/** Décision au niveau ECUE (utile pour le détail déplié, étape 3). */
/** Vrai seulement si la défaillance est explicite (jamais déduite). */
export function estDefaillant(n: NoteEcue, regles: ReglesNotation): boolean {
  return regles.statutDefaillantActif && n.statutDefaillance === "DEFAILLANT";
}

export function decisionEcue(
  n: NoteEcue,
  regles: ReglesNotation = REGLES_ECOLE_INGENIEUR,
): DecisionEcue {
  if (estDefaillant(n, regles)) return "DEF";
  const finale = computeFinalEcue(n, regles);
  if (finale === null) return null;
  if (finale < regles.seuilValidation) return "NV";
  if (regles.compensationSemestre && regles.juryPeutRelever && n.jury !== null) {
    const base = finaleSansJury(n, regles);
    if (base !== null && n.jury > base) return "VC";
  }
  if (n.retake !== null && n.value !== null && n.retake > n.value) return "VRAT";
  return "VO";
}

export type DecisionModule = "VO" | "VRAT" | "VC" | "NV" | "DEF" | "...";

/** Consigne affichée pour un module défaillant explicite. */
export const CONSIGNE_DEFAILLANT = "Rattrapage obligatoire";

export type NoteModule = {
  code: string;
  finale: number | null;
  decision: DecisionModule;
  credits: number | null;
  /** Vrai tant qu'un module est défaillant ou une note manque. */
  provisoire: boolean;
  /** Vrai seulement si un module est explicitement DEFAILLANT. */
  aDefaillant: boolean;
  motifDefaillant: string | null;
  sourceDefaillance: SourceDefaillance | null;
  consigneDefaillant: string | null;
  detailEcue: { code: string; finale: number | null; decision: DecisionEcue }[];
};

function poidsEcue(def: Ecue | undefined, note: NoteEcue): number | null {
  if (def && def.coefficient !== null && def.coefficient > 0) return def.coefficient;
  if (note.coefficient !== null && note.coefficient > 0) return note.coefficient;
  if (def?.credits && def.credits > 0) return def.credits;
  if (note.credits !== null && note.credits > 0) return note.credits;
  return null;
}

/**
 * Note et décision d'un module : moyenne pondérée des ECUE (coefficients),
 * décision au niveau du module. DEF prioritaire si le profil l'active.
 * Sans toutes les notes publiées : finale null, décision « ... ».
 */
export function noteModule(
  moduleUe: ModuleUe,
  notes: NoteEcue[],
  regles: ReglesNotation = REGLES_ECOLE_INGENIEUR,
  options: { juryActif?: boolean } = {},
): NoteModule {
  // Les décisions (validé / non validé) ne s'affichent qu'après activation par le jury.
  const juryActif = options.juryActif ?? true;
  const parCode = new Map<string, NoteEcue>();
  const parCodeNormalise = new Map<string, NoteEcue>();
  for (const n of notes) {
    if (!parCode.has(n.code)) parCode.set(n.code, n);
    const cle = normaliserCode(n.code);
    if (!parCodeNormalise.has(cle)) parCodeNormalise.set(cle, n);
  }
  const trouverNote = (code: string) =>
    parCode.get(code) ?? parCodeNormalise.get(normaliserCode(code));
  const decisionEcueAffichee = (note: NoteEcue): DecisionEcue => {
    if (!juryActif) return estDefaillant(note, regles) ? "DEF" : null;
    return decisionEcue(note, regles);
  };
  const defaillante = notes.find((n) => estDefaillant(n, regles));
  if (defaillante) {
    return {
      code: moduleUe.code,
      finale: null,
      decision: "DEF",
      credits: moduleUe.credits,
      provisoire: true,
      aDefaillant: true,
      motifDefaillant: defaillante.motifDefaillance ?? null,
      sourceDefaillance: defaillante.sourceDefaillance ?? null,
      consigneDefaillant: CONSIGNE_DEFAILLANT,
      detailEcue: moduleUe.ecues.map((e) => {
        const n = trouverNote(e.code);
        return {
          code: e.code,
          finale: null,
          decision: (n && estDefaillant(n, regles) ? "DEF" : null) as DecisionEcue,
        };
      }),
    };
  }
  const detailEcue: NoteModule["detailEcue"] = [];
  let somme = 0;
  let poidsTotal = 0;
  let toutesPubliees = moduleUe.ecues.length > 0;
  let toutesValidees = true;
  let releveParJury = false;
  let rattrapageUtile = false;
  let poidsManquant = false;
  for (const def of moduleUe.ecues) {
    const note = trouverNote(def.code);
    const finale = note ? computeFinalEcue(note, regles) : null;
    detailEcue.push({
      code: def.code,
      finale,
      decision: note ? decisionEcueAffichee(note) : null,
    });
    if (!note || note.published === false || finale === null) {
      toutesPubliees = false;
      continue;
    }
    const poids = poidsEcue(def, note);
    if (poids === null) {
      // Sans coefficient ni crédit fourni, aucune moyenne n'est inventée.
      poidsManquant = true;
      continue;
    }
    somme += finale * poids;
    poidsTotal += poids;
    if (finale < regles.seuilValidation) toutesValidees = false;
    if (regles.juryPeutRelever && note.jury !== null) {
      const base = finaleSansJury(note, regles);
      if (base !== null && note.jury > base) releveParJury = true;
    }
    if (note.retake !== null && note.value !== null && note.retake > note.value) rattrapageUtile = true;
  }
  if (!toutesPubliees || poidsTotal === 0 || poidsManquant) {
    return {
      code: moduleUe.code,
      finale: null,
      decision: "...",
      credits: moduleUe.credits,
      provisoire: true,
      aDefaillant: false,
      motifDefaillant: null,
      sourceDefaillance: null,
      consigneDefaillant: null,
      detailEcue,
    };
  }
  const finale = arrondi2(somme / poidsTotal);
  const valide = finale >= regles.seuilValidation && (toutesValidees || regles.compensationModule);
  let decision: DecisionModule;
  if (!juryActif) decision = "...";
  else if (!valide) decision = "NV";
  // « VC » seulement si la compensation est activée dans la configuration
  // (défaut : désactivée). Sinon le jury relève la note sans changer le sigle.
  else if (releveParJury && regles.compensationSemestre) decision = "VC";
  else if (rattrapageUtile) decision = "VRAT";
  else decision = "VO";
  return {
    code: moduleUe.code,
    finale,
    decision,
    credits: moduleUe.credits,
    provisoire: false,
    aDefaillant: false,
    motifDefaillant: null,
    sourceDefaillance: null,
    consigneDefaillant: null,
    detailEcue,
  };
}

/**
 * Compensation dans le semestre : si elle est activée par les règles et la
 * moyenne des modules atteint le seuil, un module NV au-dessus du seuil de
 * compensation passe en VC. Désactivée par défaut dans les deux profils.
 */
export function appliquerCompensationSemestre(resultats: NoteModule[], regles: ReglesNotation): NoteModule[] {
  if (!regles.compensationSemestre || regles.seuilCompensationSemestre === null) return resultats;
  const publies = resultats.filter((r) => r.finale !== null);
  if (!publies.length) return resultats;
  const poids = (r: NoteModule) => (r.credits !== null && r.credits > 0 ? r.credits : 0);
  const totalPoids = publies.reduce((s, r) => s + poids(r), 0);
  if (totalPoids === 0) return resultats;
  const moyenne = publies.reduce((s, r) => s + (r.finale as number) * poids(r), 0) / totalPoids;
  if (moyenne < regles.seuilValidation) return resultats;
  const seuilComp = regles.seuilCompensationSemestre;
  return resultats.map((r) =>
    r.decision === "NV" && r.finale !== null && r.finale >= seuilComp
      ? { ...r, decision: "VC" as DecisionModule }
      : r,
  );
}

/* ------------------------------------------------------------------ */
/* Pont depuis les lignes actuelles (une ligne = un module école,      */
/* ou une ECUE en LMD après l'étape 4).                                */
/* ------------------------------------------------------------------ */

export type LigneNoteBrute = {
  courseCode: string;
  courseTitle: string;
  cc: number | null;
  tp: number | null;
  value: number | null;
  retake: number | null;
  jury: number | null;
  coefficient: number | null;
  credits: number | null;
  semester: string;
  published: boolean;
  /** La matière comporte un CC / un TP (déduit des évaluations déclarées). */
  aCc?: boolean;
  aTp?: boolean;
};

/** Regroupe des lignes de notes en modules UE (code parent commun). */
export function modulesDepuisLignes(lignes: LigneNoteBrute[]): ModuleUe[] {
  const groupes = new Map<
    string,
    { titre: string; semestre: number; ecues: Ecue[] }
  >();
  for (const l of lignes) {
    const analyse = analyserCode(l.courseCode);
    const codeModule = analyse.ok ? analyse.valeur.codeModule : normaliserCode(l.courseCode);
    const semestre = analyse.ok ? analyse.valeur.semestre : semestreEnNombre(l.semester) ?? 0;
    const g = groupes.get(codeModule) ?? { titre: l.courseTitle, semestre, ecues: [] as Ecue[] };
    if (!analyse.ok || analyse.valeur.type === "MODULE") g.titre = l.courseTitle;
    g.ecues.push({
      code: normaliserCode(l.courseCode) || l.courseCode,
      intitule: l.courseTitle,
      coefficient: l.coefficient,
      credits: l.credits,
      modalites: [],
    });
    groupes.set(codeModule, g);
  }
  return [...groupes.entries()]
    .map(([code, g]) => ({
      code,
      intitule: g.titre,
      semestre: g.semestre,
      credits: g.ecues.every((e) => e.credits !== null && e.credits !== undefined)
        ? g.ecues.reduce((s, e) => s + (e.credits as number), 0)
        : null,
      ecues: g.ecues,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/* ------------------------------------------------------------------ */
/* Projection d'affichage (étape 3) : une ligne par module UE.        */
/* Les lignes de notes restent au niveau ECUE ; on les regroupe par   */
/* code de module parent, on calcule la note et la décision du       */
/* module, puis la compensation de semestre si elle est activée.     */
/* ------------------------------------------------------------------ */

export type LigneAffichageModule = LigneNoteBrute & {
  id: string;
  /** Note finale déjà calculée côté serveur (40/20/40 école ; pour le détail ECUE). */
  final?: number | null;
  /** Défaillance explicite (donnée). Défaut NORMAL : jamais déduite. */
  statutDefaillance?: StatutDefaillance;
  motifDefaillance?: string | null;
  sourceDefaillance?: SourceDefaillance | null;
};

export type EcueAffichage = {
  ligne: LigneAffichageModule;
  /** Code formaté pour l'écran (MAT-301-1). */
  codeAffiche: string;
};

export type ModuleAffichage = {
  /** Code canonique du module (MAT301). */
  code: string;
  /** Code du module formaté pour l'écran (MAT-301). */
  codeAffiche: string;
  titre: string;
  /** Somme des crédits des ECUE du module. Null si un crédit manque. */
  credits: number | null;
  ecues: EcueAffichage[];
  note: NoteModule;
};

/**
 * Regroupe les lignes (ECUE) en modules affichés, dans l'ordre
 * d'apparition. Le titre du module est celui de la ligne de type
 * module si elle existe, sinon celui de la première ECUE.
 * DEF ne vient QUE du champ explicite statutDefaillance = "DEFAILLANT".
 * Une ligne publiée sans note et NORMAL affiche « … » (en cours).
 */
export function modulesAffichage(
  lignes: LigneAffichageModule[],
  regles: ReglesNotation,
  options: { juryActif?: boolean } = {},
): ModuleAffichage[] {
  const groupes = new Map<string, { titre: string; lignes: LigneAffichageModule[] }>();
  for (const l of lignes) {
    const code = codeModuleDe(l.courseCode) ?? normaliserCode(l.courseCode) ?? "";
    const cle = code || l.courseCode;
    const g = groupes.get(cle) ?? { titre: l.courseTitle, lignes: [] as LigneAffichageModule[] };
    const a = analyserCode(l.courseCode);
    if (a.ok && a.valeur.type === "MODULE") g.titre = l.courseTitle;
    g.lignes.push(l);
    groupes.set(cle, g);
  }
  const bruts = [...groupes.entries()].map(([code, g]) => {
    const moduleUe: ModuleUe = {
      code,
      intitule: g.titre,
      semestre: g.lignes.length ? (semestreEnNombre(g.lignes[0].semester) ?? 0) : 0,
      credits: g.lignes.every((l) => l.credits !== null) ? g.lignes.reduce((s, l) => s + (l.credits as number), 0) : null,
      ecues: g.lignes.map((l) => ({
        code: l.courseCode,
        intitule: l.courseTitle,
        coefficient: l.coefficient,
        credits: l.credits,
        modalites: [],
      })),
    };
    const notes: NoteEcue[] = g.lignes.map((l) => ({
      code: l.courseCode,
      cc: l.cc,
      tp: l.tp,
      value: l.value,
      retake: l.retake,
      jury: l.jury,
      coefficient: l.coefficient,
      credits: l.credits,
      published: l.published,
      aCc: l.aCc,
      aTp: l.aTp,
      statutDefaillance: l.statutDefaillance ?? "NORMAL",
      motifDefaillance: l.motifDefaillance ?? null,
      sourceDefaillance: l.sourceDefaillance ?? null,
    }));
    return {
      code,
      titre: g.titre,
      credits: moduleUe.credits,
      moduleUe,
      notes,
      ecues: g.lignes.map((l) => ({ ligne: l, codeAffiche: formaterCode(l.courseCode) })),
    };
  });
  const notesModules = appliquerCompensationSemestre(
    bruts.map((b) => noteModule(b.moduleUe, b.notes, regles, options)),
    regles,
  );
  return bruts.map((b, i) => ({
    code: b.code,
    codeAffiche: formaterCodeModule(b.code),
    titre: b.titre,
    credits: b.credits,
    ecues: b.ecues,
    note: notesModules[i],
  }));
}

/** Résumé du semestre affiché sous la table : moyenne pondérée (crédits) des modules publiés et nombre de modules validés. */
export function resumeModules(modules: ModuleAffichage[]): {
  moyenne: number | null;
  valides: number;
  total: number;
  creditsValides: number;
  creditsTotal: number;
  /** Vrai seulement s'il y a au moins un DEF explicite. */
  aDefaillant: boolean;
  provisoire: boolean;
} {
  const publies = modules.filter((m) => m.note.finale !== null);
  const poids = (m: ModuleAffichage) => (m.credits !== null && m.credits > 0 ? m.credits : 0);
  const totalPoids = publies.reduce((s, m) => s + poids(m), 0);
  const moyenne = publies.length && totalPoids > 0
    ? Math.round(
        (publies.reduce((s, m) => s + (m.note.finale as number) * poids(m), 0) / totalPoids) *
          100,
      ) / 100
    : null;
  const validesMods = modules.filter((m) =>
    ["VO", "VRAT", "VC"].includes(m.note.decision),
  );
  const aDefaillant = modules.some((m) => m.note.decision === "DEF" || m.note.aDefaillant);
  return {
    moyenne,
    valides: validesMods.length,
    total: modules.length,
    creditsValides: validesMods.reduce((s, m) => s + (m.credits ?? 0), 0),
    creditsTotal: modules.reduce((s, m) => s + (m.credits ?? 0), 0),
    aDefaillant,
    provisoire: aDefaillant,
  };
}
