import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { httpAdapter } from "@/lib/adapter-http";
import { validateBrand } from "@/lib/brand";
import { appelCentral, ErreurCentrale } from "@/lib/central/http";

type Route = (req: IncomingMessage, res: ServerResponse) => void;
let routes: Record<string, Route> = {};
let server: ReturnType<typeof createServer>;
let base = "";
const enTetesRecus: IncomingMessage["headers"][] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    enTetesRecus.push(req.headers);
    const key = `${req.method} ${req.url ?? ""}`;
    const handler = routes[key];
    if (!handler) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ erreur: { code: "INTROUVABLE", message: "absent" } }));
      return;
    }
    handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

afterEach(() => {
  delete process.env.CENTRAL_CLIENT;
  delete process.env.CENTRAL_API_URL;
  delete process.env.CENTRAL_API_KEY;
  enTetesRecus.length = 0;
});

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

describe("adaptateur étudiant en mode HTTP central", () => {
  it("lit les endpoints central et transmet la clé de service", async () => {
    process.env.CENTRAL_CLIENT = "http";
    process.env.CENTRAL_API_URL = base;
    process.env.CENTRAL_API_KEY = "cle-test";
    routes = {
      "GET /etudiants/e1/notes?annee=2026%2F2027&semestre=S3": (_req, res) =>
        json(res, 200, [
          {
            id: "g1",
            courseCode: "MAT3011",
            courseTitle: "Suites et séries",
            cc: 12,
            tp: null,
            value: 14,
            retake: null,
            jury: null,
            final: 13.2,
            status: "VALIDE",
            validationCode: "VO",
            coefficient: 1,
            credits: 6,
            semester: "S3",
            year: "2026/2027",
            published: true,
            statutDefaillance: "NORMAL",
            motifDefaillance: null,
            sourceDefaillance: null,
          },
        ]),
      "GET /etudiants/e1/annees": (_req, res) => json(res, 200, ["2026/2027"]),
      "GET /etudiants/e1": (_req, res) =>
        json(res, 200, {
          id: "e1",
          studentNumber: "ETU1",
          firstName: "Awa",
          lastName: "Test",
          email: "awa@test",
          program: "FAST — Licence 2 MPI",
          level: "Licence 2",
          group: "Groupe 1",
          enrollmentStatus: "INSCRIT",
        }),
      "GET /etudiants/e1/statistiques?annee=2026%2F2027&semestre=S3&matiere=MAT3011": (_req, res) =>
        json(res, 404, { erreur: { code: "INTROUVABLE", message: "pas de statistiques" } }),
      "GET /etudiants/e1/convocations": (_req, res) =>
        json(res, 200, [
          {
            id: "c1",
            date: "2026-12-20T09:30:00.000Z",
            location: "Salle A",
            object: "Entretien",
            reference: null,
            status: "Programmée",
            origin: null,
            convenedBy: "Scolarité",
            notifiedAt: null,
            deadline: null,
            autoFromAbsences: false,
          },
        ]),
      "GET /etudiants/e1/sanctions": (_req, res) =>
        json(res, 200, [
          {
            id: "s1",
            date: "2026-12-10T10:00:00.000Z",
            motif: "Retard",
            reference: null,
            decision: "Avertissement",
            status: "Active",
            detailedMotif: null,
            startDate: null,
            endDate: null,
            appealDelay: null,
          },
        ]),
    };

    const grades = await httpAdapter.getGrades("e1", "2026/2027", "S3");
    expect(grades).toHaveLength(1);
    expect(grades[0].final).toBe(13.2);
    expect(await httpAdapter.getYears("e1")).toEqual(["2026/2027"]);
    expect((await httpAdapter.getStudent("e1"))?.studentNumber).toBe("ETU1");
    expect(await httpAdapter.getStudent("inconnu")).toBeNull();
    expect(enTetesRecus.every((h) => h.authorization === "Bearer cle-test")).toBe(true);

    // Statistiques absentes (404) : réponse neutre, pas d'erreur.
    const stats = await httpAdapter.getCourseStats("e1", "2026/2027", "S3", "MAT3011");
    expect(stats.metrics.final.count).toBe(0);

    // Discipline : convocation programmée d'abord, sanction ensuite.
    const events = await httpAdapter.getDisciplineEvents("e1");
    expect(events.map((e) => e.kind)).toEqual(["CONVOCATION", "SANCTION"]);
  });
});

describe("client HTTP central", () => {
  it("normalise les erreurs du central (ProblemDetails)", async () => {
    process.env.CENTRAL_API_URL = base;
    routes = {
      "GET /configuration": (_req, res) =>
        json(res, 503, { code: "MAINTENANCE", title: "Service en maintenance", status: 503, traceId: "t1" }),
    };
    await expect(appelCentral("GET", "/configuration")).rejects.toMatchObject({
      status: 503,
      code: "MAINTENANCE",
      message: "Service en maintenance",
    });
    await expect(appelCentral("GET", "/configuration")).rejects.toBeInstanceOf(ErreurCentrale);
  });

  it("refuse clairement quand CENTRAL_API_URL est absent", async () => {
    await expect(appelCentral("GET", "/configuration")).rejects.toMatchObject({
      status: 503,
      code: "CENTRAL_INDISPONIBLE",
    });
  });
});

