import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const src = readFileSync(path.join(racine, "src/features/encadrement/server/mail-service.ts"), "utf8");

function bloc(debut: string, fin: string): string {
  const a = src.indexOf(debut);
  if (a < 0) throw new Error(`Début introuvable : ${debut}`);
  const b = src.indexOf(fin, a + debut.length);
  if (b < 0) throw new Error(`Fin introuvable : ${fin}`);
  return src.slice(a, b);
}

describe("messagerie — charge ciblée (L3)", () => {
  it("chargerFilsActeur restreint la requête par correspondant quand il est fourni", () => {
    const blocFonction = bloc("async function chargerFilsActeur(", "export async function listThreads(");
    expect(blocFonction).toContain("whereFilsActeur(acteur, sel)");
    const where = bloc("function whereFilsActeur(", "const CTX_SANS_IDENTITES");
    expect(where).toContain("sel.correspondant === ADMIN_ID");
    expect(where).toContain('type: "administration"');
    expect(where).toContain("studentId: sel.correspondant");
    expect(where).toContain("teacherId: sel.correspondant");
  });

  it("getDossiers ne charge plus tous les corps de messages ni les identités", () => {
    const dossiers = bloc("export async function getDossiers(", "export async function agirSurFil(");
    expect(dossiers).not.toContain("INCLUDE_FIL");
    expect(dossiers).not.toContain("chargerIdentites(");
    expect(dossiers).toContain("chargerConvsCompteurs(acteur)");
    expect(dossiers).toContain("CTX_SANS_IDENTITES");
  });

  it("les compteurs ne sélectionnent que les colonnes utiles", () => {
    const select = bloc("const SELECT_CONV_COMPTEURS = {", "function chargerConvsCompteurs(");
    expect(select).toContain("auteurRole: true");
    expect(select).toContain("statut: true");
    expect(select).not.toContain("corpsHtml");
    expect(select).not.toContain("piecesJointes");
    expect(select).not.toContain("destinataires");
  });

  it("la position d'un fil se calcule avec un select allégé (sans pièces jointes)", () => {
    const fil = bloc("export async function getThread(", "export async function getDossiers(");
    expect(fil).toContain("chargerPositionActeur(acteur, sel)");
    expect(fil).not.toContain("chargerFilsActeur(acteur, sel)");
    const position = bloc("async function chargerPositionActeur(", "export async function listThreads(");
    expect(position).toContain("SELECT_CONV_POSITION");
    expect(position).toContain("whereFilsActeur(acteur, sel)");
    const select = bloc("const SELECT_CONV_POSITION = {", "async function chargerPositionActeur(");
    expect(select).toContain("corpsHtml: true");
    expect(select).toContain("destinataires: true");
    expect(select).not.toContain("piecesJointes");
  });
});
