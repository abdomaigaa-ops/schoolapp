import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { analyzeCsv, type CsvRejectedLine } from "@/lib/notes-csv";
import {
  buildErrorReportCsv,
  buildErrorReportFileName,
  ERROR_REPORT_HEADER,
} from "@/lib/notes-error-report";
import {
  IMPORT_ANALYSIS_TTL_MS,
  ImportAnalysisStore,
  importAnalysisStore,
} from "@/lib/notes-import-store";

const getCurrentTeacherMock = vi.hoisted(() => vi.fn());
const getFeuilleEnseignantMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/teacher-session", () => ({ getCurrentTeacher: getCurrentTeacherMock }));
vi.mock("@/app/enseignant/notes/notes-persistance", () => ({
  getFeuilleEnseignant: getFeuilleEnseignantMock,
}));

import { GET } from "@/app/api/enseignant/notes/[evaluationId]/import-analysis/[analysisId]/errors.csv/route";

const CODE_FEUILLE = "MAT3011-CC-2026S1";
const ETUDIANTS = ["ETU2400001", "ETU2400002", "ETU2400003", "ETU2400004"];

function ligne(partial: Partial<CsvRejectedLine> & { line: number }): CsvRejectedLine {
  return {
    matricule: "ETU2400099",
    nom: "Diallo",
    prenom: "Aïcha",
    noteLue: "12",
    motif: "Matricule absent de cette feuille",
    reason: "Ce matricule n'est pas dans cette feuille.",
    ...partial,
  };
}

describe("analyse CSV — données du rapport d'erreurs", () => {
  it("repère les 4 motifs, les lignes physiques, les noms et la note lue", () => {
    const csv = [
      "code_feuille;matricule;nom;prenom;note",
      `${CODE_FEUILLE};ETU2400001;Diallo;Aïcha;14,5`,
      "",
      `${CODE_FEUILLE};ETU2400099;Nouveau;Élève;12`,
      `${CODE_FEUILLE};ETU2400004;Hamidou Garba Souleymane;Fatimata Zahra;21`,
      `${CODE_FEUILLE};ETU2400003;Maïga;Issoufou;adm`,
      `${CODE_FEUILLE};ETU2400002;Abdoulaye Hamidou;Abdelwahabou;10`,
      `${CODE_FEUILLE};ETU2400002;Abdoulaye Hamidou;Abdelwahabou;11`,
    ].join("\r\n");
    const preview = analyzeCsv(csv, CODE_FEUILLE, ETUDIANTS, "copie.csv", 300, false);
    expect(preview.fileError).toBeNull();
    expect(preview.ready).toEqual([{ matricule: "ETU2400001", note: "14,5" }]);
    expect(preview.rejectedCount).toBe(5);
    expect(preview.rejected).toHaveLength(5);
    expect(preview.rejected.map((r) => r.line)).toEqual([4, 5, 6, 7, 8]);
    expect(preview.rejected.map((r) => r.motif)).toEqual([
      "Matricule absent de cette feuille",
      "Note hors plage",
      "Note illisible",
      "Matricule en double",
      "Matricule en double",
    ]);
    expect(preview.rejected[0]).toMatchObject({
      matricule: "ETU2400099",
      nom: "Nouveau",
      prenom: "Élève",
      noteLue: "12",
    });
    expect(preview.rejected[1]).toMatchObject({
      nom: "Hamidou Garba Souleymane",
      prenom: "Fatimata Zahra",
      noteLue: "21",
    });
    expect(preview.rejected[2]).toMatchObject({ noteLue: "adm" });
    expect(preview.rejected[3]).toMatchObject({
      matricule: "ETU2400002",
      nom: "Abdoulaye Hamidou",
      prenom: "Abdelwahabou",
      noteLue: "10",
    });
    expect(preview.rejected[4]).toMatchObject({ line: 8, noteLue: "11" });
  });

  it("sans colonnes nom et prenom : valeurs vides", () => {
    const csv = ["code_feuille;matricule;note", `${CODE_FEUILLE};ETU2400099;12`].join("\n");
    const preview = analyzeCsv(csv, CODE_FEUILLE, ETUDIANTS, "copie.csv", 100, false);
    expect(preview.rejected).toHaveLength(1);
    expect(preview.rejected[0]).toMatchObject({ line: 2, nom: "", prenom: "", noteLue: "12" });
  });
});