describe("marque et libellés des espaces", () => {
  it("prend les pieds de page fournis par le central", () => {
    const brand = validateBrand({
      appName: "UAM Connect",
      schoolName: "Université Abdou Moumouni",
      espaces: { etudiant: "UAM Connect · Étudiant", enseignant: "UAM Connect · Enseignant" },
    });
    expect(brand.espaces.etudiant).toBe("UAM Connect · Étudiant");
    expect(brand.espaces.enseignant).toBe("UAM Connect · Enseignant");
    expect(brand.espaces.doctorant).toBe("UAM Connect · Espace doctorant");
  });
});

describe("relais des documents officiels en mode HTTP central", () => {
  it("relaie le fichier du central sans le modifier et transmet la clé de service", async () => {
    process.env.CENTRAL_CLIENT = "http";
    process.env.CENTRAL_API_URL = base;
    process.env.CENTRAL_API_KEY = "cle-test";
    routes = {
      "GET /etudiants/e1/documents/d1/pdf": (_req, res) => {
        res.writeHead(200, {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="releve.pdf"',
        });
        res.end(Buffer.from("%PDF-1.7 contenu central"));
      },
    };
    const { relayerOuErreur } = await import("@/lib/central/relais");
    const reponse = await relayerOuErreur("/etudiants/e1/documents/d1/pdf");
    expect(reponse?.status).toBe(200);
    expect(reponse?.headers.get("content-type")).toBe("application/pdf");
    expect(reponse?.headers.get("content-disposition")).toBe('attachment; filename="releve.pdf"');
    expect(Buffer.from(await reponse!.arrayBuffer()).toString()).toBe("%PDF-1.7 contenu central");
    expect(enTetesRecus.at(-1)?.authorization).toBe("Bearer cle-test");
    // Empreinte SHA-256 du contenu relayé et taille exacte.
    const { createHash } = await import("node:crypto");
    const attendu = createHash("sha256").update(Buffer.from("%PDF-1.7 contenu central")).digest("hex");
    expect(reponse?.headers.get("x-content-sha256")).toBe(attendu);
    expect(reponse?.headers.get("content-length")).toBe(String(Buffer.byteLength("%PDF-1.7 contenu central")));
  });

  it("transmet l'identité vérifiée de l'acteur au central pour le contrôle de propriété", async () => {
    process.env.CENTRAL_CLIENT = "http";
    process.env.CENTRAL_API_URL = base;
    process.env.CENTRAL_API_KEY = "cle-test";
    routes = {
      "GET /etudiants/e1/convocations/c1/pdf": (_req, res) => {
        res.writeHead(200, { "Content-Type": "application/pdf" });
        res.end(Buffer.from("%PDF-1.7 convocation"));
      },
    };
    const { relayerOuErreur } = await import("@/lib/central/relais");
    const reponse = await relayerOuErreur(
      "/etudiants/e1/convocations/c1/pdf",
      undefined,
      { type: "ETUDIANT", id: "e1" },
    );
    expect(reponse?.status).toBe(200);
    expect(enTetesRecus.at(-1)?.["x-acteur-type"]).toBe("ETUDIANT");
    expect(enTetesRecus.at(-1)?.["x-acteur-id"]).toBe("e1");
  });

  it("suit la redirection fournie par le central quand le fichier est stocké ailleurs", async () => {
    process.env.CENTRAL_CLIENT = "http";
    process.env.CENTRAL_API_URL = base;
    routes = {
      "GET /convocations/c1/pdf": (_req, res) =>
        json(res, 200, { url: "https://stockage.example/convocation-c1.pdf", expireLe: "2026-12-26T12:00:00Z" }),
    };
    const { relayerOuErreur } = await import("@/lib/central/relais");
    const reponse = await relayerOuErreur("/convocations/c1/pdf");
    expect(reponse?.status).toBe(302);
    expect(reponse?.headers.get("location")).toBe("https://stockage.example/convocation-c1.pdf");
  });

  it("renvoie null pour un document absent et transmet l'erreur normalisée du central", async () => {
    process.env.CENTRAL_CLIENT = "http";
    process.env.CENTRAL_API_URL = base;
    routes = {};
    const { relayerOuErreur } = await import("@/lib/central/relais");
    expect(await relayerOuErreur("/sanctions/s1/pdf")).toBeNull();

    routes = {
      "GET /sanctions/s2/pdf": (_req, res) =>
        json(res, 403, { erreur: { code: "ACCES_REFUSE", message: "Document hors de votre périmètre." } }),
    };
    const refus = await relayerOuErreur("/sanctions/s2/pdf");
    expect(refus?.status).toBe(403);
    expect(await refus?.json()).toEqual({
      erreur: { code: "ACCES_REFUSE", message: "Document hors de votre périmètre." },
    });
  });

  it("signale un central non configuré par une erreur 503", async () => {
    const { lireFichierCentral } = await import("@/lib/central/relais");
    await expect(lireFichierCentral("/fichiers/f1/contenu")).rejects.toMatchObject({
      status: 503,
      code: "CENTRAL_INDISPONIBLE",
    });
  });
});
