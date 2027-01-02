import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Lecteur de documents intégré — supports de cours (enseignant, doctorant, étudiant).
 * - Un fichier d'un support de cours s'ouvre dans le lecteur en un seul clic.
 * - Le contenu reste servi par les routes de téléchargement existantes, sans copie.
 */

const RACINE = process.cwd();
const lire = (rel: string) => fs.readFileSync(path.join(RACINE, rel), "utf8");

const m = vi.hoisted(() => ({
  getSupportCourseFilesForTeacher: vi.fn(),
  getSupportCourseFilesForStudent: vi.fn(),
  getSupportCourseFilesForDoctorant: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/support-cours/server/support-service", () => ({
  getSupportCourseFilesForTeacher: m.getSupportCourseFilesForTeacher,
  getSupportCourseFilesForStudent: m.getSupportCourseFilesForStudent,
  getSupportCourseFilesForDoctorant: m.getSupportCourseFilesForDoctorant,
}));
vi.mock("@/features/encadrement/server/documents-service", () => ({
  getDocumentsView: vi.fn(),
  getDocumentsViewEtudiant: vi.fn(),
}));
vi.mock("@/features/encadrement/server/mail-service", () => ({
  piecesJointesDuMessageDeFichier: vi.fn(),
}));
vi.mock("@/features/documents/server/document-service", () => ({
  getDemandesDocumentEtudiant: vi.fn(),
}));

import {
  lecteurFichiersSupportEnseignant,
  lecteurFichiersSupportEtudiant,
  lecteurFichiersSupportDoctorant,
} from "@/features/lecteur/server/lecteur-service";

const FICHIERS = [
  { id: "f-1", name: "Chapitre 1.pdf", sizeBytes: 120_000 },
  { id: "f-2", name: "TD 1.docx", sizeBytes: null },
  { id: "f-3", name: "Notes.txt", sizeBytes: 800 },
];

describe("lecteur — fichiers d'un support de cours (enseignant)", () => {
  beforeEach(() => {
    m.getSupportCourseFilesForTeacher.mockReset();
    m.getSupportCourseFilesForStudent.mockReset();
    m.getSupportCourseFilesForDoctorant.mockReset();
  });

  it("ouvre le fichier demandé avec les fichiers de la matière, servis par la route existante", async () => {
    m.getSupportCourseFilesForTeacher.mockResolvedValue(FICHIERS);

    const lecture = await lecteurFichiersSupportEnseignant("ens-1", "cours-1", "f-2");

    expect(m.getSupportCourseFilesForTeacher).toHaveBeenCalledWith("ens-1", "cours-1");
    expect(lecture).not.toBeNull();
    expect(lecture!.actifId).toBe("f-2");
    expect(lecture!.conversationId).toBeNull();
    expect(lecture!.documents.map((d) => d.id)).toEqual(["f-1", "f-2", "f-3"]);
    expect(lecture!.documents[0]).toMatchObject({
      nom: "Chapitre 1.pdf",
      kind: "pdf",
      typeLabel: "PDF",
      taille: 120_000,
      url: "/api/enseignant/support-de-cours/fichiers/f-1/download",
      downloadUrl: "/api/enseignant/support-de-cours/fichiers/f-1/download",
      convertUrl: null,
    });
    expect(lecture!.documents[1]).toMatchObject({ nom: "TD 1.docx", kind: "office", typeLabel: "Word", taille: 0 });
    expect(lecture!.documents[2]).toMatchObject({ nom: "Notes.txt", kind: "text", typeLabel: "Texte", taille: 800 });
  });

  it("retourne null si la matière n'est pas accessible ou le fichier absent", async () => {
    m.getSupportCourseFilesForTeacher.mockResolvedValue(null);
    expect(await lecteurFichiersSupportEnseignant("ens-1", "cours-autre", "f-1")).toBeNull();

    m.getSupportCourseFilesForTeacher.mockResolvedValue(FICHIERS);
    expect(await lecteurFichiersSupportEnseignant("ens-1", "cours-1", "f-inconnu")).toBeNull();
  });

  it("côté étudiant et doctorant, les URL passent par leur route de téléchargement respective", async () => {
    m.getSupportCourseFilesForStudent.mockResolvedValue(FICHIERS);
    const etu = await lecteurFichiersSupportEtudiant("etu-1", "cours-1", "f-1");
    expect(m.getSupportCourseFilesForStudent).toHaveBeenCalledWith("etu-1", "cours-1");
    expect(etu!.actifId).toBe("f-1");
    for (const d of etu!.documents) {
      expect(d.url).toBe(`/api/etudiant/support-de-cours/fichiers/${encodeURIComponent(d.id)}/download`);
      expect(d.downloadUrl).toBe(d.url);
    }

    m.getSupportCourseFilesForDoctorant.mockResolvedValue(FICHIERS);
    const doc = await lecteurFichiersSupportDoctorant("etu-1", "cours-1", "f-3");
    expect(m.getSupportCourseFilesForDoctorant).toHaveBeenCalledWith("etu-1", "cours-1");
    expect(doc!.actifId).toBe("f-3");
    for (const d of doc!.documents) {
      expect(d.url).toBe(`/api/doctorant/support-de-cours/fichiers/${encodeURIComponent(d.id)}/download`);
      expect(d.downloadUrl).toBe(d.url);
    }

    m.getSupportCourseFilesForStudent.mockResolvedValue(null);
    expect(await lecteurFichiersSupportEtudiant("etu-1", "cours-autre", "f-1")).toBeNull();
    m.getSupportCourseFilesForDoctorant.mockResolvedValue(null);
    expect(await lecteurFichiersSupportDoctorant("etu-1", "cours-autre", "f-1")).toBeNull();
  });
});

