// Configuration unique des regles d'absences et du conseil de discipline.
// Les nombres sont des EXEMPLES : a remplacer par les valeurs du reglement
// interieur apres verification avec la scolarite.
//
// PROFIL ECOLE_INGENIEUR (inchangé) : comptage GLOBAL sur le semestre,
// seuils jaune/orange/rouge et convocation automatique au conseil de
// discipline à 5 absences. `ABSENCES_RULES` et `absenceLevel` ci-dessous
// restent la source de vérité de ce profil, sans aucune régression.
//
// PROFIL UNIVERSITE_LMD : politique d'absences comptée PAR MATIÈRE (ECUE)
// et par modalité, jamais globalement. Les seuils, tolérances, délais et
// sanctions viennent uniquement de la configuration centrale
// (`extra.politiqueAbsences` du document de configuration). Aucune matrice
// n'est codée par défaut en production : sans configuration complète, la
// politique vaut `null` (« non configuré ») et aucune sanction n'est
// calculée. Les valeurs de démonstration vivent dans le seed
// (`prisma/configuration-demo.mjs`), envoyées comme une configuration.
// L'évaluation se fait côté serveur, à l'écriture (absence ajoutée,
// justifiée ou refusée), et les compteurs sont stockés par
// (étudiant, ECUE, modalité) — voir le modèle Prisma `CompteurAbsence`.
// Elle n'est jamais recalculée à chaque affichage.

import type { ProfilEtablissement } from "./vocabulaire";
import { codeModuleDe } from "./modules";

export const ABSENCES_RULES = {
  countsTowardDiscipline: ["NON_JUSTIFIEE"] as const,
  pendingCounts: false,
  levels: { yellow: 2, orange: 3, red: 5 },
  disciplineThreshold: 5,
  moduleThreshold: 3,
} as const;

export type AbsenceLevel = "green" | "yellow" | "orange" | "red";

export function absenceLevel(n: number): AbsenceLevel {
  const { yellow, orange, red } = ABSENCES_RULES.levels;
  if (n >= red) return "red";
  if (n >= orange) return "orange";
  if (n >= yellow) return "yellow";
  return "green";
}

/* ------------------------------------------------------------------ */
/* Politique d'absences LMD (prompt 2/2, étape 1)                      */
/* ------------------------------------------------------------------ */

/** Modalités de séance comptabilisées par la politique. */
export type ModaliteAbsence = "CM" | "TD" | "TP" | "CC" | "EXAMEN";

/** Statuts d'une absence côté LMD (affichés en lettres colorées). */
export type StatutAbsenceLmd = "NON_JUSTIFIEE" | "EN_ATTENTE" | "JUSTIFIEE" | "REFUSEE";

/** Conséquence d'un seuil dépassé ou d'une absence à tolérance zéro. */
export type SanctionAbsence =
  | "AUCUNE"
  | "EXCLUSION_EPREUVE"
  | "NOTE_ZERO_SEANCE"
  | "ZERO_DEVOIR"
  | "DEF";

/** Niveau d'alerte d'un compteur (étape 2 : couleur de la bande). */
export type NiveauAlerte = "VERT" | "JAUNE" | "ORANGE" | "ROUGE";

export type RegleModalite = {
  /** La modalité est suivie (comptabilisée). CM : false par défaut. */
  suivi: boolean;
  obligatoire: boolean;
  /** Tolérance fixe ; null = règle dynamique (TD : min/max selon le volume). */
  tolerance: number | null;
  toleranceMin?: number;
  toleranceMax?: number;
  /** "VOLUME_HORAIRE" : 2 si l'ECUE fait ≤ 20 h, 3 sinon (valeurs de la règle). */
  regleTolerance?: "VOLUME_HORAIRE";
  sanction: SanctionAbsence;
  /** La sanction pose le statut Défaillant (DEF) sur l'ECUE. */
  resultatDefaillant: boolean;
  /** Délai de justification en heures ; null si `delaiJustif` n'est pas HEURES. */
  delaiJustifH: number | null;
  /** EXAMEN : justificatif AVANT la délibération du jury (pas d'heures). */
  delaiJustif: "HEURES" | "AVANT_DELIBERATION";
  /** CC justifié : neutralisation ou épreuve de remplacement possible. */
  neutralisable?: boolean;
  /** EXAMEN : passage obligatoire en rattrapage. */
  rattrapageObligatoire?: boolean;
  /** EXAMEN : bloque toute compensation dans le module et le semestre. */
  bloqueCompensation?: boolean;
};

