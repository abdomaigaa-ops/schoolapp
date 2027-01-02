import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Lecteur : la carte affichée quand un fichier ne peut pas être lu montre le
 * nom du document et son type, jamais l'URL technique de la route de fichier.
 */
const src = fs.readFileSync(
  path.join(process.cwd(), "src/features/lecteur/components/document-reader.tsx"),
  "utf8",
);

describe("lecteur — carte en échec de chargement", () => {
  it("la visionneuse reçoit le nom, le type et la taille du document", () => {
    expect(src).toMatch(/function VisionneusePdf\(\{\s*url,\s*nom,\s*typeLabel,\s*taille,/);
    expect(src).toMatch(/nom: string;\s*\n\s*typeLabel: string;\s*\n\s*taille: number;/);
    expect(src).toMatch(
      /<VisionneusePdf url=\{urlPdf\} nom=\{doc\.nom\} typeLabel=\{doc\.typeLabel\} taille=\{doc\.taille\}/,
    );
  });

  it("la carte d'erreur n'utilise plus l'URL comme nom", () => {
    expect(src).not.toMatch(/nom: url/);
    expect(src).toMatch(/doc=\{\{ id: url, nom, kind: "pdf", typeLabel, taille, url, downloadUrl: url \}\}/);
  });
});
