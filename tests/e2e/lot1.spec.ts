import { expect, test, type Page } from "@playwright/test";

const TEACHER_ID = process.env.E2E_TEACHER_ID ?? "";
const TEACHER_PASSWORD = process.env.E2E_TEACHER_PASSWORD ?? "";
const STUDENT_ID = process.env.E2E_STUDENT_ID ?? "";
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD ?? "";

const hasTeacher = Boolean(TEACHER_ID && TEACHER_PASSWORD);
const hasStudent = Boolean(STUDENT_ID && STUDENT_PASSWORD);

test.beforeEach(async ({}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("iphone-"), "Lot 1 : WebKit iPhone 375/430 uniquement");
});

async function checkNoOverflow(page: Page) {
  const result = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(result.scrollWidth).toBeLessThanOrEqual(result.innerWidth);
}

async function loginTeacher(page: Page, id = TEACHER_ID, password = TEACHER_PASSWORD) {
  await page.goto("/connexion");
  await page.waitForLoadState("networkidle");
  await page.locator("#identifiant").fill(id);
  await page.locator("#motDePasse").fill(password);
  await page.locator('button[type="submit"]').first().click();
}

async function loginStudent(page: Page, id = STUDENT_ID, password = STUDENT_PASSWORD) {
  await page.goto("/connexion");
  await page.waitForLoadState("networkidle");
  await page.locator("#identifiant").fill(id);
  await page.locator("#motDePasse").fill(password);
  await page.locator('button[type="submit"]').first().click();
}

test.describe("Lot 1 — connexion", () => {
  test("connexion enseignant : succès", async ({ page }) => {
    test.skip(!hasTeacher, "Identifiants E2E enseignant absents");
    await loginTeacher(page);
    await expect(page).toHaveURL(/\/enseignant$/);
    await expect(page.getByText("Bonjour", { exact: false }).first()).toBeVisible();
    await checkNoOverflow(page);
    await page.screenshot({ path: `docs/refonte-ui/captures/lot1/${test.info().project.name}-apres-enseignant-accueil.png`, fullPage: false });
  });

  test("connexion enseignant : identifiants incorrects", async ({ page }) => {
    test.skip(!hasTeacher, "Identifiants E2E enseignant absents");
    await loginTeacher(page, TEACHER_ID, "MauvaisMotDePasse!2026");
    await expect(page.locator("#login-error")).toContainText(
      "Identifiant ou mot de passe incorrect",
    );
    await expect(page.getByRole("button", { name: "Réessayer" })).toHaveCount(0);
    await checkNoOverflow(page);
  });

  test("connexion enseignant : problème réseau et bouton Réessayer", async ({ page }) => {
    test.skip(!hasTeacher, "Identifiants E2E enseignant absents");
    await page.route("**/*", (route) => {
      if (route.request().method() === "POST") return route.abort("failed");
      return route.continue();
    });
    await loginTeacher(page);
    await expect(page.locator(".alert-error").first()).toContainText("Problème de connexion");
    await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
  });

  test("connexion étudiante : succès", async ({ page }) => {
    test.skip(!hasStudent, "Identifiants E2E étudiant absents");
    await loginStudent(page);
    await expect(page).toHaveURL(/\/tableau-de-bord/);
    await checkNoOverflow(page);
    await page.screenshot({ path: `docs/refonte-ui/captures/lot1/${test.info().project.name}-apres-etudiant-accueil.png`, fullPage: false });
  });

  test("connexion étudiante : identifiants incorrects", async ({ page }) => {
    test.skip(!hasStudent, "Identifiants E2E étudiant absents");
    await loginStudent(page, STUDENT_ID, "MauvaisMotDePasse!2026");
    await expect(page.locator("#login-error")).toContainText(
      "Identifiant ou mot de passe incorrect",
    );
    await checkNoOverflow(page);
  });
});

