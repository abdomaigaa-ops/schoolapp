import { db } from "./db";
import { codeModuleDe, modulesAffichage, REGLES_UNIVERSITE_LMD } from "./modules";
import { exigencesParMatiere, inscriptionsEtudiant, type ExigencesMatiere } from "./matieres";

/**
 * university-adapter
 * ------------------
 * Point d'entree unique entre School App et les donnees pedagogiques.
 *
 * Phase 1 : les donnees viennent de la base locale de School App.
 * Phase 2 : la meme interface sera implementee avec un client HTTP vers
 * l'API de la PGU (C# / .NET). Aucun ecran ne change.
 */

export type StudentView = {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  program: string;
  level: string;
  group: string;
  enrollmentStatus: string;
};

export type GradeStatus = "VALIDE" | "RATTRAPAGE" | "NON_VALIDE" | "ATTENTE";

export type StatutDefaillanceView = "NORMAL" | "DEFAILLANT";
export type SourceDefaillanceView = "EXAMEN_ABSENT" | "EXCLUSION_TD" | "SAISIE_SCOLARITE";

export type GradeView = {
  id: string;
  courseCode: string;
  courseTitle: string;
  cc: number | null;
  tp: number | null;
  value: number | null;
  retake: number | null;
  jury: number | null;
  final: number | null;
  status: GradeStatus;
  validationCode: "VO" | "VR" | "VC" | null;
  /** Coefficient central. Null s'il n'est pas fourni : aucune valeur inventée. */
  coefficient: number | null;
  /** Crédits centraux (décimaux). Null s'ils ne sont pas fournis. */
  credits: number | null;
  semester: string;
  year: string;
  published: boolean;
  /** Défaillance explicite. Défaut NORMAL : jamais déduite. */
  statutDefaillance: StatutDefaillanceView;
  motifDefaillance: string | null;
  sourceDefaillance: SourceDefaillanceView | null;
  /** La matière comporte un CC / un TP : la note est exigée pour la note finale. */
  exigeCc?: boolean;
  exigeTp?: boolean;
};

type RawNotes = {
  cc: number | null;
  tp: number | null;
  value: number | null;
  retake: number | null;
  jury: number | null;
};

/**
 * Note finale, calculee cote serveur.
 * Ponderation officielle : CC 40 %, TP 20 %, examen 40 %.
 * Sans TP : CC 40 %, examen 60 %. Sans CC : examen seul.
 * L'examen retenu est la meilleure des deux sessions. La note du jury
 * peut relever la note finale (validation par compensation).
 */
export function computeFinal(g: RawNotes, exigences?: ExigencesMatiere): number | null {
  if (g.value === null) return null;
  // Note finale seulement quand toutes les composantes de la matière sont saisies.
  if (exigences?.exigeCc && g.cc === null) return null;
  if (exigences?.exigeTp && g.tp === null) return null;
  const exam = g.retake !== null ? Math.max(g.value, g.retake) : g.value;
  let total: number;
  if (g.cc === null) total = exam;
  else if (g.tp === null) total = g.cc * 0.4 + exam * 0.6;
  else total = g.cc * 0.4 + g.tp * 0.2 + exam * 0.4;
  if (g.jury !== null) total = Math.max(total, g.jury);
  return Math.round(total * 100) / 100;
}

function statusOf(g: RawNotes, final: number | null): GradeStatus {
  if (final === null) return "ATTENTE";
  if (final >= 10) return "VALIDE";
  return g.retake === null ? "RATTRAPAGE" : "NON_VALIDE";
}

function validationCodeOf(g: RawNotes, final: number | null): "VO" | "VR" | "VC" | null {
  if (final === null || final < 10) return null;
  if (g.jury !== null) {
    const exam = g.retake !== null ? Math.max(g.value ?? 0, g.retake) : (g.value ?? 0);
    let base: number;
    if (g.cc === null) base = exam;
    else if (g.tp === null) base = g.cc * 0.4 + exam * 0.6;
    else base = g.cc * 0.4 + (g.tp ?? 0) * 0.2 + exam * 0.4;
    if (g.jury > base) return "VC";
  }
  if (g.retake !== null && g.value !== null && g.retake > g.value) return "VR";
  return "VO";
}

export type SlotView = {
  id: string;
  courseCode: string;
  courseTitle: string;
  week: number;
  day: number;
  start: string;
  end: string;
  kind: string;
  room: string;
  teacher: string;
  cancelled: boolean;
  modified: boolean;
  oldRoom: string | null;
  oldDay: number | null;
  oldStart: string | null;
  oldEnd: string | null;
  oldKind: string | null;
};

