import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Lecteur de documents intégré : garde-fous statiques.
 * - Trois espaces desservis (enseignant, doctorant, étudiant).
 * - Ouverture depuis la messagerie (carte de pièce jointe) et depuis les
 *   documents officiels, sans casser le téléchargement existant.
 * - Rendu réel par pdfjs-dist (déjà présent), jamais de HTML/SVG interprété,
 *   aucun accès base depuis le composant client.
 */

const RACINE = process.cwd();
const lire = (rel: string) => fs.readFileSync(path.join(RACINE, rel), "utf8");

const LECTEUR_COMPOSANT = "src/features/lecteur/components/document-reader.tsx";
const LECTEUR_DOMAINE = "src/features/lecteur/domain/lecteur.ts";
const LECTEUR_SERVICE = "src/features/lecteur/server/lecteur-service.ts";
const FIL_MESSAGERIE = "src/features/encadrement/components/mail-thread-screen.tsx";
const DOCUMENTS_ETUDIANT = "src/app/(app)/documents/documents-view.tsx";

describe("lecteur — trois espaces", () => {
  it("une page lecteur existe pour l'enseignant, le doctorant et l'étudiant", () => {
    for (const page of [
      "src/app/enseignant/messages/lecteur/[fichierId]/page.tsx",
      "src/app/doctorant/messages/lecteur/[fichierId]/page.tsx",
      "src/app/(app)/documents/lecteur/[id]/page.tsx",
    ]) {
      expect(fs.existsSync(path.join(RACINE, page)), page).toBe(true);
      const src = lire(page);
      expect(src, page).toMatch(/DocumentReader/);
    }
  });

  it("chaque page garde son espace et son contrôle d'accès", () => {
    const ens = lire("src/app/enseignant/messages/lecteur/[fichierId]/page.tsx");
    expect(ens).toMatch(/requireTeacher\(\)/);
    expect(ens).toMatch(/lecteurPiecesJointesMessage\(\{ role: "enseignant"/);
    expect(ens).toMatch(/forbidden\(\)/);
    expect(ens).toMatch(/notFound\(\)/);
    expect(ens).toMatch(/EspacePied espace="enseignant"/);

    const doc = lire("src/app/doctorant/messages/lecteur/[fichierId]/page.tsx");
    expect(doc).toMatch(/requireStudent\(\)/);
    expect(doc).toMatch(/lecteurPiecesJointesMessage\(\{ role: "etudiant"/);
    expect(doc).toMatch(/DoctorantAppShell/);
    expect(doc).toMatch(/DoctorantFooter/);

    const etu = lire("src/app/(app)/documents/lecteur/[id]/page.tsx");
    expect(etu).toMatch(/requireStudent\(\)/);
    expect(etu).toMatch(/lecteurDocumentsOfficielsEtudiant\(student\.id, id\)/);
    expect(etu).toMatch(/notFound\(\)/);
    expect(etu).toMatch(/EspacePied espace="etudiant"/);
  });

  it("le service ne fait que réutiliser les routes existantes, sans accès nouveau", () => {
    const src = lire(LECTEUR_SERVICE);
    expect(src).toMatch(/^import "server-only";/);
    expect(src).toMatch(/\/api\/v1\/fichiers\/\$\{encodeURIComponent\(piece\.id\)\}\/contenu/);
    expect(src).toMatch(/\/api\/documents\/\$\{encodeURIComponent\(r\.id\)\}\/pdf/);
    // Le lecteur ne modifie pas le central et n'invente aucune conversion locale.
    expect(src).not.toMatch(/convertUrl:\s*["'`]/);
    expect(src).not.toMatch(/fetch\(/);
  });
});

describe("lecteur — messagerie : un clic ouvre le lecteur", () => {
  it("la carte de pièce jointe pointe vers le lecteur du bon espace", () => {
    const src = lire(FIL_MESSAGERIE);
    expect(src).toMatch(/const lecteurHref = `\$\{basePath\}\/lecteur\/\$\{encodeURIComponent\(p\.id\)\}`/);
    expect(src).toMatch(/className="mailAttachCard"\s*\n\s*href=\{lecteurHref\}/);
    // Plus d'ouverture dans un nouvel onglet ni d'URL inline pour la carte.
    expect(src).not.toMatch(/href=\{apercu \? `\$\{url\}\?inline=1` : url\}/);
    // Le bouton de téléchargement de la carte reste présent.
    expect(src).toMatch(/aria-label="Télécharger sur l'appareil"/);
    expect(src).toMatch(/telechargerUn\(p\)/);
    // Le téléchargement groupé reste présent.
    expect(src).toMatch(/Tout télécharger/);
  });

  it("les autres écrans gardent leurs téléchargements", () => {
    const etu = lire(DOCUMENTS_ETUDIANT);
    expect(etu).toMatch(/href=\{`\/documents\/lecteur\/\$\{r\.id\}`\}/);
    expect(etu).toMatch(/href=\{`\/api\/documents\/\$\{r\.id\}\/pdf`\}/);
    expect(etu).toMatch(/aria-label=\{`Télécharger \$\{r\.name\}, \$\{r\.detail\}`\}/);
  });
});

describe("lecteur — sécurité et rendu", () => {
  it("le composant est client, sans base ni service serveur", () => {
    const src = lire(LECTEUR_COMPOSANT);
    expect(src).toMatch(/^\s*"use client";/);
    expect(src).not.toMatch(/@\/lib\/db|@\/lib\/prisma|@prisma\/client/);
    expect(src).not.toMatch(/features\/[^/]+\/server\//);
  });

  it("aucun HTML ni SVG rendu en direct, aucune URL directe d'aperçu", () => {
    const src = lire(LECTEUR_COMPOSANT);
    expect(src).not.toMatch(/dangerouslySetInnerHTML/);
    expect(src).not.toMatch(/innerHTML\s*=/);
    expect(src).not.toMatch(/\.svg["'`]/);
    expect(src).not.toMatch(/\?inline=1/);
  });

  it("le PDF est rendu par pdfjs-dist déjà installé, sans nouvelle bibliothèque", () => {
    const src = lire(LECTEUR_COMPOSANT);
    expect(src).toMatch(/import\("pdfjs-dist"\)/);
    expect(src).toMatch(/GlobalWorkerOptions\.workerSrc = "\/pdf\.worker\.min\.mjs"/);
    expect(src).toMatch(/getDocument\(\{ data: donnees \}\)/);
    const pkg = JSON.parse(lire("package.json")) as { dependencies: Record<string, string> };
    const deps = Object.keys(pkg.dependencies);
    for (const interdit of ["react-pdf", "@react-pdf/renderer", "docx-preview", "mammoth", "pdf-viewer-react"]) {
      expect(deps, interdit).not.toContain(interdit);
    }
  });

  it("les contrôles de la maquette sont présents et accessibles", () => {
    const src = lire(LECTEUR_COMPOSANT);
    for (const label of [
      "Réduire le zoom",
      "Augmenter le zoom",
      "Pivoter de 90 degrés",
      "Plein écran",
      "Quitter le plein écran",
      "Télécharger",
      "Pièces jointes",
    ]) {
      expect(src, label).toContain(label);
    }
    // Zones tactiles ≥ 44 px et anneau de focus visible.
    const css = lire("src/features/lecteur/components/document-reader.module.css");
    expect(css).toMatch(/\.iconeBtn\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/var\(--sep\)/);
  });

  it("le bandeau Word est le texte exact de la maquette", () => {
    const src = lire(LECTEUR_DOMAINE);
    expect(src).toContain("Aperçu converti en PDF. La mise en page peut différer du fichier ${typeLabel}.");
  });

  it("la carte de conversion serveur demandeuse est documentée, sans contournement local", () => {
    const doc = lire("docs/DEMANDE-CONVERSION-PDF-CENTRAL.md");
    expect(doc).toMatch(/convertUrl/);
    expect(doc).toMatch(/Aperçu converti en PDF/);
  });
});
