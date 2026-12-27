import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { recevoirEvenement } from "@/features/synchronisation/server/sync-service";
import { createHash } from "node:crypto";

vi.mock("server-only", () => ({}));

const CLE = "cle-test-sync";
const contenu = Buffer.from("contenu officiel de test");
const base64 = contenu.toString("base64");
const sha256 = createHash("sha256").update(contenu).digest("hex");

beforeEach(async () => {
  process.env.CENTRAL_API_KEY = CLE;
  await db.syncEvenementEntrant.deleteMany();
  await db.documentOfficiel.deleteMany();
  await db.student.deleteMany({ where: { id: "stu-doc" } });
  await db.student.create({
    data: { id: "stu-doc", studentNumber: "SDOC", firstName: "A", lastName: "B", email: "sdoc@test.com", passwordHash: "x", program: "P", level: "L1", group: "G", enrollmentStatus: "INSCRIT", startYear: "2026" },
  });
});

describe("etape 7 - document officiel", () => {
  it("reception valide cree une copie", async () => {
    const r = await recevoirEvenement({
      idEvenement: "ev-doc-1",
      entite: "documentOfficiel",
      idCentral: "doc-1",
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    });
    expect(r.statut).toBe("applique");
    const row = await db.documentOfficiel.findUnique({ where: { idCentral_version: { idCentral: "doc-1", version: 1 } } });
    expect(row).not.toBeNull();
    expect(row?.etat).toBe("disponible");
    expect(row?.sha256).toBe(sha256);
  });

  it("mauvaise empreinte refusee", async () => {
    await expect(
      recevoirEvenement({
        idEvenement: "ev-doc-bad",
        entite: "documentOfficiel",
        idCentral: "doc-bad",
        version: 1,
        date: "2026-12-01",
        operation: "creer",
        donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256: "0".repeat(64) },
      }),
    ).rejects.toThrow();
    const n = await db.documentOfficiel.count({ where: { idCentral: "doc-bad" } });
    expect(n).toBe(0);
  });

  it("doublon : un seul enregistrement", async () => {
    const ev = {
      idEvenement: "ev-doc-dup",
      entite: "documentOfficiel",
      idCentral: "doc-dup",
      version: 1,
      date: "2026-12-01",
      operation: "creer" as const,
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    };
    const r1 = await recevoirEvenement(ev);
    const r2 = await recevoirEvenement(ev);
    expect(r1.statut).toBe("applique");
    expect(r2.statut).toBe("doublon");
    const n = await db.documentOfficiel.count({ where: { idCentral: "doc-dup" } });
    expect(n).toBe(1);
  });

  it("desordre : version obsolete ignoree", async () => {
    await recevoirEvenement({
      idEvenement: "ev-doc-v1",
      entite: "documentOfficiel",
      idCentral: "doc-des",
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    });
    await recevoirEvenement({
      idEvenement: "ev-doc-v2",
      entite: "documentOfficiel",
      idCentral: "doc-des",
      version: 2,
      date: "2026-12-02",
      operation: "mettre_a_jour",
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    });
    const r = await recevoirEvenement({
      idEvenement: "ev-doc-v1b",
      entite: "documentOfficiel",
      idCentral: "doc-des",
      version: 1,
      date: "2026-12-03",
      operation: "mettre_a_jour",
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    });
    expect(r.statut).toBe("obsolete");
    const n = await db.documentOfficiel.count({ where: { idCentral: "doc-des" } });
    expect(n).toBe(2);
  });

  it("version 2 conserve la version 1", async () => {
    await recevoirEvenement({
      idEvenement: "ev-doc-va",
      entite: "documentOfficiel",
      idCentral: "doc-ver",
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    });
    await recevoirEvenement({
      idEvenement: "ev-doc-vb",
      entite: "documentOfficiel",
      idCentral: "doc-ver",
      version: 2,
      date: "2026-12-02",
      operation: "mettre_a_jour",
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    });
    const v1 = await db.documentOfficiel.findUnique({ where: { idCentral_version: { idCentral: "doc-ver", version: 1 } } });
    const v2 = await db.documentOfficiel.findUnique({ where: { idCentral_version: { idCentral: "doc-ver", version: 2 } } });
    expect(v1).not.toBeNull();
    expect(v2).not.toBeNull();
  });

  it("annulation marque inaccessible sans effacer l'historique", async () => {
    await recevoirEvenement({
      idEvenement: "ev-doc-ca",
      entite: "documentOfficiel",
      idCentral: "doc-ann",
      version: 1,
      date: "2026-12-01",
      operation: "creer",
      donnees: { type: "ATTESTATION", studentId: "stu-doc", contenu: base64, typeMime: "application/pdf", sha256 },
    });
    const ann = await recevoirEvenement({
      idEvenement: "ev-doc-cb",
      entite: "documentOfficiel",
      idCentral: "doc-ann",
      version: 2,
      date: "2026-12-02",
      operation: "annuler",
      donnees: { type: "ATTESTATION", studentId: "stu-doc" },
      annule: true,
    });
    expect(ann.statut).toBe("annulation");
    const rows = await db.documentOfficiel.findMany({ where: { idCentral: "doc-ann" } });
    expect(rows.length).toBe(1);
    expect(rows[0].etat).toBe("annule");
  });
});
