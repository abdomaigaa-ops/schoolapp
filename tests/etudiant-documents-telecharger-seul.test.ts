import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Espace étudiant — documents demandés : une seule action par document
 * téléchargeable, le téléchargement. Pas de bouton « Lire » ni de lecteur
 * pour ces documents (choix du responsable : le lecteur reste réservé à la
 * messagerie et aux supports de cours).
 */

const RACINE = process.cwd();
const lire = (rel: string) => fs.readFileSync(path.join(RACINE, rel), "utf8");

const DOCUMENTS_ETUDIANT = "src/app/(app)/documents/documents-view.tsx";
const PAGE_LECTEUR_ETUDIANT = "src/app/(app)/documents/lecteur/[id]/page.tsx";
const LECTEUR_SERVICE = "src/features/lecteur/server/lecteur-service.ts";

describe("étudiant — documents demandés : télécharger seulement", () => {
  it("chaque document téléchargeable garde son bouton de téléchargement", () => {
    const src = lire(DOCUMENTS_ETUDIANT);
    expect(src).toMatch(/href=\{`\/api\/documents\/\$\{r\.id\}\/pdf`\}/);
    expect(src).toMatch(/aria-label=\{`Télécharger \$\{r\.name\}, \$\{r\.detail\}`\}/);
  });

  it("aucun bouton « Lire » ni lien vers le lecteur dans la liste des documents demandés", () => {
    const src = lire(DOCUMENTS_ETUDIANT);
    expect(src).not.toMatch(/\/documents\/lecteur/);
    expect(src).not.toMatch(/aria-label=\{`Lire /);
    expect(src).not.toMatch(/>\s*Lire\s*</);
    // Plus d'import Link : la seule action de la ligne est un lien de téléchargement direct.
    expect(src).not.toMatch(/from "next\/link"/);
  });

  it("le lecteur de documents officiels de l'étudiant n'existe plus (ni page ni service)", () => {
    expect(fs.existsSync(path.join(RACINE, PAGE_LECTEUR_ETUDIANT))).toBe(false);
    const service = lire(LECTEUR_SERVICE);
    expect(service).not.toMatch(/lecteurDocumentsOfficielsEtudiant/);
    expect(service).not.toMatch(/getDemandesDocumentEtudiant/);
  });
});