export type PolitiqueAbsences = {
  comptage: "PAR_ECUE" | "GLOBAL";
  modalites: Record<ModaliteAbsence, RegleModalite>;
  /** Justificatifs recevables (codes ; libellés dans JUSTIFICATIFS_RECEVABLES). */
  justificatifsRecevables: string[];
  /** DEF non justifié chez un boursier : risque de suspension (ANAB). */
  boursierSuspension: boolean;
  /** Pièce papier originale exigée à remettre au secrétariat (étape 3). */
  justificatifOriginalRequis: boolean;
  /** Convocation automatique au conseil de discipline (école : oui ; LMD : non). */
  autoConvocation: boolean;
  /** Seuils globaux du profil école uniquement (comptage GLOBAL). */
  seuilsGlobaux?: { jaune: number; orange: number; rouge: number; conseil: number };
};

/**
 * Justificatifs recevables en LMD (libellés affichés, étape 3).
 * Certificat médical délivré ou visé par le service médical de l'université
 * (ou un centre de santé public) ; acte de décès d'un parent proche ;
 * convocation officielle.
 */
export const JUSTIFICATIFS_RECEVABLES: Record<string, string> = {
  CERTIFICAT_MEDICAL:
    "Certificat médical délivré ou visé par le service médical de l'université ou un centre de santé public",
  ACTE_DECES_PARENT_PROCHE: "Acte de décès d'un parent proche",
  CONVOCATION_OFFICIELLE: "Convocation officielle",
};

const REGLE_CM_ECOLE: RegleModalite = {
  suivi: true,
  obligatoire: true,
  tolerance: null,
  sanction: "AUCUNE",
  resultatDefaillant: false,
  delaiJustifH: null,
  delaiJustif: "HEURES",
};

const REGLE_TD: RegleModalite = {
  suivi: true,
  obligatoire: true,
  tolerance: null, // règle dynamique selon le volume horaire de l'ECUE
  toleranceMin: 2,
  toleranceMax: 3,
  regleTolerance: "VOLUME_HORAIRE",
  sanction: "EXCLUSION_EPREUVE",
  resultatDefaillant: true,
  delaiJustifH: 72,
  delaiJustif: "HEURES",
};

const REGLE_TP: RegleModalite = {
  suivi: true,
  obligatoire: true,
  tolerance: 0,
  sanction: "NOTE_ZERO_SEANCE",
  resultatDefaillant: false,
  delaiJustifH: 72,
  delaiJustif: "HEURES",
};

const REGLE_CC: RegleModalite = {
  suivi: true,
  obligatoire: true,
  tolerance: 0,
  sanction: "ZERO_DEVOIR",
  resultatDefaillant: false,
  delaiJustifH: 48,
  delaiJustif: "HEURES",
  neutralisable: true,
};

const REGLE_EXAMEN: RegleModalite = {
  suivi: true,
  obligatoire: true,
  tolerance: 0,
  sanction: "DEF",
  resultatDefaillant: true,
  delaiJustifH: null,
  delaiJustif: "AVANT_DELIBERATION",
  rattrapageObligatoire: true,
  bloqueCompensation: true,
};

/**
 * Politique par défaut du profil école : comportement actuel inchangé
 * (comptage global, seuils 2/3/5, conseil de discipline à 5).
 * Les modalités ne servent qu'à décrire le profil ; le comptage école
 * reste global (`ABSENCES_RULES` ci-dessus), jamais par ECUE.
 */
export const POLITIQUE_ECOLE_INGENIEUR: PolitiqueAbsences = {
  comptage: "GLOBAL",
  modalites: { CM: { ...REGLE_CM_ECOLE }, TD: REGLE_TD, TP: REGLE_TP, CC: REGLE_CC, EXAMEN: REGLE_EXAMEN },
  justificatifsRecevables: [],
  boursierSuspension: false,
  justificatifOriginalRequis: false,
  autoConvocation: true,
  seuilsGlobaux: { jaune: 2, orange: 3, rouge: 5, conseil: 5 },
};

