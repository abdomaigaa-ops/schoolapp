import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Lecteur de documents intégré — documents d'encadrement (thèse).
 * - Un document déposé dans l'encadrement (enseignant ou doctorant) s'ouvre
 *   dans le lecteur, jamais dans une modale ni dans un nouvel onglet.
 * - Le contenu reste servi par les routes existantes, sans copie ni conversion.
 */

const RACINE = process.cwd();
const lire = (rel: string) => fs.readFileSync(path.join(RACINE, rel), "utf8");

const m = vi.hoisted(() => ({
  getDocumentsView: vi.fn(),
  getDocumentsViewEtudiant: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/encadrement/server/documents-service", () => ({
  getDocumentsView: m.getDocumentsView,
  getDocumentsViewEtudiant: m.getDocumentsViewEtudiant,
}));
vi.mock("@/features/encadrement/server/mail-service", () => ({
  piecesJointesDuMessageDeFichier: vi.fn(),
}));
vi.mock("@/features/documents/server/document-service", () => ({
  getDemandesDocumentEtudiant: vi.fn(),
}));

import {
  lecteurDocumentsEncadrementEnseignant,
  lecteurDocumentsEncadrementEtudiant,
} from "@/features/lecteur/server/lecteur-service";

function doc(id: string, dossier: string, versionCourante: number, noms: Record<number, string>) {
  return {
    id,
    dossier_id: dossier,
    nom: `Document ${id}`,
    type: "PDF",
    statut: "a_relire",
    statut_label: "À relire",
    version_courante: versionCourante,
    note_version: null,
    cree_le: "2026-12-01T10:00:00.000Z",
    date_label: "01/12/2026",
    versions: Object.entries(noms).map(([numero, nom]) => ({
      id: `${id}-v${numero}`,
      numero: Number(numero),
      libelle: `v${numero}`,
      nom_fichier: nom,
      type: "PDF",
      taille: 1000 * Number(numero),
      note_version: null,
      depose_par: "encadre",
      cree_le: "2026-12-01T10:00:00.000Z",
      date_label: "01/12/2026",
    })),
    commentaires: [],
  };
}

const VUE_ENSEIGNANT = {
  encadrement: { id: "enc-1", encadre: { id: "etu-1", matricule: "ETU2200031", nom: "Boubacar", prenom: "Fatouma", initiales: "FB" }, niveau: "Doctorat 2", annee: "2026" },
  dossiers: [
    { id: "dos-1", nom: "Thèse", nombre_documents: 2, documents: [
      doc("d-1", "dos-1", 2, { 1: "Chapitre_1.docx", 2: "Chapitre_1_v2.pdf" }),
      doc("d-2", "dos-1", 1, { 1: "Plan.pdf" }),
    ] },
    { id: "dos-2", nom: "Articles", nombre_documents: 1, documents: [
      doc("d-3", "dos-2", 1, { 1: "Article.pdf" }),
    ] },
  ],
  dossier_courant: null,
  dossier_manquant: false,
};

describe("lecteur — documents d'encadrement (enseignant)", () => {
  beforeEach(() => {
    m.getDocumentsView.mockReset();
    m.getDocumentsViewEtudiant.mockReset();
  });

  it("ouvre le document demandé avec les documents de son dossier, servis par la route existante", async () => {
    m.getDocumentsView.mockResolvedValue(VUE_ENSEIGNANT);

    const lecture = await lecteurDocumentsEncadrementEnseignant("ens-1", "enc-1", "d-1");

    expect(m.getDocumentsView).toHaveBeenCalledWith("ens-1", "enc-1", null);
    expect(lecture).not.toBeNull();
    expect(lecture!.actifId).toBe("d-1");
    expect(lecture!.conversationId).toBeNull();
    // Panneau latéral : uniquement les documents du même dossier.
    expect(lecture!.documents.map((d) => d.id)).toEqual(["d-1", "d-2"]);
    expect(lecture!.documents[0]).toMatchObject({
      nom: "Chapitre_1_v2.pdf",
      kind: "pdf",
      typeLabel: "PDF",
      taille: 2000,
      url: "/api/v1/documents/d-1/versions/2/fichier",
      downloadUrl: "/api/v1/documents/d-1/versions/2/fichier",
      convertUrl: null,
    });
    expect(lecture!.documents[1].url).toBe("/api/v1/documents/d-2/versions/1/fichier");
  });

  it("lit la version demandée quand elle existe, sinon la version courante", async () => {
    m.getDocumentsView.mockResolvedValue(VUE_ENSEIGNANT);

    const v1 = await lecteurDocumentsEncadrementEnseignant("ens-1", "enc-1", "d-1", 1);
    expect(v1!.documents.find((d) => d.id === "d-1")).toMatchObject({
      nom: "Chapitre_1.docx",
      kind: "office",
      typeLabel: "Word",
      url: "/api/v1/documents/d-1/versions/1/fichier",
    });
    expect(v1!.actifId).toBe("d-1");

    const inexistante = await lecteurDocumentsEncadrementEnseignant("ens-1", "enc-1", "d-1", 9);
    expect(inexistante!.documents.find((d) => d.id === "d-1")!.url).toBe("/api/v1/documents/d-1/versions/2/fichier");
  });

  it("retourne null si l'encadrement ou le document n'est pas accessible", async () => {
    m.getDocumentsView.mockResolvedValue(null);
    expect(await lecteurDocumentsEncadrementEnseignant("ens-1", "enc-autre", "d-1")).toBeNull();

    m.getDocumentsView.mockResolvedValue(VUE_ENSEIGNANT);
    expect(await lecteurDocumentsEncadrementEnseignant("ens-1", "enc-1", "d-inconnu")).toBeNull();
  });
});

