import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";

const STUDENT_ID = process.env.E2E_STUDENT_ID ?? "ETU2400001";
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD ?? process.env.DEMO_PASSWORD ?? "";
const TEACHER_ID = process.env.E2E_TEACHER_ID ?? "ENS240001";
const TEACHER_PASSWORD = process.env.E2E_TEACHER_PASSWORD ?? process.env.DEMO_PASSWORD ?? "";
const DOCTORANT_ID = process.env.E2E_DOCTORANT_ID ?? "ETU2200035";
const DOCTORANT_PASSWORD =
  process.env.E2E_DOCTORANT_PASSWORD ?? process.env.E2E_STUDENT_PASSWORD ?? process.env.DEMO_PASSWORD ?? "";
const CAPTURE_DIR = process.env.CAPTURE_DIR ?? "captures/espaces";

function ensureDir(p: string) {
  fs.mkdirSync(p, { recursive: true });
}

async function login(page: Page, identifiant: string, motDePasse: string, cible: RegExp) {
  await page.goto("/connexion");
  await page.waitForLoadState("networkidle");
  await page.locator("#identifiant").fill(identifiant);
  await page.locator("#motDePasse").fill(motDePasse);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(cible, { timeout: 20000 });
}

async function capturer(page: Page, dossier: string, nom: string) {
  await page.waitForLoadState("networkidle");
  await expect(page).not.toHaveURL(/\/connexion/);
  const fichier = `${dossier}/${nom}.png`;
  await page.screenshot({ path: fichier, fullPage: true });
  const taille = fs.statSync(fichier).size;
  expect(taille).toBeGreaterThan(1000);
}

async function capturerDetail(page: Page, dossier: string, nom: string, hrefPrefix: string) {
  const lien = page.locator(`a[href^="${hrefPrefix}"]`).first();
  if ((await lien.count()) === 0) return;
  const href = await lien.getAttribute("href");
  if (!href) return;
  await page.goto(href);
  await capturer(page, dossier, nom);
}

const PAGES_ETUDIANT: [string, string][] = [
  ["/tableau-de-bord", "accueil"],
  ["/notes", "notes"],
  ["/absences", "absences"],
  ["/emploi-du-temps", "emploi-du-temps"],
  ["/annonces", "annonces"],
  ["/documents", "documents"],
  ["/support-de-cours", "supports"],
  ["/profil", "profil"],
];

const PAGES_ENSEIGNANT: [string, string][] = [
  ["/enseignant", "accueil"],
  ["/enseignant/notes", "notes"],
  ["/enseignant/surveillances", "surveillances"],
  ["/enseignant/enseignements", "enseignements"],
  ["/enseignant/emploi-du-temps", "emploi-du-temps"],
  ["/enseignant/annonces", "annonces"],
  ["/enseignant/support-de-cours", "supports"],
  ["/enseignant/profil", "profil"],
];

const PAGES_DOCTORANT: [string, string][] = [
  ["/doctorant", "accueil"],
  ["/doctorant/affectations", "affectations"],
  ["/doctorant/notes", "notes"],
  ["/doctorant/surveillances", "surveillances"],
  ["/doctorant/emploi-du-temps", "emploi-du-temps"],
  ["/doctorant/support-de-cours", "supports"],
  ["/doctorant/annonces", "annonces"],
  ["/doctorant/profil", "profil"],
];

test.describe("Captures espace étudiant", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!STUDENT_PASSWORD, "mot de passe étudiant absent");
    test.skip(
      !["chromium-375", "chromium-1456", "webkit-375", "webkit-430"].includes(testInfo.project.name),
      "captures prévues pour mobile 375 et ordinateur 1456",
    );
  });

  test("écrans principaux et de détail", async ({ page }, testInfo) => {
    const dossier = `${CAPTURE_DIR}/${testInfo.project.name}`;
    ensureDir(dossier);
    await login(page, STUDENT_ID, STUDENT_PASSWORD, /tableau-de-bord/);
    for (const [chemin, nom] of PAGES_ETUDIANT) {
      await page.goto(chemin);
      await capturer(page, dossier, `etudiant-${nom}`);
      if (chemin === "/annonces") {
        await capturerDetail(page, dossier, "etudiant-annonce-detail", "/annonces/");
      }
      if (chemin === "/emploi-du-temps") {
        await capturerDetail(page, dossier, "etudiant-seance-detail", "/emploi-du-temps/");
      }
    }
  });
});

test.describe("Captures espace enseignant", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!TEACHER_PASSWORD, "mot de passe enseignant absent");
    test.skip(
      !["chromium-375", "chromium-1456", "webkit-375", "webkit-430"].includes(testInfo.project.name),
      "captures prévues pour mobile 375 et ordinateur 1456",
    );
  });

  test("écrans principaux et de détail", async ({ page }, testInfo) => {
    const dossier = `${CAPTURE_DIR}/${testInfo.project.name}`;
    ensureDir(dossier);
    await login(page, TEACHER_ID, TEACHER_PASSWORD, /enseignant/);
    for (const [chemin, nom] of PAGES_ENSEIGNANT) {
      await page.goto(chemin);
      await capturer(page, dossier, `enseignant-${nom}`);
      if (chemin === "/enseignant/notes") {
        await capturerDetail(page, dossier, "enseignant-note-detail", "/enseignant/notes/");
      }
      if (chemin === "/enseignant/surveillances") {
        await capturerDetail(page, dossier, "enseignant-surveillance-detail", "/enseignant/surveillances/");
      }
      if (chemin === "/enseignant/emploi-du-temps") {
        await capturerDetail(page, dossier, "enseignant-seance-detail", "/enseignant/emploi-du-temps/");
      }
    }
  });
});

test.describe("Captures espace doctorant", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!DOCTORANT_PASSWORD, "mot de passe doctorant absent");
    test.skip(
      !["chromium-375", "chromium-1456", "webkit-375", "webkit-430"].includes(testInfo.project.name),
      "captures prévues pour mobile 375 et ordinateur 1456",
    );
  });

  test("écrans principaux et de détail", async ({ page }, testInfo) => {
    const dossier = `${CAPTURE_DIR}/${testInfo.project.name}`;
    ensureDir(dossier);
    await login(page, DOCTORANT_ID, DOCTORANT_PASSWORD, /doctorant/);
    for (const [chemin, nom] of PAGES_DOCTORANT) {
      await page.goto(chemin);
      await capturer(page, dossier, `doctorant-${nom}`);
      if (chemin === "/doctorant/notes") {
        await capturerDetail(page, dossier, "doctorant-note-detail", "/doctorant/notes/");
      }
      if (chemin === "/doctorant/surveillances") {
        await capturerDetail(page, dossier, "doctorant-surveillance-detail", "/doctorant/surveillances/");
      }
      if (chemin === "/doctorant/emploi-du-temps") {
        await capturerDetail(page, dossier, "doctorant-seance-detail", "/doctorant/emploi-du-temps/");
      }
    }
  });
});
