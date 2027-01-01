import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";

const STUDENT_ID = process.env.E2E_STUDENT_ID ?? "ETU2400001";
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD ?? process.env.DEMO_PASSWORD ?? "";
const TEACHER_ID = process.env.E2E_TEACHER_ID ?? "ENS240001";
const TEACHER_PASSWORD = process.env.E2E_TEACHER_PASSWORD ?? process.env.DEMO_PASSWORD ?? "";
const CAPTURE_DIR = process.env.CAPTURE_DIR ?? "captures/reference";

function ensureDir(p: string) { fs.mkdirSync(p, { recursive: true }); }

async function loginStudent(page: Page) {
  await page.goto("/connexion");
  await page.waitForLoadState("networkidle");
  await page.locator("#identifiant").fill(STUDENT_ID);
  await page.locator("#motDePasse").fill(STUDENT_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/tableau-de-bord/, { timeout: 15000 });
}

async function loginTeacher(page: Page) {
  await page.goto("/connexion");
  await page.waitForLoadState("networkidle");
  await page.locator("#identifiant").fill(TEACHER_ID);
  await page.locator("#motDePasse").fill(TEACHER_PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/enseignant/, { timeout: 15000 });
}

test("capture étudiant après connexion", async ({ page }, testInfo) => {
  test.skip(!STUDENT_ID || !STUDENT_PASSWORD, "identifiants étudiant absents");
  await loginStudent(page);
  await expect(page).not.toHaveURL(/connexion/);
  await expect(page.locator("main, [role='main'], body").first()).toBeVisible();
  const dir = `${CAPTURE_DIR}/${testInfo.project.name}`;
  ensureDir(dir);
  const file = `${dir}/etudiant-tableau-de-bord.png`;
  await page.screenshot({ path: file, fullPage: true });
  const stat = fs.statSync(file);
  expect(stat.size).toBeGreaterThan(1000);
});

test("capture enseignant après connexion", async ({ page }, testInfo) => {
  test.skip(!TEACHER_ID || !TEACHER_PASSWORD, "identifiants enseignant absents");
  await loginTeacher(page);
  await expect(page).not.toHaveURL(/connexion/);
  await expect(page.locator("main, [role='main'], body").first()).toBeVisible();
  const dir = `${CAPTURE_DIR}/${testInfo.project.name}`;
  ensureDir(dir);
  const file = `${dir}/enseignant-accueil.png`;
  await page.screenshot({ path: file, fullPage: true });
  const stat = fs.statSync(file);
  expect(stat.size).toBeGreaterThan(1000);
});
