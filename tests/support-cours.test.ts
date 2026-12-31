import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  SUPPORT_FOREIGN_DELETE_MESSAGE,
  SUPPORT_HINT_DESKTOP,
  SUPPORT_HINT_TOUCH,
  SUPPORT_VISIBLE_BY_LINE,
  analyserSuppressionDossier,
  canModifyItem,
  collectDescendants,
  duplicateNameMessage,
  formatCodeMatiere,
  formatDateNiamey,
  formatTailleFichier,
  libellesRole,
  messageSuppressionDossier,
  messageSuppressionFichier,
  normaliserNom,
  typeFichier,
  validateSupportName,
  validateUploadedFileName,
  cheminDestination,
} from "@/features/support-cours/domain/rules";
import { setFuseauActif } from "@/lib/fuseau";

describe("Supports de cours — noms et doublons", () => {
  it("accepte un nom de 1 à 60 caractères et retire les espaces autour", () => {
    expect(validateSupportName("  Cours  ", "FOLDER")).toEqual({
      ok: true,
      name: "Cours",
      nameKey: "cours",
    });
    expect(validateSupportName("a".repeat(60), "FOLDER").ok).toBe(true);
  });

  it("refuse un nom vide, composé d'espaces seuls ou de plus de 60 caractères", () => {
    expect(validateSupportName("", "FOLDER")).toEqual({ ok: false, error: "Le nom du dossier est obligatoire." });
    expect(validateSupportName("   ", "FOLDER")).toEqual({ ok: false, error: "Le nom du dossier est obligatoire." });
    expect(validateSupportName("a".repeat(61), "FOLDER")).toEqual({
      ok: false,
      error: "Le nom ne doit pas dépasser 60 caractères.",
    });
  });

  it("refuse chaque caractère interdit / \\ : * ? \" < > |", () => {
    for (const interdit of ["/", "\\", ":", "*", "?", '"', "<", ">", "|"]) {
      const resultat = validateSupportName(`Cours${interdit}1`, "FOLDER");
      expect(resultat.ok, `caractère ${interdit}`).toBe(false);
    }
  });

  it("ignore les majuscules et la casse pour le doublon", () => {
    expect(normaliserNom("  Annales ")).toBe("annales");
    expect(normaliserNom("ÉCOLE")).toBe("école");
    expect(duplicateNameMessage("FOLDER", "Annales")).toBe("Un dossier « Annales » existe déjà ici.");
    expect(duplicateNameMessage("FILE", "Série 1.PDF")).toBe("Un fichier « Série 1.PDF » existe déjà ici.");
  });

  it("garde une limite plus large pour le nom d'un fichier envoyé", () => {
    expect(validateUploadedFileName("Énoncé de la série 1.pdf").ok).toBe(true);
    expect(validateUploadedFileName("").ok).toBe(false);
    expect(validateUploadedFileName("a".repeat(181)).ok).toBe(false);
    expect(validateUploadedFileName("../secret.pdf").ok).toBe(false);
  });
});

describe("Supports de cours — rôles et code matière", () => {
  it("affiche le libellé correspondant à la modalité", () => {
    expect(libellesRole(["CM"])).toEqual(["Cours magistral"]);
    expect(libellesRole(["TD"])).toEqual(["Chargé de TD"]);
    expect(libellesRole(["TP"])).toEqual(["Chargé de TP"]);
  });

  it("affiche tous les libellés si la personne cumule, sans doublon", () => {
    expect(libellesRole(["TP", "CM", "TD", "CM"])).toEqual([
      "Cours magistral",
      "Chargé de TD",
      "Chargé de TP",
    ]);
  });

  it("formate le code matière sans tiret, avec une espace après la discipline", () => {
    expect(formatCodeMatiere("MAT3011")).toBe("MAT 3011");
    expect(formatCodeMatiere("INF302")).toBe("INF 302");
    expect(formatCodeMatiere("INF-303-1")).toBe("INF 3031");
    expect(formatCodeMatiere("MAT-301-4")).toBe("MAT 3014");
  });
});