describe("lecteur — documents d'encadrement (doctorant)", () => {
  beforeEach(() => {
    m.getDocumentsView.mockReset();
    m.getDocumentsViewEtudiant.mockReset();
  });

  it("ouvre le document du doctorant avec ses documents, servis par la route existante", async () => {
    m.getDocumentsViewEtudiant.mockResolvedValue(VUE_ENSEIGNANT);

    const lecture = await lecteurDocumentsEncadrementEtudiant("etu-1", "d-2");

    expect(m.getDocumentsViewEtudiant).toHaveBeenCalledWith("etu-1", null);
    expect(lecture).not.toBeNull();
    expect(lecture!.actifId).toBe("d-2");
    expect(lecture!.conversationId).toBeNull();
    expect(lecture!.documents.map((d) => d.id)).toEqual(["d-1", "d-2", "d-3"]);
    for (const d of lecture!.documents) {
      expect(d.url).toBe(`/api/doctorant/encadrement/documents/${encodeURIComponent(d.id)}/fichier`);
      expect(d.downloadUrl).toBe(d.url);
      expect(d.convertUrl).toBeNull();
    }
    expect(lecture!.documents[0]).toMatchObject({ nom: "Chapitre_1_v2.pdf", kind: "pdf", taille: 2000 });
  });

  it("retourne null si le document n'appartient pas au doctorant", async () => {
    m.getDocumentsViewEtudiant.mockResolvedValue(VUE_ENSEIGNANT);
    expect(await lecteurDocumentsEncadrementEtudiant("etu-1", "d-inconnu")).toBeNull();

    m.getDocumentsViewEtudiant.mockResolvedValue(null);
    expect(await lecteurDocumentsEncadrementEtudiant("etu-1", "d-1")).toBeNull();
  });
});

describe("lecteur — documents d'encadrement : pages et liens", () => {
  it("une page lecteur existe pour l'enseignant (encadrement) et le doctorant (ma thèse)", () => {
    const ens = "src/app/enseignant/encadres/[id]/documents/lecteur/[docId]/page.tsx";
    const doc = "src/app/doctorant/ma-these/documents/lecteur/[docId]/page.tsx";
    for (const page of [ens, doc]) {
      expect(fs.existsSync(path.join(RACINE, page)), page).toBe(true);
      expect(lire(page)).toMatch(/DocumentReader/);
    }

    const srcEns = lire(ens);
    expect(srcEns).toMatch(/requireTeacher\(\)/);
    expect(srcEns).toMatch(/lecteurDocumentsEncadrementEnseignant\(teacher\.id, id, docId/);
    expect(srcEns).toMatch(/notFound\(\)/);
    expect(srcEns).toMatch(/lienBase=\{`\/enseignant\/encadres\/\$\{encodeURIComponent\(id\)\}\/documents\/lecteur`\}/);
    expect(srcEns).toMatch(/EspacePied espace="enseignant"/);
    expect(srcEns).toMatch(/TeacherAppShell/);

    const srcDoc = lire(doc);
    expect(srcDoc).toMatch(/requireStudent\(\)/);
    expect(srcDoc).toMatch(/lecteurDocumentsEncadrementEtudiant\(student\.id, docId\)/);
    expect(srcDoc).toMatch(/notFound\(\)/);
    expect(srcDoc).toMatch(/lienBase="\/doctorant\/ma-these\/documents\/lecteur"/);
    expect(srcDoc).toMatch(/DoctorantAppShell/);
    expect(srcDoc).toMatch(/DoctorantFooter/);
  });

  it("l'écran de détail d'un document d'encadrement ouvre le lecteur (document et versions)", () => {
    const ecran = lire("src/features/encadrement/components/document-detail-screen.tsx");
    expect(ecran).toMatch(
      /const lecteurBase = `\/enseignant\/encadres\/\$\{encodeURIComponent\(encadrementId\)\}\/documents\/lecteur\/\$\{encodeURIComponent\(courant\.id\)\}`;/,
    );
    expect(ecran).toMatch(/href=\{lecteurBase\}/);
    expect(ecran).toMatch(/href=\{`\$\{lecteurBase\}\?v=\$\{v\.numero\}`\}/);
    expect(ecran).toContain("Ouvrir dans le lecteur");
  });

  it("la liste des documents du doctorant ouvre le lecteur au lieu du seul téléchargement", () => {
    const vue = lire("src/app/doctorant/ma-these/documents/documents-view.tsx");
    expect(vue).toMatch(
      /const lecteurUrl = `\/doctorant\/ma-these\/documents\/lecteur\/\$\{encodeURIComponent\(doc\.id\)\}`;/,
    );
    expect(vue).toMatch(/href=\{lecteurUrl\}/);
    expect(vue).toMatch(/label: "Ouvrir",\s*href: lecteurUrl/);
    // Le téléchargement existant est conservé.
    expect(vue).toMatch(/const telechargerUrl = `\/api\/doctorant\/encadrement\/documents\/\$\{encodeURIComponent\(doc\.id\)\}\/fichier`;/);
  });
});
