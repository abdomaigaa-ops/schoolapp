import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const RACINE = path.resolve(__dirname, "..", "src");
const lire = (relatif: string) => readFileSync(path.join(RACINE, relatif), "utf8");

const etat = vi.hoisted(() => ({
  doc: null as unknown,
  version: null as unknown,
  fichier: null as unknown,
  crees: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/db", () => ({
  db: {
    encadrementDocument: { findUnique: vi.fn(async () => etat.doc) },
    encadrementDocumentVersion: { findUnique: vi.fn(async () => etat.version) },
    fichierMessage: {
      findUnique: vi.fn(async () => etat.fichier),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        etat.crees.push(data);
        return { ...data };
      }),
    },
  },
}));

import { pieceJointeDocument } from "@/features/encadrement/server/documents-service";

const docValide = {
  id: "doc1",
  currentVersion: 2,
  dossier: { encadrement: { teacherId: "ens1", membres: [] as { teacherId: string }[] } },
};

describe("écran de détail d'un document d'encadrement (enseignant)", () => {
  it("la liste des documents navigue vers l'écran dédié au lieu d'ouvrir une modale", () => {
    const vue = lire("features/encadrement/components/documents-view.tsx");
    expect(vue).not.toContain("DocumentDetailDialog");
    expect(vue).not.toContain("document-detail-dialog");
    expect(vue).toMatch(/router\.push\(`\$\{basePath\}\/\$\{encodeURIComponent\(d\.id\)\}`\)/);
  });

  it("la page serveur du document existe, exige une session enseignant et rend l'écran", () => {
    const page = lire("app/enseignant/encadres/[id]/documents/[docId]/page.tsx");
    expect(page).toContain("requireTeacher()");
    expect(page).toContain("getDocumentsView(teacher.id, id, null)");
    expect(page).toContain("notFound()");
    expect(page).toContain("<DocumentDetailScreen");
    expect(page).toContain('view.encadrement.mon_role === "directeur"');
  });

  it("l'écran est un plein écran avec en-tête, sans dialogue modal", () => {
    const ecran = lire("features/encadrement/components/document-detail-screen.tsx");
    expect(ecran).toContain("EnTetePilote");
    expect(ecran).not.toContain("ModalShell");
    expect(ecran).not.toContain('role="dialog"');
    expect(ecran).toContain("Observations de relecture");
    expect(ecran).toContain("Confirmer la validation");
    expect(ecran).toContain("peutValider");
  });

  it("l'écran propose de répondre par message avec le document joint", () => {
    const ecran = lire("features/encadrement/components/document-detail-screen.tsx");
    expect(ecran).toContain("/enseignant/messages/nouveau?correspondant=");
    expect(ecran).toMatch(/&objet=\$\{encodeURIComponent\(objetReponse\)\}/);
    expect(ecran).toMatch(/&document=\$\{encodeURIComponent\(courant\.id\)\}/);
  });

  it("la page nouveau message préremplit l'objet et joint le document demandé", () => {
    const page = lire("app/enseignant/messages/nouveau/page.tsx");
    expect(page).toContain("pieceJointeDocument(teacher.id, documentId)");
    expect(page).toContain('sp.document');
    expect(page).toContain('sp.objet');
  });

  it("le doctorant voit les observations de l'enseignant sur son document", () => {
    const vue = lire("app/doctorant/ma-these/documents/documents-view.tsx");
    expect(vue).toContain("doc.commentaires.map");
    expect(vue).toContain("Observations de l&apos;enseignant");
  });
});

describe("pieceJointeDocument : version courante jointe au message", () => {
  beforeEach(() => {
    etat.doc = docValide;
    etat.version = {
      numero: 2,
      nomFichier: "Chapitre_2.pdf",
      type: "PDF",
      content: Buffer.from("%PDF-1.4 demo"),
    };
    etat.fichier = null;
    etat.crees = [];
  });

  it("crée une copie de messagerie avec un identifiant déterministe", async () => {
    const piece = await pieceJointeDocument("ens1", "doc1");
    expect(piece).toMatchObject({ id: "doc-enc-doc1-v2", nom: "Chapitre_2.pdf", type: "PDF", version: "v2" });
    expect(etat.crees).toHaveLength(1);
    expect(etat.crees[0]).toMatchObject({ id: "doc-enc-doc1-v2", uploadedPar: "enseignant:ens1" });
  });

  it("réutilise la copie existante sans en créer une seconde", async () => {
    etat.fichier = { id: "doc-enc-doc1-v2", nom: "Chapitre_2.pdf", type: "PDF", taille: 15, version: "v2" };
    const piece = await pieceJointeDocument("ens1", "doc1");
    expect(piece?.id).toBe("doc-enc-doc1-v2");
    expect(etat.crees).toHaveLength(0);
  });

  it("retourne null si le contenu est absent", async () => {
    etat.version = { numero: 2, nomFichier: "Chapitre_2.pdf", type: "PDF", content: null };
    expect(await pieceJointeDocument("ens1", "doc1")).toBeNull();
    expect(etat.crees).toHaveLength(0);
  });

  it("retourne null si le fichier dépasse la limite des pièces jointes (10 Mo)", async () => {
    etat.version = {
      numero: 2,
      nomFichier: "Chapitre_2.pdf",
      type: "PDF",
      content: Buffer.alloc(10 * 1024 * 1024 + 1),
    };
    expect(await pieceJointeDocument("ens1", "doc1")).toBeNull();
    expect(etat.crees).toHaveLength(0);
  });

  it("retourne null pour un format refusé en pièce jointe", async () => {
    etat.version = { numero: 2, nomFichier: "script.exe", type: "EXE", content: Buffer.from("MZ") };
    expect(await pieceJointeDocument("ens1", "doc1")).toBeNull();
    expect(etat.crees).toHaveLength(0);
  });
});