describe("Supports de cours — droits et suppression", () => {
  const items = [
    { id: "cours", parentId: null, kind: "FOLDER" as const, name: "Cours", createdById: "A" },
    { id: "fichierA", parentId: "cours", kind: "FILE" as const, name: "cours.pdf", createdById: "A" },
    { id: "exercices", parentId: "cours", kind: "FOLDER" as const, name: "Exercices", createdById: "B" },
    { id: "serie", parentId: "exercices", kind: "FILE" as const, name: "serie.pdf", createdById: "B" },
    { id: "series", parentId: null, kind: "FOLDER" as const, name: "Séries", createdById: "B" },
  ];

  it("seul le propriétaire peut modifier un élément", () => {
    expect(canModifyItem("A", items[0])).toBe(true);
    expect(canModifyItem("B", items[0])).toBe(false);
  });

  it("collecte tous les descendants sans limite de profondeur", () => {
    const ids = collectDescendants(items, "cours").map((i) => i.id).sort();
    expect(ids).toEqual(["exercices", "fichierA", "serie"]);
    expect(collectDescendants(items, "series")).toEqual([]);
  });

  it("bloque la suppression d'un dossier possédé qui contient un élément d'un autre", () => {
    const analyse = analyserSuppressionDossier("A", "cours", items);
    expect(analyse).toEqual({
      allowed: false,
      reason: "foreign-content",
      count: 3,
      containsForeign: true,
    });
    expect(SUPPORT_FOREIGN_DELETE_MESSAGE).toBe(
      "Ce dossier contient des éléments ajoutés par d'autres enseignants.",
    );
  });

  it("autorise la suppression d'un dossier possédé qui ne contient que ses éléments", () => {
    const propres = items.filter((i) => i.createdById === "A" || i.id === "cours");
    const analyse = analyserSuppressionDossier("A", "cours", propres);
    expect(analyse).toEqual({
      allowed: true,
      reason: null,
      count: 1,
      containsForeign: false,
    });
  });

  it("refuse la suppression sur le dossier d'un autre", () => {
    const analyse = analyserSuppressionDossier("A", "cours", items);
    expect(analyse.containsForeign).toBe(true);
    const autre = analyserSuppressionDossier("A", "series", items);
    expect(autre.allowed).toBe(false);
    expect(autre.reason).toBe("not-owner");
  });

  it("annonce le nombre d'éléments concernés", () => {
    expect(messageSuppressionDossier(0)).toBe("Le dossier sera supprimé pour tous.");
    expect(messageSuppressionDossier(1)).toBe("Le dossier et 1 élément seront supprimés pour tous.");
    expect(messageSuppressionDossier(2)).toBe("Le dossier et ses 2 éléments seront supprimés pour tous.");
    expect(messageSuppressionDossier(5)).toBe("Le dossier et ses 5 éléments seront supprimés pour tous.");
    expect(messageSuppressionFichier()).toBe("Le fichier sera supprimé pour tous.");
  });
});

describe("Supports de cours — affichage", () => {
  it("garde la date dans le fuseau configuré par le central (UTC+1)", () => {
    setFuseauActif("Africa/Niamey");
    const reference = 2026;
    expect(formatDateNiamey("2026-12-02T10:00:00Z", reference)).toBe("2 déc.");
    // 23 h 30 UTC le 2 décembre = 00 h 30 le 3 décembre à Niamey.
    expect(formatDateNiamey("2026-12-02T23:30:00Z", reference)).toBe("3 déc.");
    expect(formatDateNiamey("2025-12-02T10:00:00Z", reference)).toBe("2 déc. 2025");
    setFuseauActif(null);
  });

  it("donne une icône et un libellé selon l'extension", () => {
    expect(typeFichier("Énoncé.pdf")).toMatchObject({ category: "pdf", label: "PDF", color: "#B42318" });
    expect(typeFichier("notes.docx")).toMatchObject({ category: "word", label: "DOCX" });
    expect(typeFichier("tableur.xlsx")).toMatchObject({ category: "excel", label: "XLSX" });
    expect(typeFichier("archive.zip")).toMatchObject({ category: "archive", label: "ZIP" });
    expect(typeFichier("sans-extension")).toMatchObject({ category: "other", label: "FICHIER" });
  });

  it("formate les tailles et le chemin de destination", () => {
    expect(formatTailleFichier(0)).toBe("0 o");
    expect(formatTailleFichier(2048)).toBe("2 Ko");
    expect(formatTailleFichier(1024 * 1024 * 1.5)).toBe("1,5 Mo");
    expect(cheminDestination("Algèbre linéaire", [])).toBe("Algèbre linéaire");
    expect(cheminDestination("Algèbre linéaire", ["Cours", "Exercices"])).toBe(
      "Algèbre linéaire > Cours > Exercices",
    );
  });

  it("utilise les textes d'aide et de visibilité demandés", () => {
    expect(SUPPORT_HINT_TOUCH).toBe("Touchez les trois points d'un dossier pour voir les actions.");
    expect(SUPPORT_HINT_DESKTOP).toBe("Cliquez sur les trois points d'un dossier pour voir les actions.");
    expect(SUPPORT_VISIBLE_BY_LINE).toBe("Visible par : tous les étudiants de la matière");
  });

  it("embarque l'icône dossier fournie sans la modifier", () => {
    const racine = path.resolve(__dirname, "..");
    const icone = path.join(racine, "public", "icons", "dossier.svg");
    expect(existsSync(icone)).toBe(true);
    const svg = readFileSync(icone, "utf8");
    expect(svg).toContain('viewBox="0 0 512 512"');
    expect(svg).toContain('fill="#60a8fc"');
    expect(svg).toContain("<path fill=\"#fff\"");
  });
});