describe("format du rapport d'erreurs (.csv)", () => {
  it("en-tête exact, UTF-8 avec BOM, point-virgule et CRLF uniquement", () => {
    const rejected = [
      ligne({ line: 3 }),
      ligne({
        line: 4,
        matricule: "ETU2400002",
        nom: "Dupont",
        prenom: "Zoé",
        noteLue: "21",
        motif: "Note hors plage",
      }),
    ];
    const csv = buildErrorReportCsv(rejected);
    expect(ERROR_REPORT_HEADER).toBe("ligne;matricule;nom;prenom;note_lue;motif");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toBe(
      "\uFEFF" +
        "ligne;matricule;nom;prenom;note_lue;motif\r\n" +
        "3;ETU2400099;Diallo;Aïcha;12;Matricule absent de cette feuille\r\n" +
        "4;ETU2400002;Dupont;Zoé;21;Note hors plage\r\n",
    );
    const sansBom = csv.slice(1);
    // Aucune fin de ligne LF isolée : tout est en CRLF.
    expect(sansBom.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(csv.split("\r\n").filter(Boolean)).toHaveLength(3);
  });

  it("accents conservés et formules neutralisées dans toutes les colonnes", () => {
    const rejected = [
      ligne({
        line: 5,
        matricule: "+ETU2400001",
        nom: "=CMD|' /C calc'!A0",
        prenom: "@SUM(A1;A2)",
        noteLue: "-5",
        motif: "Note hors plage",
      }),
      ligne({
        line: 6,
        matricule: "ETU2400002",
        nom: "Élève",
        prenom: "Aïcha-Noëlle",
        noteLue: "=1+1",
        motif: "Note illisible",
      }),
    ];
    const csv = buildErrorReportCsv(rejected);
    expect(csv).toContain("5;'+ETU2400001;'=CMD|' /C calc'!A0;\"'@SUM(A1;A2)\";'-5;Note hors plage\r\n");
    expect(csv).toContain("6;ETU2400002;Élève;Aïcha-Noëlle;'=1+1;Note illisible\r\n");
  });

  it("nom de fichier : code matière + évaluation + _erreurs.csv", () => {
    expect(buildErrorReportFileName("MAT3011", "Contrôle continu")).toBe(
      "MAT3011_Controle-continu_erreurs.csv",
    );
    expect(buildErrorReportFileName("MAT3012", "Travaux pratiques")).toBe(
      "MAT3012_Travaux-pratiques_erreurs.csv",
    );
  });
});

describe("stockage des analyses — durée et droits", () => {
  const input = {
    teacherId: "teacher-1",
    evaluationId: "demo-eval-01",
    sheetCode: CODE_FEUILLE,
    fileName: "copie.csv",
    reportFileName: "MAT3011_Controle-continu_erreurs.csv",
    rejected: [ligne({ line: 4 })],
  };

  it("durée proposée : 30 minutes ; avant l'échéance l'analyse est disponible, après elle expire", () => {
    expect(IMPORT_ANALYSIS_TTL_MS).toBe(30 * 60 * 1000);
    const store = new ImportAnalysisStore();
    const t0 = 1_000_000;
    const saved = store.save(input, t0);
    expect(saved.expiresAt).toBe(t0 + IMPORT_ANALYSIS_TTL_MS);

    const avant = store.get(saved.analysisId, "teacher-1", "demo-eval-01", t0 + IMPORT_ANALYSIS_TTL_MS - 1);
    expect(avant.status).toBe("ok");
    if (avant.status === "ok") expect(avant.analysis.rejected).toHaveLength(1);

    const apres = store.get(saved.analysisId, "teacher-1", "demo-eval-01", t0 + IMPORT_ANALYSIS_TTL_MS);
    expect(apres).toEqual({ status: "expired" });
    const encore = store.get(saved.analysisId, "teacher-1", "demo-eval-01", t0 + IMPORT_ANALYSIS_TTL_MS + 1000);
    expect(encore).toEqual({ status: "expired" });
  });

  it("un autre enseignant ou une autre feuille n'obtient rien", () => {
    const store = new ImportAnalysisStore();
    const saved = store.save(input, 1000);
    expect(store.get(saved.analysisId, "teacher-2", "demo-eval-01", 1001)).toEqual({ status: "not-found" });
    expect(store.get(saved.analysisId, "teacher-1", "demo-eval-02", 1001)).toEqual({ status: "not-found" });
    expect(store.get("inconnu", "teacher-1", "demo-eval-01", 1001)).toEqual({ status: "not-found" });
  });

  it("une nouvelle analyse remplace la précédente pour le même enseignant et la même feuille", () => {
    const store = new ImportAnalysisStore();
    const premiere = store.save(input, 1000);
    const deuxieme = store.save({ ...input, rejected: [ligne({ line: 9 })] }, 2000);
    expect(store.get(premiere.analysisId, "teacher-1", "demo-eval-01", 2001)).toEqual({ status: "not-found" });
    const ok = store.get(deuxieme.analysisId, "teacher-1", "demo-eval-01", 2001);
    expect(ok.status).toBe("ok");
    if (ok.status === "ok") expect(ok.analysis.rejected[0].line).toBe(9);
  });

  it("n'écrit rien dans les journaux", () => {
    const spies = [
      vi.spyOn(console, "log").mockImplementation(() => {}),
      vi.spyOn(console, "info").mockImplementation(() => {}),
      vi.spyOn(console, "warn").mockImplementation(() => {}),
      vi.spyOn(console, "error").mockImplementation(() => {}),
      vi.spyOn(console, "debug").mockImplementation(() => {}),
    ];
    const store = new ImportAnalysisStore();
    const saved = store.save(input, 1000);
    store.get(saved.analysisId, "teacher-1", "demo-eval-01", 1001);
    store.get(saved.analysisId, "teacher-2", "demo-eval-01", 1001);
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });
});

describe("route GET errors.csv — droits et expiration", () => {
  function requete(analysisId: string) {
    return GET(
      new Request(`http://localhost/api/enseignant/notes/demo-eval-01/import-analysis/${analysisId}/errors.csv`),
      { params: Promise.resolve({ evaluationId: "demo-eval-01", analysisId }) },
    );
  }

  function enregistrerAnalyse(options: { teacherId?: string; now?: number } = {}) {
    return importAnalysisStore.save(
      {
        teacherId: options.teacherId ?? "teacher-1",
        evaluationId: "demo-eval-01",
        sheetCode: CODE_FEUILLE,
        fileName: "copie.csv",
        reportFileName: "MAT3011_Controle-continu_erreurs.csv",
        rejected: [
          ligne({ line: 4, nom: "Nouveau", prenom: "Élève" }),
          ligne({ line: 5, matricule: "ETU2400002", nom: "Dupont", prenom: "Zoé", noteLue: "21", motif: "Note hors plage" }),
          ligne({ line: 6, matricule: "ETU2400003", nom: "Maïga", prenom: "Issoufou", noteLue: "abc", motif: "Note illisible" }),
        ],
      },
      options.now,
    );
  }

  beforeEach(() => {
    importAnalysisStore.reset();
    getCurrentTeacherMock.mockReset();
    getFeuilleEnseignantMock.mockReset();
    getFeuilleEnseignantMock.mockImplementation(async (_teacherId: string, evaluationId: string) =>
      evaluationId === "demo-eval-01"
        ? { id: "demo-eval-01", code: "MAT3011", course: "Suites", evaluation: "Contrôle continu", session: "Ordinaire", group: "G1", students: 4 }
        : null,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("enseignant autorisé : CSV complet avec BOM, CRLF, en-tête, accents et bon nom de fichier", async () => {
    const saved = enregistrerAnalyse();
    getCurrentTeacherMock.mockResolvedValue({ id: "teacher-1" });
    const res = await requete(saved.analysisId);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toBe(
      'attachment; filename="MAT3011_Controle-continu_erreurs.csv"',
    );
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(buf);
    expect(text).toBe(
      "\uFEFF" +
        "ligne;matricule;nom;prenom;note_lue;motif\r\n" +
        "4;ETU2400099;Nouveau;Élève;12;Matricule absent de cette feuille\r\n" +
        "5;ETU2400002;Dupont;Zoé;21;Note hors plage\r\n" +
        "6;ETU2400003;Maïga;Issoufou;abc;Note illisible\r\n",
    );
  });

  it("autre enseignant : 404 et aucun contenu du fichier", async () => {
    const saved = enregistrerAnalyse({ teacherId: "teacher-1" });
    getCurrentTeacherMock.mockResolvedValue({ id: "teacher-2" });
    const res = await requete(saved.analysisId);
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    const body = await res.text();
    expect(JSON.parse(body).code).toBe("RAPPORT_INTROUVABLE");
    expect(body).not.toContain("Nouveau");
    expect(body).not.toContain("ETU2400099");
  });

  it("enseignant non connecté : 404", async () => {
    const saved = enregistrerAnalyse();
    getCurrentTeacherMock.mockResolvedValue(null);
    const res = await requete(saved.analysisId);
    expect(res.status).toBe(404);
  });

  it("analyse inconnue ou d'une autre feuille : 404", async () => {
    getCurrentTeacherMock.mockResolvedValue({ id: "teacher-1" });
    expect((await requete("inconnu")).status).toBe(404);
    const saved = enregistrerAnalyse();
    const autreFeuille = await GET(
      new Request(`http://localhost/api/enseignant/notes/demo-eval-02/import-analysis/${saved.analysisId}/errors.csv`),
      { params: Promise.resolve({ evaluationId: "demo-eval-02", analysisId: saved.analysisId }) },
    );
    expect(autreFeuille.status).toBe(404);
  });

  it("analyse expirée (plus de 30 minutes) : 410 avec le message clair", async () => {
    const saved = enregistrerAnalyse({ now: Date.now() - IMPORT_ANALYSIS_TTL_MS - 1000 });
    getCurrentTeacherMock.mockResolvedValue({ id: "teacher-1" });
    const res = await requete(saved.analysisId);
    expect(res.status).toBe(410);
    expect(res.headers.get("Content-Type")).toBe("application/problem+json");
    const body = await res.json();
    expect(body).toMatchObject({
      status: 410,
      code: "RAPPORT_EXPIRE",
      detail: "Le rapport n'est plus disponible. Importez à nouveau le fichier.",
    });
    expect(JSON.stringify(body)).not.toContain("Nouveau");
  });

  it("aucune écriture de notes : les routes, le stockage et le rapport ne touchent pas la base", () => {
    const racine = path.resolve(__dirname, "..");
    const fichiers = [
      path.join(racine, "src", "lib", "notes-error-report.ts"),
      path.join(racine, "src", "lib", "notes-import-store.ts"),
      path.join(racine, "src", "app", "api", "enseignant", "notes", "import-analysis", "route.ts"),
      path.join(
        racine,
        "src",
        "app",
        "api",
        "enseignant",
        "notes",
        "[evaluationId]",
        "import-analysis",
        "[analysisId]",
        "errors.csv",
        "route.ts",
      ),
    ];
    for (const fichier of fichiers) {
      const source = readFileSync(fichier, "utf8");
      expect(source, fichier).not.toMatch(/\bprisma\b/);
      expect(source, fichier).not.toMatch(/\bdb\./);
    }
  });

  it("le téléchargement ne modifie pas l'analyse : deux appels donnent le même rapport", async () => {
    const saved = enregistrerAnalyse();
    getCurrentTeacherMock.mockResolvedValue({ id: "teacher-1" });
    const premier = await (await requete(saved.analysisId)).text();
    const deuxieme = await (await requete(saved.analysisId)).text();
    expect(deuxieme).toBe(premier);
    expect(importAnalysisStore.get(saved.analysisId, "teacher-1", "demo-eval-01")).toMatchObject({ status: "ok" });
  });
});