/**
 * Politique du profil école : comportement historique inchangé (comptage
 * global, seuils 2/3/5, conseil de discipline à 5).
 * Pour le profil UNIVERSITE_LMD, aucune politique par défaut : elle vient
 * de la configuration centrale, sinon `null` (non configuré).
 */
export function politiqueParProfil(profil: ProfilEtablissement): PolitiqueAbsences | null {
  return profil === "UNIVERSITE_LMD" ? null : POLITIQUE_ECOLE_INGENIEUR;
}

const SANCTIONS_VALIDES: SanctionAbsence[] = [
  "AUCUNE",
  "EXCLUSION_EPREUVE",
  "NOTE_ZERO_SEANCE",
  "ZERO_DEVOIR",
  "DEF",
];

function entierValide(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

function resoudreRegleModalite(
  base: RegleModalite,
  brut: unknown,
): RegleModalite {
  if (!brut || typeof brut !== "object") return base;
  const r = brut as Record<string, unknown>;
  const tolerance = entierValide(r.tolerance, 0, 50);
  const toleranceMin = entierValide(r.toleranceMin, 0, 50);
  const toleranceMax = entierValide(r.toleranceMax, 0, 50);
  const delai = entierValide(r.delaiJustifH, 1, 24 * 30);
  return {
    suivi: typeof r.suivi === "boolean" ? r.suivi : base.suivi,
    obligatoire: typeof r.obligatoire === "boolean" ? r.obligatoire : base.obligatoire,
    tolerance: r.tolerance === null ? null : (tolerance ?? base.tolerance),
    toleranceMin: toleranceMin ?? base.toleranceMin,
    toleranceMax: toleranceMax ?? base.toleranceMax,
    regleTolerance:
      r.regleTolerance === "VOLUME_HORAIRE" || r.regleTolerance === undefined
        ? (r.regleTolerance as RegleModalite["regleTolerance"]) ?? base.regleTolerance
        : base.regleTolerance,
    sanction:
      typeof r.sanction === "string" && (SANCTIONS_VALIDES as string[]).includes(r.sanction)
        ? (r.sanction as SanctionAbsence)
        : base.sanction,
    resultatDefaillant:
      typeof r.resultatDefaillant === "boolean" ? r.resultatDefaillant : base.resultatDefaillant,
    delaiJustifH: r.delaiJustifH === null ? null : (delai ?? base.delaiJustifH),
    delaiJustif:
      r.delaiJustif === "AVANT_DELIBERATION" || r.delaiJustif === "HEURES"
        ? r.delaiJustif
        : base.delaiJustif,
    neutralisable: typeof r.neutralisable === "boolean" ? r.neutralisable : base.neutralisable,
    rattrapageObligatoire:
      typeof r.rattrapageObligatoire === "boolean"
        ? r.rattrapageObligatoire
        : base.rattrapageObligatoire,
    bloqueCompensation:
      typeof r.bloqueCompensation === "boolean"
        ? r.bloqueCompensation
        : base.bloqueCompensation,
  };
}

const MODALITES_POLITIQUE: ModaliteAbsence[] = ["CM", "TD", "TP", "CC", "EXAMEN"];

function booleenStrict(v: unknown): v is boolean {
  return typeof v === "boolean";
}

function nombreOuNull(v: unknown, min: number, max: number): number | null | undefined {
  if (v === null) return null;
  return entierValide(v, min, max) ?? undefined;
}

/**
 * Construit une politique LMD STRICTE depuis la configuration centrale.
 * Tous les champs sont requis ; toute valeur absente ou invalide retourne
 * `null` (non configuré). Aucune valeur par défaut n'est inventée.
 */
function politiqueCompleteLmd(brut: unknown): PolitiqueAbsences | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const s = brut as Record<string, unknown>;
  if (s.comptage !== "PAR_ECUE" && s.comptage !== "GLOBAL") return null;
  if (!booleenStrict(s.boursierSuspension) || !booleenStrict(s.justificatifOriginalRequis) || !booleenStrict(s.autoConvocation)) {
    return null;
  }
  if (
    !Array.isArray(s.justificatifsRecevables) ||
    s.justificatifsRecevables.some((v) => typeof v !== "string" || !(v in JUSTIFICATIFS_RECEVABLES))
  ) {
    return null;
  }
  const modSrc = s.modalites;
  if (!modSrc || typeof modSrc !== "object" || Array.isArray(modSrc)) return null;
  const mod = modSrc as Record<string, unknown>;
  const modalites = {} as Record<ModaliteAbsence, RegleModalite>;
  for (const m of MODALITES_POLITIQUE) {
    const r = mod[m];
    if (!r || typeof r !== "object" || Array.isArray(r)) return null;
    const regle = r as Record<string, unknown>;
    const tolerance = nombreOuNull(regle.tolerance, 0, 50);
    const delai = nombreOuNull(regle.delaiJustifH, 1, 24 * 30);
    if (
      !booleenStrict(regle.suivi) ||
      !booleenStrict(regle.obligatoire) ||
      !booleenStrict(regle.resultatDefaillant) ||
      tolerance === undefined ||
      delai === undefined ||
      typeof regle.sanction !== "string" ||
      !(SANCTIONS_VALIDES as string[]).includes(regle.sanction) ||
      (regle.delaiJustif !== "HEURES" && regle.delaiJustif !== "AVANT_DELIBERATION")
    ) {
      return null;
    }
    let toleranceMin: number | undefined;
    let toleranceMax: number | undefined;
    let regleTolerance: RegleModalite["regleTolerance"];
    if (regle.regleTolerance !== undefined) {
      if (regle.regleTolerance !== "VOLUME_HORAIRE") return null;
      const min = entierValide(regle.toleranceMin, 0, 50);
      const max = entierValide(regle.toleranceMax, 0, 50);
      if (min === null || max === null || min > max) return null;
      toleranceMin = min;
      toleranceMax = max;
      regleTolerance = "VOLUME_HORAIRE";
    } else if (regle.toleranceMin !== undefined || regle.toleranceMax !== undefined) {
      return null;
    }
    const optionnels: Partial<RegleModalite> = {};
    for (const cle of ["neutralisable", "rattrapageObligatoire", "bloqueCompensation"] as const) {
      if (cle in regle) {
        if (!booleenStrict(regle[cle])) return null;
        optionnels[cle] = regle[cle] as boolean;
      }
    }
    modalites[m] = {
      suivi: regle.suivi,
      obligatoire: regle.obligatoire,
      tolerance,
      toleranceMin,
      toleranceMax,
      regleTolerance,
      sanction: regle.sanction as SanctionAbsence,
      resultatDefaillant: regle.resultatDefaillant,
      delaiJustifH: delai,
      delaiJustif: regle.delaiJustif,
      ...optionnels,
    };
  }
  let seuilsGlobaux: PolitiqueAbsences["seuilsGlobaux"];
  if (s.seuilsGlobaux !== undefined) {
    if (!s.seuilsGlobaux || typeof s.seuilsGlobaux !== "object" || Array.isArray(s.seuilsGlobaux)) return null;
    const g = s.seuilsGlobaux as Record<string, unknown>;
    const jaune = entierValide(g.jaune, 0, 500);
    const orange = entierValide(g.orange, 0, 500);
    const rouge = entierValide(g.rouge, 0, 500);
    const conseil = entierValide(g.conseil, 0, 500);
    if (jaune === null || orange === null || rouge === null || conseil === null) return null;
    seuilsGlobaux = { jaune, orange, rouge, conseil };
  }
  return {
    comptage: s.comptage,
    modalites,
    justificatifsRecevables: [...(s.justificatifsRecevables as string[])],
    boursierSuspension: s.boursierSuspension,
    justificatifOriginalRequis: s.justificatifOriginalRequis,
    autoConvocation: s.autoConvocation,
    seuilsGlobaux,
  };
}

