import { test, expect, type Page } from "@playwright/test";

/**
 * Matrice responsive des trois espaces (audit janvier 2027).
 *
 * Un test par espace et par taille cible : connexion une fois, puis visite de
 * chaque écran de l'espace à la taille donnée. Contrôle : aucun débordement
 * horizontal de page (scrollWidth <= innerWidth + 1).
 *
 * Tailles couvertes : 320, 360, 375, 390, 412, 430 px (téléphones, portrait),
 * 568x320 et 640x360 (téléphones en paysage), 768 et 820 px (tablettes),
 * 1024, 1280, 1366, 1440, 1920, 2560 px (ordinateurs et grand écran), et
 * l'équivalent d'un zoom navigateur à 200 % sur un écran 1280x800 (640x400
 * pixels CSS). Le texte agrandi et le mouvement réduit sont couverts par des
 * tests dédiés en fin de fichier.
 *
 * Identifiants : E2E_STUDENT_ID / E2E_STUDENT_PASSWORD,
 * E2E_TEACHER_ID / E2E_TEACHER_PASSWORD,
 * E2E_DOCTORANT_ID / E2E_DOCTORANT_PASSWORD (sinon E2E_STUDENT_PASSWORD).
 * Sans identifiants, les tests sont ignorés avec explication.
 */

const IDENTIFIANTS = {
  student: { id: process.env.E2E_STUDENT_ID ?? "", pwd: process.env.E2E_STUDENT_PASSWORD ?? "" },
  teacher: { id: process.env.E2E_TEACHER_ID ?? "", pwd: process.env.E2E_TEACHER_PASSWORD ?? "" },
  doctorant: {
    id: process.env.E2E_DOCTORANT_ID ?? "",
    pwd: process.env.E2E_DOCTORANT_PASSWORD ?? process.env.E2E_STUDENT_PASSWORD ?? "",
  },
};

type Role = keyof typeof IDENTIFIANTS;

const TAILLES: { nom: string; width: number; height: number }[] = [
  { nom: "320x568", width: 320, height: 568 },
  { nom: "360x640", width: 360, height: 640 },
  { nom: "375x812", width: 375, height: 812 },
  { nom: "390x844", width: 390, height: 844 },
  { nom: "412x915", width: 412, height: 915 },
  { nom: "430x932", width: 430, height: 932 },
  { nom: "paysage-568x320", width: 568, height: 320 },
  { nom: "paysage-640x360", width: 640, height: 360 },
  { nom: "768x1024", width: 768, height: 1024 },
  { nom: "820x1180", width: 820, height: 1180 },
  { nom: "1024x768", width: 1024, height: 768 },
  { nom: "1280x800", width: 1280, height: 800 },
  { nom: "1366x768", width: 1366, height: 768 },
  { nom: "1440x900", width: 1440, height: 900 },
  { nom: "1920x1080", width: 1920, height: 1080 },
  { nom: "2560x1440", width: 2560, height: 1440 },
  { nom: "zoom-200 (1280 -> 640 px CSS)", width: 640, height: 400 },
];

const ECRANS: Record<Role, string[]> = {
  student: [
    "/tableau-de-bord",
    "/notes",
    "/absences",
    "/emploi-du-temps",
    "/annonces",
    "/documents",
    "/support-de-cours",
    "/cours",
    "/sanctions",
    "/notifications",
    "/profil",
    "/historique",
    "/choix-filiere",
  ],
  teacher: [
    "/enseignant",
    "/enseignant/emploi-du-temps",
    "/enseignant/enseignements",
    "/enseignant/notes",
    "/enseignant/surveillances",
    "/enseignant/encadres",
    "/enseignant/annonces",
    "/enseignant/support-de-cours",
    "/enseignant/messages",
    "/enseignant/notifications",
    "/enseignant/profil",
  ],
  doctorant: [
    "/doctorant",
    "/doctorant/affectations",
    "/doctorant/notes",
    "/doctorant/surveillances",
    "/doctorant/emploi-du-temps",
    "/doctorant/ma-these",
    "/doctorant/support-de-cours",
    "/doctorant/annonces",
    "/doctorant/messages",
    "/doctorant/notifications",
    "/doctorant/profil",
  ],
};

async function connecter(page: Page, role: Role) {
  const { id, pwd } = IDENTIFIANTS[role];
  await page.goto("/connexion");
  await page.waitForSelector('input[name="identifiant"]', { state: "attached", timeout: 30_000 });
  await page.fill('input[name="identifiant"]', id);
  await page.fill('input[name="motDePasse"]', pwd);
  await page.click('button[type="submit"]');
  const cible = role === "teacher" ? /\/enseignant/ : role === "doctorant" ? /\/doctorant/ : /\/tableau-de-bord/;
  await page.waitForURL(cible, { timeout: 20_000 });
}

async function debordement(page: Page): Promise<{ scrollWidth: number; innerWidth: number }> {
  return page.evaluate(() => {
    const se = document.scrollingElement || document.documentElement;
    return { scrollWidth: se.scrollWidth, innerWidth: window.innerWidth };
  });
}

for (const role of Object.keys(ECRANS) as Role[]) {
  for (const taille of TAILLES) {
    test(`${role} — ${taille.nom} — aucun débordement horizontal`, async ({ page }) => {
      test.skip(!IDENTIFIANTS[role].id || !IDENTIFIANTS[role].pwd, `Identifiants ${role} absents (E2E_*)`);
      test.setTimeout(180_000);
      await page.setViewportSize({ width: taille.width, height: taille.height });
      await connecter(page, role);
      const debordements: string[] = [];
      for (const route of ECRANS[role]) {
        await page.goto(route);
        await page.waitForLoadState("networkidle", { timeout: 3_000 }).catch(() => undefined);
        if (new URL(page.url()).pathname.startsWith("/connexion")) {
          debordements.push(`${route} : redirigé vers la connexion`);
          continue;
        }
        const d = await debordement(page);
        if (d.scrollWidth > d.innerWidth + 1) {
          debordements.push(`${route} : scrollWidth ${d.scrollWidth} > ${d.innerWidth}`);
        }
      }
      expect(debordements, `Débordements en ${taille.nom} (${taille.width} px)`).toEqual([]);
    });
  }
}

test("mouvement réduit (prefers-reduced-motion) — accueil étudiant sans débordement", async ({ page }) => {
  test.skip(!IDENTIFIANTS.student.id || !IDENTIFIANTS.student.pwd, "Identifiants student absents");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await connecter(page, "student");
  await page.goto("/tableau-de-bord");
  await page.waitForLoadState("networkidle", { timeout: 3_000 }).catch(() => undefined);
  const d = await debordement(page);
  expect(d.scrollWidth).toBeLessThanOrEqual(d.innerWidth + 1);
  await expect(page.locator("main, [role='main'], body").first()).toBeVisible();
});

test("texte agrandi à 200 % — accueil étudiant sans débordement", async ({ page }) => {
  test.skip(!IDENTIFIANTS.student.id || !IDENTIFIANTS.student.pwd, "Identifiants student absents");
  await page.setViewportSize({ width: 375, height: 812 });
  await connecter(page, "student");
  await page.goto("/tableau-de-bord");
  await page.waitForLoadState("networkidle", { timeout: 3_000 }).catch(() => undefined);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const d = await debordement(page);
  expect(d.scrollWidth).toBeLessThanOrEqual(d.innerWidth + 1);
});