test.describe("Lot 1 — emploi du temps", () => {
  test.skip(!hasStudent, "Identifiants E2E étudiant absents");

  async function openStudentEdt(page: Page) {
    await loginStudent(page);
    await expect(page).toHaveURL(/\/tableau-de-bord/);
  }

  async function mockGrid(page: Page, handler: (route: import("@playwright/test").Route) => Promise<void> | void) {
    await page.route("**/api/v1/horaires/grille*", handler);
  }

  test("grille réelle chargée sans erreur", async ({ page }) => {
    await openStudentEdt(page);
    const gridResponse = page.waitForResponse((r) => r.url().includes("/api/v1/horaires/grille"));
    await page.goto("/emploi-du-temps");
    const response = await gridResponse;
    expect(response.status()).toBe(200);
    await expect(page.getByText("Impossible de charger la grille horaire", { exact: false })).toHaveCount(0);
    await expect(page.getByText("Problème de connexion", { exact: false })).toHaveCount(0);
    await checkNoOverflow(page);
    await page.screenshot({ path: `docs/refonte-ui/captures/lot1/${test.info().project.name}-apres-etudiant-edt.png`, fullPage: false });
  });

  test("404 : aucune grille définie", async ({ page }) => {
    await mockGrid(page, (route) =>
      route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Aucune grille" }) }),
    );
    await openStudentEdt(page);
    await page.goto("/emploi-du-temps");
    await expect(page.getByText("Grille horaire non configurée pour cette semaine.").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Réessayer" }).first()).toBeVisible();
    await expect(page.getByText("Vérifiez votre connexion", { exact: false })).toHaveCount(0);
    await page.screenshot({ path: `docs/refonte-ui/captures/lot1/${test.info().project.name}-apres-etudiant-edt-404.png`, fullPage: false });
  });

  test("500 : erreur serveur", async ({ page }) => {
    await mockGrid(page, (route) => route.fulfill({ status: 500, body: "boom" }));
    await openStudentEdt(page);
    await page.goto("/emploi-du-temps");
    await expect(page.getByText("momentanément indisponible", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Réessayer" }).first()).toBeVisible();
  });

  test("réponse invalide", async ({ page }) => {
    await mockGrid(page, (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: "{invalide" }),
    );
    await openStudentEdt(page);
    await page.goto("/emploi-du-temps");
    await expect(page.getByText("La réponse du service est invalide", { exact: false }).first()).toBeVisible();
  });

  test("réseau coupé : problème de connexion", async ({ page }) => {
    await mockGrid(page, (route) => route.abort("failed"));
    await openStudentEdt(page);
    await page.goto("/emploi-du-temps");
    await expect(page.getByText("Problème de connexion. Vérifiez votre réseau", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Réessayer" }).first()).toBeVisible();
  });

  test("401 : redirection vers la connexion", async ({ page }) => {
    await mockGrid(page, (route) =>
      route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Non authentifié." }) }),
    );
    await openStudentEdt(page);
    let loginRequested = false;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/connexion") loginRequested = true;
    });
    await page.goto("/emploi-du-temps");
    await expect.poll(() => loginRequested).toBe(true);
    // La session de test reste valide : /connexion renvoie alors au tableau de bord.
    await expect(page).not.toHaveURL(/\/emploi-du-temps$/);
  });
});

test.describe("Lot 1 — emploi du temps enseignant", () => {
  test.skip(!hasTeacher, "Identifiants E2E enseignant absents");

  test("404 : aucune grille définie (enseignant)", async ({ page }) => {
    await page.route("**/api/v1/horaires/grille*", (route) =>
      route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Aucune grille" }) }),
    );
    await loginTeacher(page);
    await expect(page).toHaveURL(/\/enseignant$/);
    await page.goto("/enseignant/emploi-du-temps");
    await expect(page.getByText("Grille horaire non configurée pour cette semaine.").first()).toBeVisible();
    await checkNoOverflow(page);
    await page.screenshot({ path: `docs/refonte-ui/captures/lot1/${test.info().project.name}-apres-enseignant-edt-404.png`, fullPage: false });
  });
});