/**
 * Lit la politique d'absences depuis la configuration centrale
 * (`extra.politiqueAbsences`).
 * - Profil école : comportement historique inchangé (défaut + surcharge).
 * - Profil LMD : configuration strictement complète ; sans elle, `null`.
 */
export function resoudrePolitiqueAbsences(
  profil: ProfilEtablissement,
  surcharge?: unknown,
): PolitiqueAbsences | null {
  if (profil === "UNIVERSITE_LMD") {
    return politiqueCompleteLmd(surcharge);
  }
  const base = POLITIQUE_ECOLE_INGENIEUR;
  if (!surcharge || typeof surcharge !== "object") return base;
  const s = surcharge as Record<string, unknown>;
  const modSrc = (s.modalites ?? {}) as Record<string, unknown>;
  const modalites = (Object.keys(base.modalites) as ModaliteAbsence[]).reduce(
    (acc, m) => ({ ...acc, [m]: resoudreRegleModalite(base.modalites[m], modSrc[m]) }),
    {} as Record<ModaliteAbsence, RegleModalite>,
  );
  const justificatifs = Array.isArray(s.justificatifsRecevables)
    ? s.justificatifsRecevables.filter((v): v is string => typeof v === "string" && v in JUSTIFICATIFS_RECEVABLES)
    : base.justificatifsRecevables;
  return {
    comptage: s.comptage === "GLOBAL" || s.comptage === "PAR_ECUE" ? s.comptage : base.comptage,
    modalites,
    justificatifsRecevables: justificatifs.length ? justificatifs : base.justificatifsRecevables,
    boursierSuspension:
      typeof s.boursierSuspension === "boolean" ? s.boursierSuspension : base.boursierSuspension,
    justificatifOriginalRequis:
      typeof s.justificatifOriginalRequis === "boolean"
        ? s.justificatifOriginalRequis
        : base.justificatifOriginalRequis,
    autoConvocation:
      typeof s.autoConvocation === "boolean" ? s.autoConvocation : base.autoConvocation,
    seuilsGlobaux: base.seuilsGlobaux,
  };
}