export type AbsenceStatus = "NON_JUSTIFIEE" | "EN_ATTENTE" | "JUSTIFIEE";

export type AbsenceView = {
  id: string;
  courseCode: string;
  courseTitle: string;
  date: string; // ISO
  start: string;
  end: string;
  kind: string;
  status: AbsenceStatus;
  reason: string | null;
  cumul: number;
};

export type ConvocationStatus = "Programmée" | "Effectuée" | "Reportée" | "Annulée";

export type ConvocationView = {
  id: string;
  date: string; // ISO
  location: string;
  object: string;
  reference: string | null;
  status: ConvocationStatus;
  origin: string | null;
  convenedBy: string | null;
  notifiedAt: string | null;
  deadline: string | null;
  autoFromAbsences: boolean;
};

export type SanctionStatus = "Active" | "Levée" | "Expirée";

export type SanctionView = {
  id: string;
  date: string; // ISO
  motif: string;
  reference: string | null;
  decision: string;
  status: SanctionStatus;
  detailedMotif: string | null;
  startDate: string | null;
  endDate: string | null;
  appealDelay: string | null;
};

export type DisciplineEvent =
  | {
      id: string;
      kind: "CONVOCATION";
      date: string; // ISO
      heure: string; // "HH:MM"
      titre: string;
      ref: string | null;
      lieu: string;
      decision?: undefined;
      statut: ConvocationStatus;
      origine: string | null;
      autoFromAbsences: boolean;
      convenedBy: string | null;
      notifiedAt: string | null;
      deadline: string | null;
    }
  | {
      id: string;
      kind: "SANCTION";
      date: string; // ISO
      heure?: undefined;
      titre: string;
      ref: string | null;
      lieu?: undefined;
      decision: string;
      statut: SanctionStatus;
      origine?: undefined;
      autoFromAbsences?: undefined;
      detailedMotif: string | null;
      startDate: string | null;
      endDate: string | null;
      appealDelay: string | null;
    };

export type CourseView = {
  id: string;
  code: string;
  title: string;
  teacher: string;
  credits: number | null;
  semester: string;
  year: string;
  description: string;
  resources: { id: string; title: string; kind: string; url: string }[];
};

export type StatsMetric = "final" | "cc" | "tp" | "value" | "retake";

export type CourseMetricStats = {
  count: number;
  min: number | null;
  max: number | null;
  average: number | null;
  median: number | null;
  q1: number | null;
  q3: number | null;
  studentValue: number | null;
  rank: number | null;
};

export type CourseStats = {
  courseCode: string;
  courseTitle: string;
  metrics: Record<StatsMetric, CourseMetricStats>;
};

export type UniversityAdapter = {
  listStudents(): Promise<StudentView[]>;
  getStudent(id: string): Promise<StudentView | null>;
  getGrades(studentId: string, year: string, semester?: string): Promise<GradeView[]>;
  getCourseStats(studentId: string, year: string, semester: string, courseCode: string): Promise<CourseStats>;
  getSchedule(studentId: string, year: string, week?: number): Promise<SlotView[]>;
  getAbsences(studentId: string, year: string): Promise<AbsenceView[]>;
  getConvocation(studentId: string): Promise<ConvocationView | null>;
  getConvocations(studentId: string): Promise<ConvocationView[]>;
  getSanctions(studentId: string): Promise<SanctionView[]>;
  getDisciplineEvents(studentId: string): Promise<DisciplineEvent[]>;
  getCourses(studentId: string, year: string): Promise<CourseView[]>;
  getYears(studentId: string): Promise<string[]>;
};

