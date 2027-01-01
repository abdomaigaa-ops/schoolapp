import { describe, expect, it } from "vitest";
import {
  LECTEUR_PAGES_MAX,
  LECTEUR_TEXTE_MAX_OCTETS,
  LECTEUR_ZOOM_MAX,
  LECTEUR_ZOOM_MIN,
  LECTEUR_ZOOM_PAS,
  bandeauConversionPdf,
  bornerZoom,
  extensionDe,
  kindDeNom,
  messageErreurLecture,
  sousTitreLecteur,
  typeLabelDeNom,
} from "@/features/lecteur/domain/lecteur";

describe("lecteur — type de document", () => {
  it("reconnaît PDF, image, bureautique, texte et autres", () => {
    expect(kindDeNom("Convocation.pdf")).toBe("pdf");
    expect(kindDeNom("PHOTO.JPG")).toBe("image");
    expect(kindDeNom("logo.webp")).toBe("image");
    expect(kindDeNom("Programme du cours.docx")).toBe("office");
    expect(kindDeNom("notes.xlsx")).toBe("office");
    expect(kindDeNom("soutenance.pptx")).toBe("office");
    expect(kindDeNom("liste.csv")).toBe("text");
    expect(kindDeNom("lisez-moi.md")).toBe("text");
    expect(kindDeNom("journal.txt")).toBe("text");
    expect(kindDeNom("archive.zip")).toBe("other");
    expect(kindDeNom("sans-extension")).toBe("other");
  });

  it("extension en minuscules, vide si aucune", () => {
    expect(extensionDe("A.PDF")).toBe("pdf");
    expect(extensionDe("fichier")).toBe("");
  });

  it("libellés lisibles par type", () => {
    expect(typeLabelDeNom("Convocation.pdf")).toBe("PDF");
    expect(typeLabelDeNom("Programme.docx")).toBe("Word");
    expect(typeLabelDeNom("notes.xlsx")).toBe("Excel");
    expect(typeLabelDeNom("expose.pptx")).toBe("PowerPoint");
    expect(typeLabelDeNom("photo.png")).toBe("Image");
    expect(typeLabelDeNom("liste.csv")).toBe("CSV");
    expect(typeLabelDeNom("lisez-moi.md")).toBe("Markdown");
    expect(typeLabelDeNom("archive.zip")).toBe("Archive");
    expect(typeLabelDeNom("donnees.bin")).toBe("BIN");
    expect(typeLabelDeNom("sans-extension")).toBe("Fichier");
  });
});

describe("lecteur — zoom borné", () => {
  it("borne entre 50 et 300 %, pas de 25", () => {
    expect(LECTEUR_ZOOM_MIN).toBe(50);
    expect(LECTEUR_ZOOM_MAX).toBe(300);
    expect(LECTEUR_ZOOM_PAS).toBe(25);
    expect(bornerZoom(100)).toBe(100);
    expect(bornerZoom(50)).toBe(50);
    expect(bornerZoom(10)).toBe(50);
    expect(bornerZoom(1000)).toBe(300);
    expect(bornerZoom(Number.NaN)).toBe(100);
    expect(bornerZoom(Number.POSITIVE_INFINITY)).toBe(100);
  });

  it("limites de rendu", () => {
    expect(LECTEUR_PAGES_MAX).toBe(200);
    expect(LECTEUR_TEXTE_MAX_OCTETS).toBe(512 * 1024);
  });
});

describe("lecteur — messages d'erreur clairs", () => {
  it("chaque statut HTTP a un message dédié", () => {
    expect(messageErreurLecture(403)).toBe("Vous n'avez pas accès à ce fichier.");
    expect(messageErreurLecture(404)).toBe("Ce fichier n'existe plus.");
    expect(messageErreurLecture(410)).toBe("Ce document a été annulé.");
    expect(messageErreurLecture(503)).toBe("La copie locale de ce fichier n'est pas disponible pour le moment.");
    expect(messageErreurLecture(500)).toBe("Le fichier n'a pas pu être chargé. Réessayez dans un instant.");
    expect(messageErreurLecture(0)).toBe("Le fichier n'a pas pu être chargé. Réessayez dans un instant.");
  });
});

describe("lecteur — bandeau de conversion et sous-titre", () => {
  it("bandeau exact de la maquette Word", () => {
    expect(bandeauConversionPdf("Word")).toBe(
      "Aperçu converti en PDF. La mise en page peut différer du fichier Word.",
    );
    expect(bandeauConversionPdf("Excel")).toBe(
      "Aperçu converti en PDF. La mise en page peut différer du fichier Excel.",
    );
  });

  it("sous-titre téléphone : PDF avec pages, Word converti, image", () => {
    const pdf = { kind: "pdf" as const, typeLabel: "PDF", convertUrl: null };
    expect(sousTitreLecteur(pdf, 3)).toBe("PDF · 3 pages");
    expect(sousTitreLecteur(pdf, 1)).toBe("PDF · 1 page");
    expect(sousTitreLecteur(pdf, null)).toBe("PDF");

    const wordConverti = { kind: "office" as const, typeLabel: "Word", convertUrl: "/api/convert/docx/1" };
    expect(sousTitreLecteur(wordConverti, 3)).toBe("Word · affiché en PDF");

    const wordSansConversion = { kind: "office" as const, typeLabel: "Word", convertUrl: null };
    expect(sousTitreLecteur(wordSansConversion, null)).toBe("Word");

    const image = { kind: "image" as const, typeLabel: "Image", convertUrl: null };
    expect(sousTitreLecteur(image, null)).toBe("Image");

    const texte = { kind: "text" as const, typeLabel: "Texte", convertUrl: null };
    expect(sousTitreLecteur(texte, null)).toBe("Texte");
  });
});