/** Politique lue depuis la marque. `null` si le profil LMD n'est pas configuré. */
export function politiqueDepuisMarque(brand: {
  profilEtablissement: ProfilEtablissement;
  extra?: Record<string, unknown>;
}): PolitiqueAbsences | null {
  return resoudrePolitiqueAbsences(brand.profilEtablissement, brand.extra?.politiqueAbsences);
}

/* ------------------------------------------------------------------ */
/* Tolérance par ECUE et échéance de justification                     */
/* ------------------------------------------------------------------ */

/** Informations d'une ECUE utilisées par la politique (surcharge possible). */
export type EcueAbsenceInfo = {
  /** Volume horaire de l'ECUE (règle TD : ≤ 20 h → tolérance min). */
  volumeHoraireH?: number | null;
  /** Tolérance propre à cette ECUE (prioritaire sur la règle de modalité). */
  tolerance?: number | null;
  /** TP éliminatoire : une absence non justifiée empêche la validation. */
  tpEliminatoire?: boolean;
};

/**
 * Tolérance applicable à une ECUE pour une modalité.
 * Priorité : tolérance propre à l'ECUE, puis règle de la modalité
 * (TD : volume horaire ≤ 20 h → toleranceMin, sinon toleranceMax ;
 * volume inconnu → toleranceMin), puis tolérance fixe de la modalité.
 * Null : modalité sans notion de tolérance (CM non suivi).
 */
export function tolerancePourEcue(
  regle: RegleModalite,
  ecue?: EcueAbsenceInfo,
): number | null {
  if (ecue && typeof ecue.tolerance === "number") return ecue.tolerance;
  if (regle.regleTolerance === "VOLUME_HORAIRE") {
    const min = regle.toleranceMin ?? 2;
    const max = regle.toleranceMax ?? min;
    const vh = ecue?.volumeHoraireH;
    return typeof vh === "number" && vh > 20 ? max : min;
  }
  return regle.tolerance;
}

