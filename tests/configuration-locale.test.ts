import { beforeEach, describe, expect, it, vi } from "vitest";

const etat = vi.hoisted(() => ({
  document: null as unknown,
  echecLecture: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    configurationEtablissement: {
      findUnique: vi.fn(async () => {
        if (etat.echecLecture) throw new Error("base indisponible");
        return etat.document ? { document: etat.document } : null;
      }),
      upsert: vi.fn(async ({ create }: { create: { document: unknown } }) => {
        etat.document = create.document;
        return create;
      }),
    },
  },
}));

import { invalidate } from "@/lib/cache";
import { getBrand } from "@/lib/brand";
import {
  enregistrerConfigurationLocale,
  lireConfigurationLocale,
} from "@/lib/configuration-locale";
import { reglesDepuisMarque } from "@/lib/modules";
import { dateOfSlot, isSlotToday } from "@/lib/teacher-schedule";

const DOCUMENT = {
  profilEtablissement: "UNIVERSITE_LMD",
  appName: "U-Connect",
  schoolName: "UAM",
  extra: {
    calendrier: {
      anneeScolaire: "2026/2027",
      semestreDebut: "2026-09-28",
      semaineCourante: 12,
      nombreSemaines: 14,
      dateReference: "2026-12-17",
    },
    reglesNotation: {
      schema: { poidsCc: 40, poidsTp: 20, poidsExamen: 40 },
      seuilValidation: 10,
      juryPeutRelever: true,
      meilleureSessionRattrapage: true,
      compensationModule: true,
      compensationSemestre: false,
      seuilCompensationSemestre: null,
      statutDefaillantActif: true,
      affichePonderations: false,
    },
  },
};

describe("configuration de l'établissement en base", () => {
  beforeEach(() => {
    etat.document = null;
    etat.echecLecture = false;
    delete process.env.BRAND_CONFIG_JSON;
    delete process.env.PROFIL_ETABLISSEMENT;
    delete process.env.CENTRAL_CLIENT;
    invalidate("brand");
  });

  it("enregistre puis relit marque, calendrier et règles", async () => {
    await enregistrerConfigurationLocale(DOCUMENT);
    const lu = await lireConfigurationLocale();
    expect(lu).toEqual(DOCUMENT);

    const brand = await getBrand();
    expect(brand.profilEtablissement).toBe("UNIVERSITE_LMD");
    expect(brand.appName).toBe("U-Connect");
    const calendrier = brand.extra.calendrier as { semaineCourante: number };
    expect(calendrier.semaineCourante).toBe(12);
    expect(reglesDepuisMarque(brand).seuilValidation).toBe(10);
    // Le calendrier lu en base pilote les calculs de date des écrans.
    expect(dateOfSlot(12, 4)?.getDate()).toBe(17);
    expect(isSlotToday(12, 4)).toBe(true);
  });

  it("un autre calendrier en base décale les dates des séances", async () => {
    await enregistrerConfigurationLocale({
      ...DOCUMENT,
      extra: {
        ...DOCUMENT.extra,
        calendrier: { ...DOCUMENT.extra.calendrier, semestreDebut: "2026-10-05", nombreSemaines: 12, semaineCourante: 1 },
      },
    });
    await getBrand();
    expect(dateOfSlot(1, 1)?.getDate()).toBe(5);
    expect(dateOfSlot(1, 1)?.getMonth()).toBe(9);
    expect(isSlotToday(12, 4)).toBe(false);
  });

  it("sans ligne en base, getBrand garde le repli local", async () => {
    process.env.PROFIL_ETABLISSEMENT = "UNIVERSITE_LMD";
    const brand = await getBrand();
    expect(brand.profilEtablissement).toBe("UNIVERSITE_LMD");
    expect((await lireConfigurationLocale())).toBeNull();
  });

  it("base indisponible : lecture nulle, marque par défaut sans erreur", async () => {
    etat.echecLecture = true;
    expect(await lireConfigurationLocale()).toBeNull();
    const brand = await getBrand();
    expect(brand.appName.length).toBeGreaterThan(0);
  });
});
