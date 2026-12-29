import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEMO_EVALUATIONS, DEMO_STUDENTS } from "@/app/enseignant/notes/demo-data";

const seed =
  readFileSync(resolve(process.cwd(), "prisma/seed-uam.mjs"), "utf8") +
  readFileSync(resolve(process.cwd(), "prisma/seed-uam-comptes.mjs"), "utf8");

const cours = new Map<string, string>();
for (const m of seed.matchAll(/C\("([^"]+)","([^"]+)"/g)) cours.set(m[1], m[2]);

const etudiants = new Map<string, string>();
for (const m of seed.matchAll(/studentNumber:"([^"]+)",firstName:"([^"]+)",lastName:"([^"]+)"/g)) {
  etudiants.set(m[1], `${m[2]} ${m[3]}`);
}

describe("4.4 — valeurs de démonstration identiques à la base (seed UAM)", () => {
  it("les 8 étudiants de la feuille de notes existent dans le seed avec les mêmes noms", () => {
    expect(DEMO_STUDENTS).toHaveLength(8);
    for (const s of DEMO_STUDENTS) {
      expect(etudiants.get(s.number), s.number).toBe(`${s.firstName} ${s.lastName}`);
    }
  });

  it("chaque code d'évaluation existe dans le seed avec le même intitulé", () => {
    for (const e of DEMO_EVALUATIONS) {
      expect(cours.get(e.code), `${e.id} (${e.code})`).toBe(e.course);
    }
  });
});