/** Échéance de justification (enregistrement + délai) ; null si sans objet. */
export function echeanceJustification(
  enregistreeLe: Date | string,
  regle: RegleModalite,
): Date | null {
  if (regle.delaiJustif !== "HEURES" || regle.delaiJustifH === null) return null;
  const d = typeof enregistreeLe === "string" ? new Date(enregistreeLe) : enregistreeLe;
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + regle.delaiJustifH * 3600_000);
}

/* ------------------------------------------------------------------ */
/* Évaluation côté serveur : compteurs par (ECUE, modalité)            */
/* ------------------------------------------------------------------ */

/** Une absence reçue du logiciel de gestion (saisie par les enseignants). */
export type AbsenceRecue = {
  id?: string;
  /** Code canonique de l'ECUE (ex. MAT3011). */
  ecueCode: string;
  modalite: ModaliteAbsence;
  statut: StatutAbsenceLmd;
  /** Date d'enregistrement de l'absence (point de départ du délai). */
  enregistreeLe: Date | string;
};

/** Compteur stocké par (étudiant, ECUE, modalité) — voir Prisma. */
export type CompteurEcueModalite = {
  ecueCode: string;
  /** Code canonique du module parent (MAT3011 → MAT301). */
  codeModule: string;
  modalite: ModaliteAbsence;
  /** Tolérance applicable à cette ECUE (null : sans notion de tolérance). */
  tolerance: number | null;
  nonJustifiees: number;
  /** Nombre compté pour la sanction : NON_JUSTIFIEE + REFUSEE. */
  comptees: number;
  enAttente: number;
  justifiees: number;
  refusees: number;
  /** Conséquence déclenchée dès maintenant (null : aucune). */
  consequence: SanctionAbsence | null;
  /** DEF posé sur l'ECUE (exclusion TD ou absence à l'examen). */
  defaillant: boolean;
  /** L'ECUE ne peut pas être validée (DEF, ou TP éliminatoire non justifié). */
  bloqueValidationMatiere: boolean;
  /** Le module parent ne peut pas être validé en session ordinaire. */
  bloqueModule: boolean;
  /** Toute compensation du module et du semestre est bloquée. */
  bloqueCompensation: boolean;
  /** Échéance la plus proche parmi les absences à justifier (null : aucune). */
  echeanceJustif: Date | null;
  /** Au moins une échéance dépassée sans justification (étape 2). */
  delaiDepasse: boolean;
  /** Niveau d'alerte de ce compteur (étape 2 : couleur de la bande). */
  niveau: NiveauAlerte;
};

export type EvaluationAbsences = {
  compteurs: CompteurEcueModalite[];
  /** Codes des modules (UE) bloqués par une DEF d'une de leurs ECUE. */
  modulesBloques: string[];
  /** Codes des ECUE en DEF. */
  ecuesDefaillantes: string[];
  aDefaillant: boolean;
  bloqueCompensationSemestre: boolean;
};

function niveauDuCompteur(
  regle: RegleModalite,
  tolerance: number | null,
  comptees: number,
  consequence: SanctionAbsence | null,
): NiveauAlerte {
  if (consequence !== null && consequence !== "AUCUNE") return "ROUGE";
  // TD : compte < tolérance → JAUNE ; compte == tolérance → ORANGE.
  if (tolerance !== null && tolerance > 0 && regle.sanction !== "AUCUNE") {
    if (comptees >= tolerance) return "ORANGE"; // dernière absence tolérée
    if (comptees >= 1) return "JAUNE";
  }
  return "VERT";
}

/**
 * Évalue les absences reçues selon la politique LMD : comptage PAR ECUE
 * et par modalité, jamais global. Une défaillance dans UNE matière suffit
 * à bloquer la validation du module parent.
 *
 * Appelée côté serveur à l'écriture (absence ajoutée / justifiée /
 * refusée) ; le résultat alimente les compteurs stockés
 * `(étudiant, ECUE, modalité)` (modèle Prisma `CompteurAbsence`).
 *
 * - CM non suivi (suivi: false) : masqué, aucun compteur.
 * - EN_ATTENTE ne compte pas tant que la scolarité n'a pas tranché ;
 *   REFUSEE compte comme non justifiée ; JUSTIFIEE ne compte plus.
 * - TD : compte > tolérance → EXCLUSION_EPREUVE + DEF + module bloqué.
 * - TP / CC : première absence comptée → note 0 (séance / devoir) ;
 *   TP éliminatoire : la matière ne peut pas être validée.
 * - EXAMEN : première absence comptée → DEF, module bloqué,
 *   compensation bloquée dans le module et le semestre.
 */
