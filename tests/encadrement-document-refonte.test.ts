import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Écran de détail d'un document d'encadrement (enseignant) — refonte.
 * L'écran répliquait la modale : cartes empilées et défilement vertical de page.
 * Il suit maintenant le modèle validé des écrans d'encadrement (panneau fixe,
 * onglets segmentés, liste clé/valeur, barre d'actions) sans carte ni scroll de page.
 */

const RACINE = process.cwd();
const lire = (rel: string) => fs.readFileSync(path.join(RACINE, rel), "utf8");

describe("écran de détail d'un document d'encadrement — sans cartes ni scroll de page", () => {
  const ecran = lire("src/features/encadrement/components/document-detail-screen.tsx");

  it("ne défile pas au niveau de la page (pas de page-scroll ni d'overflow-y-auto)", () => {
    expect(ecran).not.toMatch(/page-scroll/);
    expect(ecran).not.toMatch(/overflow-y-auto/);
    expect(ecran).not.toMatch(/overflow-auto/);
  });

  it("n'empile pas de cartes (pas de blocs arrondis bordés)", () => {
    expect(ecran).not.toMatch(/rounded-\[10px\]/);
    expect(ecran).not.toMatch(/rounded-lg border/);
    expect(ecran).not.toMatch(/border border-\[#/);
  });

  it("utilise le panneau fixe des écrans d'encadrement validés", () => {
    expect(ecran).toMatch(/import styles from "@\/app\/enseignant\/encadrement\/encadrement\.module\.css";/);
    expect(ecran).toMatch(/className=\{`page \$\{styles\.root\}`\}/);
    expect(ecran).toMatch(/styles\.s2Panel/);
    expect(ecran).toMatch(/styles\.s2Scroll/);
    expect(ecran).toMatch(/styles\.keyValueList/);
    expect(ecran).toMatch(/styles\.actionBar/);
  });

  it("sépare les contenus par navigation segmentée (onglets) au lieu de tout empiler", () => {
    expect(ecran).toMatch(/styles\.segmented/);
    expect(ecran).toMatch(/styles\.segmentedBtn/);
    expect(ecran).toMatch(/styles\.segmentedBtnActive/);
    expect(ecran).toMatch(/role="tablist"/);
    expect(ecran).toMatch(/role="tab"/);
    expect(ecran).toMatch(/role="tabpanel"/);
    // Trois sections : le document, ses versions, les échanges (statut, observations, message).
    expect(ecran).toContain('"document"');
    expect(ecran).toContain('"versions"');
    expect(ecran).toContain('"echanges"');
    expect(ecran).toContain("Onglets");
  });

  it("garde les actions et textes attendus", () => {
    expect(ecran).toContain("EnTetePilote");
    expect(ecran).not.toContain("ModalShell");
    expect(ecran).not.toContain('role="dialog"');
    expect(ecran).toContain("Ouvrir dans le lecteur");
    expect(ecran).toContain("Observations de relecture");
    expect(ecran).toContain("Confirmer la validation");
    expect(ecran).toContain("peutValider");
    expect(ecran).toContain("Statut de relecture");
    expect(ecran).toContain("Déposer une nouvelle version");
    expect(ecran).toContain("Aucune observation pour le moment.");
    expect(ecran).toMatch(/href=\{lecteurBase\}/);
    expect(ecran).toMatch(/href=\{`\$\{lecteurBase\}\?v=\$\{v\.numero\}`\}/);
    expect(ecran).toContain("/enseignant/messages/nouveau?correspondant=");
    expect(ecran).toMatch(/&objet=\$\{encodeURIComponent\(objetReponse\)\}/);
    expect(ecran).toMatch(/&document=\$\{encodeURIComponent\(courant\.id\)\}/);
  });
});
