import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  slots: [] as { week: number; day: number; start: string; end: string; room: string }[],
  findUnique: vi.fn(),
  reunionFindMany: vi.fn(async () => []),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    configurationEtablissement: { findUnique: m.findUnique },
    scheduleSlot: { findMany: vi.fn(async () => m.slots) },
    reunionEncadrement: { findMany: m.reunionFindMany },
  },
}));
vi.mock("@/lib/notifications", () => ({ createNotification: vi.fn() }));
vi.mock("@/features/encadrement/server/notifications", () => ({ createTeacherNotification: vi.fn() }));
vi.mock("@/features/encadrement/server/events", () => ({ publish: vi.fn() }));

import { invalidate } from "@/lib/cache";
import { setCalendrierActif, getCalendrierActif, CALENDRIER_DEFAUT } from "@/lib/calendrier";
import { dateOfSlot } from "@/lib/teacher-schedule";
import { getSallesDisponibles } from "@/features/encadrement/server/encadrement-service";

const DOCUMENT_AUTRE_CALENDRIER = {
  profilEtablissement: "UNIVERSITE_LMD",
  extra: {
    calendrier: {
      anneeScolaire: "2026/2027",
      semestreDebut: "2026-10-05",
      nombreSemaines: 12,
      semaineCourante: 1,
      dateReference: "2026-10-05",
    },
  },
};

describe("encadrement : le service charge lui-même le calendrier en base", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidate("brand");
    delete process.env.BRAND_CONFIG_JSON;
    delete process.env.PROFIL_ETABLISSEMENT;
    delete process.env.CENTRAL_CLIENT;
    m.findUnique.mockResolvedValue({ document: DOCUMENT_AUTRE_CALENDRIER });
    m.slots = [{ week: 1, day: 1, start: "08:00", end: "10:00", room: "Amphi A" }];
    // État laissé par un rendu précédent : calendrier par défaut.
    setCalendrierActif(CALENDRIER_DEFAUT);
  });

  it("appel direct sans rendu préalable : le calendrier de la base décale les séances", async () => {
    // Avec le calendrier par défaut, la semaine 1 commence le 28 septembre.
    expect(dateOfSlot(1, 1).getDate()).toBe(28);

    const res = await getSallesDisponibles("ens1", "2026-10-05", "08:00", "09:00");
    // Avec le calendrier de la base, la semaine 1 commence le 5 octobre :
    // le cours du lundi 08:00-10:00 occupe bien « Amphi A » à cette date.
    expect(res.donnees.find((s) => s.libelle === "Amphi A")?.disponible).toBe(false);
    expect(getCalendrierActif().semestreDebut).toBe("2026-10-05");

    // Une date calculée avec l'ancien calendrier n'est plus occupée.
    const autre = await getSallesDisponibles("ens1", "2026-09-28", "08:00", "09:00");
    expect(autre.donnees.find((s) => s.libelle === "Amphi A")?.disponible).toBe(true);
  });

  it("une autre base de calendrier change aussi le résultat", async () => {
    m.findUnique.mockResolvedValue({
      document: {
        ...DOCUMENT_AUTRE_CALENDRIER,
        extra: {
          calendrier: { ...DOCUMENT_AUTRE_CALENDRIER.extra.calendrier, semestreDebut: "2026-10-12" },
        },
      },
    });
    invalidate("brand");

    const le5 = await getSallesDisponibles("ens1", "2026-10-05", "08:00", "09:00");
    expect(le5.donnees.find((s) => s.libelle === "Amphi A")?.disponible).toBe(true);
    const le12 = await getSallesDisponibles("ens1", "2026-10-12", "08:00", "09:00");
    expect(le12.donnees.find((s) => s.libelle === "Amphi A")?.disponible).toBe(false);
  });
});