export function evaluerAbsences(
  absences: AbsenceRecue[],
  politique: PolitiqueAbsences | null,
  infosEcue: Record<string, EcueAbsenceInfo> = {},
  maintenant: Date = new Date(),
): EvaluationAbsences {
  // Sans politique configurée : aucune sanction, aucun compteur calculé.
  if (!politique) {
    return {
      compteurs: [],
      modulesBloques: [],
      ecuesDefaillantes: [],
      aDefaillant: false,
      bloqueCompensationSemestre: false,
    };
  }
  const groupes = new Map<string, AbsenceRecue[]>();
  for (const a of absences) {
    const regle = politique.modalites[a.modalite];
    if (!regle || !regle.suivi) continue; // CM non suivi : masqué
    const cle = `${a.ecueCode}|${a.modalite}`;
    const liste = groupes.get(cle) ?? [];
    liste.push(a);
    groupes.set(cle, liste);
  }
  const compteurs: CompteurEcueModalite[] = [];
  for (const [cle, liste] of groupes) {
    const [ecueCode, modalite] = cle.split("|") as [string, ModaliteAbsence];
    const regle = politique.modalites[modalite];
    const info = infosEcue[ecueCode];
    const tolerance = tolerancePourEcue(regle, info);
    let nonJustifiees = 0;
    let enAttente = 0;
    let justifiees = 0;
    let refusees = 0;
    let echeanceJustif: Date | null = null;
    let delaiDepasse = false;
    for (const a of liste) {
      if (a.statut === "JUSTIFIEE") justifiees++;
      else if (a.statut === "EN_ATTENTE") enAttente++;
      else if (a.statut === "REFUSEE") refusees++;
      else nonJustifiees++;
      if (a.statut === "NON_JUSTIFIEE" || a.statut === "EN_ATTENTE") {
        const ech = echeanceJustification(a.enregistreeLe, regle);
        if (ech) {
          if (!echeanceJustif || ech < echeanceJustif) echeanceJustif = ech;
          if (ech.getTime() < maintenant.getTime()) delaiDepasse = true;
        }
      }
    }
    const comptees = nonJustifiees + refusees;
    let consequence: SanctionAbsence | null = null;
    if (comptees > 0 && regle.sanction !== "AUCUNE") {
      if (tolerance === null || comptees > tolerance) consequence = regle.sanction;
    }
    const defaillant = regle.resultatDefaillant && consequence !== null;
    const bloqueValidationMatiere =
      defaillant || (modalite === "TP" && consequence === "NOTE_ZERO_SEANCE" && info?.tpEliminatoire === true);
    const bloqueModule = defaillant;
    compteurs.push({
      ecueCode,
      codeModule: codeModuleDe(ecueCode) ?? ecueCode,
      modalite,
      tolerance,
      nonJustifiees,
      comptees,
      enAttente,
      justifiees,
      refusees,
      consequence,
      defaillant,
      bloqueValidationMatiere,
      bloqueModule,
      bloqueCompensation: defaillant && regle.bloqueCompensation === true,
      echeanceJustif,
      delaiDepasse,
      niveau: niveauDuCompteur(regle, tolerance, comptees, consequence),
    });
  }
  const comp = (c: CompteurEcueModalite) => c;
  void comp;
  const modulesBloques = [...new Set(compteurs.filter((c) => c.bloqueModule).map((c) => c.codeModule))];
  const ecuesDefaillantes = compteurs.filter((c) => c.defaillant).map((c) => c.ecueCode);
  return {
    compteurs,
    modulesBloques,
    ecuesDefaillantes,
    aDefaillant: ecuesDefaillantes.length > 0,
    bloqueCompensationSemestre: compteurs.some((c) => c.bloqueCompensation),
  };
}
