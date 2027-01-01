import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * E-L4 (constat E4) — Le marquage « lu » des annonces et des notifications
 * partait en « fire-and-forget » : un échec serveur passait inaperçu.
 * Les deux vues doivent signaler l'échec (toast pour les annonces, alerte
 * role="alert" pour les notifications) et rétablir l'état non lu côté
 * notifications.
 */

const racine = process.cwd();

function lire(rel: string): string {
  return readFileSync(path.join(racine, rel), "utf8");
}

const ANNONCES = "src/app/(app)/annonces/annonces-view.tsx";
const NOTIFS = "src/app/(app)/notifications/notifications-view.tsx";

describe("annonces et notifications — échec visible du marquage lu (E-L4)", () => {
  it("annonces : plus d'appel fire-and-forget au marquage lu", () => {
    const src = lire(ANNONCES);
    expect(src).not.toContain("void markAnnouncementReadAction(firstUrgent.id)");
    expect(src).not.toContain("if (markReadAction) void markReadAction(a.id)");
    expect(src).not.toContain("else void markAnnouncementReadAction(a.id)");
  });

  it("annonces : un helper signale l'échec par un toast", () => {
    const src = lire(ANNONCES);
    expect(src).toMatch(/const marquerLue = \(id: string\) => \{/);
    expect(src).toContain('setToast("L\'annonce n\'a pas pu être marquée comme lue.")');
    expect(src).toContain("marquerLue(firstUrgent.id)");
    expect(src).toContain("marquerLue(a.id)");
  });

  it("annonces : « Tout marquer comme lu » signale aussi son échec", () => {
    const src = lire(ANNONCES);
    expect(src).toMatch(/if \(res\.success\) \{[\s\S]{0,200}?\} else \{[\s\S]{0,200}?setToast\("Les annonces n'ont pas pu être marquées comme lues\."\)/);
  });

  it("notifications : l'échec rétablit l'état non lu et affiche une alerte", () => {
    const src = lire(NOTIFS);
    expect(src).toMatch(/const \[erreurLecture, setErreurLecture\] = useState<string \| null>\(null\);/);
    expect(src).toContain('setErreurLecture("La notification n\'a pas pu être marquée comme lue.")');
    expect(src).toMatch(/role="alert"[\s\S]{0,200}?\{erreurLecture\}/);
  });
});