function gradeView(g: {
  id: string;
  cc: number | null;
  tp: number | null;
  value: number | null;
  retake: number | null;
  jury: number | null;
  coefficient: number;
  credits: number;
  semester: string;
  year: string;
  publishedAt: Date | null;
  statutDefaillance?: string | null;
  motifDefaillance?: string | null;
  sourceDefaillance?: string | null;
  course: { code: string; title: string };
}, exigences?: ExigencesMatiere): GradeView {
  const published = g.publishedAt !== null;
  const final = published ? computeFinal(g, exigences) : null;
  return {
    id: g.id,
    courseCode: g.course.code,
    courseTitle: g.course.title,
    cc: g.cc,
    tp: g.tp,
    value: g.value,
    retake: g.retake,
    jury: g.jury,
    final,
    status: statusOf(g, final),
    validationCode: validationCodeOf(g, final),
    coefficient: g.coefficient,
    credits: g.credits,
    semester: g.semester,
    year: g.year,
    published,
    statutDefaillance: g.statutDefaillance === "DEFAILLANT" ? "DEFAILLANT" : "NORMAL",
    motifDefaillance: g.motifDefaillance ?? null,
    sourceDefaillance:
      g.sourceDefaillance === "EXAMEN_ABSENT" || g.sourceDefaillance === "EXCLUSION_TD" || g.sourceDefaillance === "SAISIE_SCOLARITE"
        ? g.sourceDefaillance
        : null,
    exigeCc: exigences?.exigeCc ?? false,
    exigeTp: exigences?.exigeTp ?? false,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function medianOf(arr: number[]): number | null {
  if (arr.length === 0) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1
    ? s[m]
    : round2((s[m - 1] + s[m]) / 2);
}

function computeMetricStats(values: number[], studentValue: number | null): CourseMetricStats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = n ? sorted[0] : null;
  const max = n ? sorted[n - 1] : null;
  const average = n === 0 ? null : round2(values.reduce((s, v) => s + v, 0) / n);
  const median = medianOf(sorted);
  let q1: number | null = null;
  let q3: number | null = null;
  if (n > 0) {
    const half = Math.floor(n / 2);
    const lower = n % 2 === 1 ? sorted.slice(0, half) : sorted.slice(0, half);
    const upper = n % 2 === 1 ? sorted.slice(half + 1) : sorted.slice(half);
    q1 = medianOf(lower);
    q3 = medianOf(upper);
  }
  let rank: number | null = null;
  if (studentValue !== null) {
    const desc = [...values].sort((a, b) => b - a);
    const idx = desc.findIndex((v) => v === studentValue);
    if (idx >= 0) rank = idx + 1;
  }
  return { count: n, min, max, average, median, q1, q3, studentValue, rank };
}

const ALL_METRICS: StatsMetric[] = ["final", "cc", "tp", "value", "retake"];

function emptyMetric(): CourseMetricStats {
  return computeMetricStats([], null);
}

const localAdapter: UniversityAdapter = {
  async listStudents() {
    return db.student.findMany({ orderBy: { lastName: "asc" } });
  },
  async getStudent(id) {
    return db.student.findUnique({ where: { id } });
  },
  async getGrades(studentId, year, semester) {
    const rows = await db.grade.findMany({
      where: { annule: false, studentId, year, ...(semester ? { semester } : {}) },
      include: { course: true },
      orderBy: [{ semester: "asc" }, { course: { code: "asc" } }],
    });
    const exigences = await exigencesParMatiere(rows.map((r) => r.course.code));
    return rows.map((r) => gradeView(r, exigences.get(r.course.code)));
  },
  async getCourseStats(studentId, year, semester, courseCode) {
    const course = await db.course.findFirst({
      where: { code: courseCode },
    });
    if (!course) {
      // Statistiques par module UE : agrège les ECUE du module par étudiant.
      const coursesMod = await db.course.findMany({ where: { semester, year } });
      const ecuesMod = coursesMod.filter((c) => codeModuleDe(c.code) === courseCode.toUpperCase());
      if (ecuesMod.length > 1) {
        const rowsMod = await db.grade.findMany({
          where: { annule: false, courseId: { in: ecuesMod.map((c) => c.id) }, year, semester },
          include: { course: true },
        });
        const exigencesMod = await exigencesParMatiere(ecuesMod.map((c) => c.code));
        const parEtudiant = new Map<string, typeof rowsMod>();
        for (const r of rowsMod) {
          const arr = parEtudiant.get(r.studentId) ?? [];
          arr.push(r); parEtudiant.set(r.studentId, arr);
        }
        const finales: number[] = [];
        let studentFinal: number | null = null;
        const buckets2: Record<string, number[]> = { cc: [], tp: [], value: [], retake: [] };
        for (const [sid, rs] of parEtudiant) {
          const lignes = rs.filter((r) => r.publishedAt !== null).map((r) => ({
            id: r.id, courseCode: r.course.code, courseTitle: r.course.title,
            cc: r.cc, tp: r.tp, value: r.value, retake: r.retake, jury: r.jury,
            final: null, coefficient: r.coefficient, credits: r.credits,
            semester: r.semester, year: r.year, published: r.publishedAt !== null,
            statutDefaillance: (r.statutDefaillance === "DEFAILLANT" ? "DEFAILLANT" : "NORMAL") as "NORMAL" | "DEFAILLANT",
            motifDefaillance: r.motifDefaillance, sourceDefaillance: null,
            aCc: exigencesMod.get(r.course.code)?.exigeCc ?? false,
            aTp: exigencesMod.get(r.course.code)?.exigeTp ?? false,
          }));
          const mods = modulesAffichage(lignes, REGLES_UNIVERSITE_LMD);
          const f = mods[0]?.note.finale ?? null;
          if (f !== null) { finales.push(f); if (sid === studentId) studentFinal = f; }
          for (const r of rs) {
            if (r.publishedAt === null) continue;
            if (r.cc !== null) buckets2.cc.push(r.cc);
            if (r.tp !== null) buckets2.tp.push(r.tp);
            if (r.value !== null) buckets2.value.push(r.value);
            if (r.retake !== null) buckets2.retake.push(r.retake);
          }
        }
        const metricsMod = {} as Record<StatsMetric, CourseMetricStats>;
        metricsMod.final = computeMetricStats(finales, studentFinal);
        metricsMod.cc = computeMetricStats(buckets2.cc, null);
        metricsMod.tp = computeMetricStats(buckets2.tp, null);
        metricsMod.value = computeMetricStats(buckets2.value, null);
        metricsMod.retake = computeMetricStats(buckets2.retake, null);
        return { courseCode, courseTitle: ecuesMod[0].title, metrics: metricsMod };
      }
      const empty = emptyMetric();
      const metrics = Object.fromEntries(ALL_METRICS.map((m) => [m, { ...empty }])) as Record<
        StatsMetric,
        CourseMetricStats
      >;
      return { courseCode, courseTitle: courseCode, metrics };
    }
    const rows = await db.grade.findMany({
      where: { annule: false, courseId: course.id, year, semester },
      include: { course: true },
    });
    const exigencesCours = (await exigencesParMatiere([course.code])).get(course.code);
    const buckets: Record<StatsMetric, number[]> = {
      final: [],
      cc: [],
      tp: [],
      value: [],
      retake: [],
    };
    const studentValues: Record<StatsMetric, number | null> = {
      final: null,
      cc: null,
      tp: null,
      value: null,
      retake: null,
    };
    for (const r of rows) {
      const gv = gradeView({
        id: r.id,
        cc: r.cc,
        tp: r.tp,
        value: r.value,
        retake: r.retake,
        jury: r.jury,
        coefficient: r.coefficient,
        credits: r.credits,
        semester: r.semester,
        year: r.year,
        publishedAt: r.publishedAt,
        statutDefaillance: r.statutDefaillance,
        motifDefaillance: r.motifDefaillance,
        sourceDefaillance: r.sourceDefaillance,
        course: { code: r.course.code, title: r.course.title },
      }, exigencesCours);
      if (!gv.published) continue;
      const isStudent = r.studentId === studentId;
      if (gv.final !== null) {
        buckets.final.push(gv.final);
        if (isStudent) studentValues.final = gv.final;
      }
      if (gv.cc !== null) {
        buckets.cc.push(gv.cc);
        if (isStudent) studentValues.cc = gv.cc;
      }
      if (gv.tp !== null) {
        buckets.tp.push(gv.tp);
        if (isStudent) studentValues.tp = gv.tp;
      }
      if (gv.value !== null) {
        buckets.value.push(gv.value);
        if (isStudent) studentValues.value = gv.value;
      }
      if (gv.retake !== null) {
        buckets.retake.push(gv.retake);
        if (isStudent) studentValues.retake = gv.retake;
      }
    }
    const metrics = {} as Record<StatsMetric, CourseMetricStats>;
    for (const m of ALL_METRICS) {
      metrics[m] = computeMetricStats(buckets[m], studentValues[m]);
    }
    return { courseCode: course.code, courseTitle: course.title, metrics };
  },
  async getSchedule(studentId, year, week) {
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) return [];
    const rows = await db.scheduleSlot.findMany({
      where: { year, group: student.group, ...(week ? { week } : {}) },
      include: { course: true },
      orderBy: [{ day: "asc" }, { start: "asc" }],
    });
    return rows.map((s) => ({
      id: s.id,
      courseCode: s.course.code,
      courseTitle: s.course.title,
      week: s.week,
      day: s.day,
      start: s.start,
      end: s.end,
      kind: s.kind,
      room: s.room,
      teacher: s.teacher,
      cancelled: s.cancelled,
      modified: s.modified,
      oldRoom: s.oldRoom,
      oldDay: s.oldDay,
      oldStart: s.oldStart,
      oldEnd: s.oldEnd,
      oldKind: s.oldKind,
    }));
  },
  async getAbsences(studentId, year) {
    const rows = await db.absence.findMany({
      where: { annule: false, studentId },
      orderBy: { date: "desc" },
    });
    // Map courseCode -> title.
    const codes = [...new Set(rows.map((r) => r.courseCode).filter(Boolean))] as string[];
    const courses = codes.length
      ? await db.course.findMany({ where: { code: { in: codes } } })
      : [];
    const titleByCode = new Map(courses.map((c) => [c.code, c.title]));
    // Cumul : nombre d'absences dans la meme matiere depuis le debut du semestre
    // jusqu'a cette absence incluse (ordre chronologique par matiere).
    const byCourse = new Map<string, { date: Date; id: string }[]>();
    for (const r of rows) {
      const key = r.courseCode ?? "";
      if (!byCourse.has(key)) byCourse.set(key, []);
      byCourse.get(key)!.push({ date: r.date, id: r.id });
    }
    const cumulById = new Map<string, number>();
    for (const [, list] of byCourse) {
      const sorted = [...list].sort((a, b) => a.date.getTime() - b.date.getTime());
      sorted.forEach((item, idx) => cumulById.set(item.id, idx + 1));
    }
    return rows.map((r) => {
      const status: AbsenceStatus = r.justified
        ? "JUSTIFIEE"
        : r.pending
        ? "EN_ATTENTE"
        : "NON_JUSTIFIEE";
      return {
        id: r.id,
        courseCode: r.courseCode ?? "",
        courseTitle: titleByCode.get(r.courseCode ?? "") ?? r.courseCode ?? "Séance",
        date: r.date.toISOString(),
        start: r.start,
        end: r.end,
        kind: r.kind,
        status,
        reason: r.reason,
        cumul: cumulById.get(r.id) ?? 1,
      };
    });
  },
  async getConvocations(studentId) {
    const rows = await db.convocation.findMany({
      where: { studentId },
      orderBy: { date: "asc" },
    });
    return rows.map((c) => ({
      id: c.id,
      date: c.date.toISOString(),
      location: c.location,
      object: c.object,
      reference: c.reference,
      status: c.status as ConvocationView["status"],
      origin: c.origin,
      convenedBy: c.convenedBy,
      notifiedAt: c.notifiedAt ? c.notifiedAt.toISOString() : null,
      deadline: c.deadline ? c.deadline.toISOString() : null,
      autoFromAbsences: c.autoFromAbsences,
    }));
  },
  async getConvocation(studentId) {
    const all = await this.getConvocations(studentId);
    if (all.length === 0) return null;
    const upcoming = all.filter((c) => c.status === "Programmée" || c.status === "Reportée");
    const pick = upcoming.length > 0 ? upcoming[0] : all[0];
    return pick;
  },
  async getSanctions(studentId) {
    const rows = await db.sanction.findMany({
      where: { studentId },
      orderBy: { date: "desc" },
    });
    return rows.map((s) => ({
      id: s.id,
      date: s.date.toISOString(),
      motif: s.motif,
      reference: s.reference,
      decision: s.decision,
      status: s.status as SanctionView["status"],
      detailedMotif: s.detailedMotif,
      startDate: s.startDate ? s.startDate.toISOString() : null,
      endDate: s.endDate ? s.endDate.toISOString() : null,
      appealDelay: s.appealDelay,
    }));
  },
  async getDisciplineEvents(studentId) {
    const [convocations, sanctions] = await Promise.all([
      this.getConvocations(studentId),
      this.getSanctions(studentId),
    ]);
    const events: DisciplineEvent[] = [
      ...convocations.map((c) => ({
        id: c.id,
        kind: "CONVOCATION" as const,
        date: c.date,
        heure: (() => {
          const d = new Date(c.date);
          return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
        })(),
        titre: c.object,
        ref: c.reference,
        lieu: c.location,
        statut: c.status,
        origine: c.origin,
        autoFromAbsences: c.autoFromAbsences,
        convenedBy: c.convenedBy,
        notifiedAt: c.notifiedAt,
        deadline: c.deadline,
      })),
      ...sanctions.map((s) => ({
        id: s.id,
        kind: "SANCTION" as const,
        date: s.date,
        titre: s.motif,
        ref: s.reference,
        decision: s.decision,
        statut: s.status,
        detailedMotif: s.detailedMotif,
        startDate: s.startDate,
        endDate: s.endDate,
        appealDelay: s.appealDelay,
      })),
    ];
    // Tri unique : (1) convocations Programmée, de la plus proche à la plus
    // lointaine ; (2) le reste, du plus récent au plus ancien.
    const upcoming = events
      .filter((e) => e.kind === "CONVOCATION" && e.statut === "Programmée")
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const rest = events
      .filter((e) => !(e.kind === "CONVOCATION" && e.statut === "Programmée"))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return [...upcoming, ...rest];
  },
  async getCourses(studentId, year) {
    // Les matières viennent de l'inscription centrale (ECUE des UE des
    // semestres de l'inscription), même sans aucune note ni résultat.
    const inscriptions = await inscriptionsEtudiant(studentId);
    const deLAnnee = inscriptions.filter((i) => i.anneeCode === year);
    if (deLAnnee.length > 0) {
      const semestreIds = deLAnnee.flatMap((i) => i.semestres.map((s) => s.idCentral));
      if (semestreIds.length === 0) return [];
      const ecues = await db.eCUE.findMany({
        where: { annule: false, ue: { annule: false, semestreId: { in: semestreIds } } },
        include: {
          ue: { include: { semestre: true } },
          affectations: {
            where: { status: "ACTIVE", annule: false },
            include: { teacher: { select: { firstName: true, lastName: true } } },
          },
        },
        orderBy: { code: "asc" },
      });
      return ecues.map((c) => ({
        id: c.idCentral,
        code: c.code,
        title: c.libelle,
        teacher: c.affectations
          .map((a) => `${a.teacher.firstName} ${a.teacher.lastName}`.trim())
          .filter(Boolean)
          .join(", "),
        credits: c.credits === null ? null : Number(c.credits),
        semester: c.ue.semestre.code,
        year,
        description: c.description ?? "",
        resources: [],
      }));
    }
    // Jeu de démonstration sans inscription : matières du groupe de l'étudiant.
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) return [];
    const rows = await db.course.findMany({
      where: {
        year,
        annule: false,
        OR: [
          { slots: { some: { group: student.group, year } } },
          { grades: { some: { studentId } } },
        ],
      },
      include: { resources: true },
      orderBy: { code: "asc" },
    });
    return rows.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      teacher: c.teacher,
      credits: c.credits,
      semester: c.semester,
      year: c.year,
      description: c.description,
      resources: c.resources.map((r) => ({
        id: r.id,
        title: r.title,
        kind: r.kind,
        url: r.url,
      })),
    }));
  },
  async getYears(studentId) {
    const [rows, inscriptions] = await Promise.all([
      db.grade.findMany({
        where: { annule: false, studentId },
        select: { year: true },
        distinct: ["year"],
      }),
      inscriptionsEtudiant(studentId),
    ]);
    const annees = new Set<string>();
    for (const r of rows) annees.add(r.year);
    for (const i of inscriptions) annees.add(i.anneeCode);
    return [...annees].sort((a, b) => b.localeCompare(a));
  },
};

/**
 * Source unique des écrans : la base web locale (alimentée par la
 * synchronisation centrale). Aucun écran ne lit ni n'écrit directement vers
 * le central ; les écritures passent par la file sortante.
 */
export const adapter: UniversityAdapter = localAdapter;

export function average(grades: GradeView[]) {
  const published = grades.filter((g) => g.final !== null);
  const totalCoef = published.reduce((sum, g) => sum + (g.coefficient ?? 0), 0);
  if (totalCoef === 0)
    return { average: null, totalCoef: 0, totalCredits: 0, earnedCredits: 0, validated: 0 };
  const total = published.reduce((sum, g) => sum + (g.final as number) * (g.coefficient ?? 0), 0);
  const passed = published.filter((g) => (g.final as number) >= 10);
  return {
    average: Math.round((total / totalCoef) * 100) / 100,
    totalCoef,
    totalCredits: published.reduce((sum, g) => sum + (g.credits ?? 0), 0),
    earnedCredits: passed.reduce((sum, g) => sum + (g.credits ?? 0), 0),
    validated: passed.length,
  };
}
