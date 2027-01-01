import { test, expect } from "@playwright/test";

const STUDENT_ID = process.env.E2E_STUDENT_ID || "ETU2400001";
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD || "demo";
const TEACHER_ID = process.env.E2E_TEACHER_ID || "ENS001";
const TEACHER_PASSWORD = process.env.E2E_TEACHER_PASSWORD || "demo";

async function login(page: any, as: "student" | "teacher") {
  const id = as === "student" ? STUDENT_ID : TEACHER_ID;
  const pwd = as === "student" ? STUDENT_PASSWORD : TEACHER_PASSWORD;
  await page.goto("/connexion");
  await page.waitForSelector('input[name="identifiant"]', { state: "attached", timeout: 30_000 });
  await page.fill('input[name="identifiant"]', id);
  await page.fill('input[name="motDePasse"]', pwd);
  await page.click('button[type="submit"]');
  await page.waitForLoadState("networkidle");
}

for (const vp of [320, 375, 414]) {
  test(`surveillances enseignant — pas de débordement @ ${vp}px`, async ({ page }) => {
    await page.setViewportSize({ width: vp, height: 812 });
    await login(page, "teacher");
    await page.goto("/enseignant/surveillances");
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => {
      const se = document.scrollingElement || document.documentElement;
      return { scrollWidth: se.scrollWidth, innerWidth: window.innerWidth };
    });
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
    const typeCell = page.locator("td.cellType").first();
    if (await typeCell.count()) {
      await expect(typeCell).toBeVisible();
    }
  });

  test(`notes étudiant — colonne Décision sans coupure @ ${vp}px`, async ({ page }) => {
    await page.setViewportSize({ width: vp, height: 812 });
    await login(page, "student");
    await page.goto("/notes");
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => {
      const se = document.scrollingElement || document.documentElement;
      return { scrollWidth: se.scrollWidth, innerWidth: window.innerWidth };
    });
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
    const decision = page.locator("th.col-status, td.col-status").first();
    if (await decision.count()) {
      await expect(decision).toBeVisible();
    }
  });

  test(`tableau de bord étudiant — bloc Aujourd'hui visible @ ${vp}px`, async ({ page }) => {
    await page.setViewportSize({ width: vp, height: 812 });
    await login(page, "student");
    await page.goto("/tableau-de-bord");
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => {
      const se = document.scrollingElement || document.documentElement;
      return { scrollWidth: se.scrollWidth, innerWidth: window.innerWidth };
    });
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
    const today = page.locator(".dash-today").first();
    if (await today.count()) {
      await expect(today).toBeVisible();
    }
    const footer = page.locator("footer.page-foot").first();
    if (await footer.count()) {
      await expect(footer).toBeVisible();
    }
  });
}