describe("lecteur — supports de cours : pages et liens", () => {
  const PAGE_ENS = "src/app/enseignant/support-de-cours/[courseId]/lecteur/[fileId]/page.tsx";
  const PAGE_DOC = "src/app/doctorant/support-de-cours/[courseId]/lecteur/[fileId]/page.tsx";
  const PAGE_ETU = "src/app/(app)/support-de-cours/[courseId]/lecteur/[fileId]/page.tsx";

  it("une page lecteur existe pour les trois espaces", () => {
    for (const page of [PAGE_ENS, PAGE_DOC, PAGE_ETU]) {
      expect(fs.existsSync(path.join(RACINE, page)), page).toBe(true);
      const src = lire(page);
      expect(src, page).toMatch(/DocumentReader/);
      expect(src, page).toMatch(/notFound\(\)/);
      expect(src, page).toMatch(/export const dynamic = "force-dynamic"/);
    }
  });

  it("la page enseignant exige une session enseignant et la bonne route de lecture", () => {
    const src = lire(PAGE_ENS);
    expect(src).toMatch(/requireTeacher\(\)/);
    expect(src).toMatch(/lecteurFichiersSupportEnseignant\(teacher\.id, courseId, fileId\)/);
    expect(src).toMatch(/lienBase=\{`\/enseignant\/support-de-cours\/\$\{encodeURIComponent\(courseId\)\}\/lecteur`\}/);
    expect(src).toMatch(/TeacherAppShell/);
    expect(src).toMatch(/EspacePied espace="enseignant"/);
  });

  it("la page doctorant exige un doctorant et la bonne route de lecture", () => {
    const src = lire(PAGE_DOC);
    expect(src).toMatch(/requireStudent\(\)/);
    expect(src).toMatch(/estDoctorant\(student\)/);
    expect(src).toMatch(/lecteurFichiersSupportDoctorant\(student\.id, courseId, fileId\)/);
    expect(src).toMatch(/lienBase=\{`\/doctorant\/support-de-cours\/\$\{encodeURIComponent\(courseId\)\}\/lecteur`\}/);
    expect(src).toMatch(/DoctorantAppShell/);
    expect(src).toMatch(/DoctorantFooter/);
  });

  it("la page étudiant exige une session étudiant et la bonne route de lecture", () => {
    const src = lire(PAGE_ETU);
    expect(src).toMatch(/requireStudent\(\)/);
    expect(src).toMatch(/lecteurFichiersSupportEtudiant\(student\.id, courseId, fileId\)/);
    expect(src).toMatch(/lienBase=\{`\/support-de-cours\/\$\{encodeURIComponent\(courseId\)\}\/lecteur`\}/);
    expect(src).toMatch(/EspacePied espace="etudiant"/);
  });

  it("l'écran des supports de cours ouvre le lecteur en un clic (nom du fichier, bouton Ouvrir)", () => {
    const vue = lire("src/features/support-cours/components/course-view.tsx");
    // Base du lecteur construite depuis le chemin de l'espace courant (enseignant, doctorant, étudiant).
    expect(vue).toMatch(/const lecteurBase = `\$\{basePath\}\/\$\{course\.id\}\/lecteur`;/);
    expect(vue).toMatch(/lecteurBase=\{lecteurBase\}/);
    // Le nom du fichier est un lien direct vers le lecteur (un seul clic), dossier courant conservé au retour.
    expect(vue).toMatch(/const lecteurUrl = `\$\{lecteurBase\}\/\$\{encodeURIComponent\(file\.id\)\}`;/);
    expect(vue).toMatch(/const lecteurHref = dossierId \? `\$\{lecteurUrl\}\?dossier=\$\{encodeURIComponent\(dossierId\)\}` : lecteurUrl;/);
    expect(vue).toMatch(/<Link[\s\S]{0,260}href=\{lecteurHref\}/);
    // Bouton « Ouvrir » sur ordinateur, avant le téléchargement.
    expect(vue).toMatch(/href=\{lecteurHref\}[\s\S]{0,500}>\s*Ouvrir\s*</);
    // Le menu à trois points reste réservé à télécharger / renommer / supprimer (pas d'« Ouvrir »).
    expect(vue).toMatch(/label: "Télécharger", href: `\$\{apiBase\}\/fichiers\/\$\{file\.id\}\/download`/);
    expect(vue).not.toMatch(/label: "Ouvrir",\s*href:/);
    // Le dossier s'ouvre toujours directement au clic (pas de menu imposé).
    expect(vue).toMatch(/onOpen\(folder\)/);
  });
});
