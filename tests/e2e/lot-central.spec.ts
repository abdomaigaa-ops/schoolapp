import { expect, test, type Page } from "@playwright/test";

const STUDENT_ID = process.env.E2E_STUDENT_ID || "ETU2400001";
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD || "demo";
const TEACHER_ID = process.env.E2E_TEACHER_ID || "ENS240001";
const TEACHER_PASSWORD = process.env.E2E_TEACHER_PASSWORD || "demo";
const DOCTORANT_ID = process.env.E2E_DOCTORANT_ID || "ETU2200031";
const DOCTORANT_PASSWORD = process.env.E2E_DOCTORANT_PASSWORD || "demo";
const CENTRAL_KEY = process.env.E2E_CENTRAL_KEY || process.env.CENTRAL_API_KEY || "";

test.beforeEach(async ({}, testInfo) => {
  test.skip(!["iphone-375", "chromium-375"].includes(testInfo.project.name), "Lot central : 375 px (iPhone ou Chromium)");
});

async function login(page: Page, id: string, password: string) {
  await page.goto("/connexion");
  await page.waitForLoadState("networkidle");
  await page.locator("#identifiant").fill(id);
  await page.locator("#motDePasse").fill(password);
  await page.locator('button[type="submit"]').first().click();
}

async function ouvrirMenu(page: Page) {
  const bouton = page.getByRole("button", { name: "Ouvrir le menu" });
  if (await bouton.count()) {
    await bouton.first().click();
  }
}

test.describe("A2 — connexion : clavier ouvert, bandeau compact, champs et bouton visibles", () => {
  for (const largeur of [320, 375, 414]) {
    test(`mention HAPDP hors de la vue au focus, bandeau compact, bouton visible @ ${largeur}px`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 380 });
      await page.goto("/connexion");
      await page.waitForLoadState("networkidle");
      await page.locator("#identifiant").focus();
      await expect(page.locator(".phone")).toHaveAttribute("data-clavier", "ouvert");
      const mention = page.getByText(/Loi n° 2022-59 relative à la protection des données/, { exact: false });
      await expect(mention).toHaveCount(1);
      const infos = await mention.evaluate((el) => {
        const cs = window.getComputedStyle(el);
        const pied = el.closest(".login-foot") as HTMLElement | null;
        const r = pied ? pied.getBoundingClientRect() : el.getBoundingClientRect();
        return {
          position: cs.position,
          dansPied: Boolean(pied),
          haut: r.top,
          hauteur: window.innerHeight,
        };
      });
      expect(infos.dansPied).toBe(true);
      expect(infos.position).not.toBe("fixed");
      expect(infos.position).not.toBe("sticky");
      // La mention ne remonte pas : elle est sous la vue, on la retrouve en défilant.
      expect(infos.haut).toBeGreaterThanOrEqual(infos.hauteur - 1);
      await mention.scrollIntoViewIfNeeded();
      await expect(mention).toBeVisible();

      const bouton = await page.locator('button[type="submit"]').first().boundingBox();
      expect(bouton).not.toBeNull();
      expect(bouton!.y + bouton!.height).toBeLessThanOrEqual(380.5);
    });
  }
});

test.describe("A1 / A3 — feuille de notes doctorant et emploi du temps (3 espaces)", () => {
  test("A1 : le semestre n'apparaît qu'une fois dans l'en-tête doctorant", async ({ page }) => {
    await login(page, DOCTORANT_ID, DOCTORANT_PASSWORD);
    await page.waitForURL(/\/doctorant$/);
    await page.goto("/doctorant/notes");
    await page.waitForLoadState("networkidle");
    const entete = page.getByTestId("en-tete-pilote");
    await expect(entete).toBeVisible();
    await expect(entete.getByText(/Semestre\s+\d/, { exact: false })).toHaveCount(1);
    await expect(page.getByText("Notes et évaluations", { exact: true })).toBeVisible();
  });

  const espaces = [
    { nom: "étudiant", id: STUDENT_ID, mdp: STUDENT_PASSWORD, url: "/emploi-du-temps", apres: /\/tableau-de-bord/ },
    { nom: "enseignant", id: TEACHER_ID, mdp: TEACHER_PASSWORD, url: "/enseignant/emploi-du-temps", apres: /\/enseignant$/ },
    { nom: "doctorant", id: DOCTORANT_ID, mdp: DOCTORANT_PASSWORD, url: "/doctorant/emploi-du-temps", apres: /\/doctorant$/ },
  ];

  for (const espace of espaces) {
    test(`A3 ${espace.nom} : sélecteur fermé « Semaine N », liste ouverte avec dates`, async ({ page }) => {
      await login(page, espace.id, espace.mdp);
      await page.waitForURL(espace.apres);
      await page.goto(espace.url);
      await page.waitForLoadState("networkidle");
      const selecteur = page.locator("#edt-semaine");
      await expect(selecteur).toBeVisible();
      const ferme = (await selecteur.innerText()).trim();
      expect(ferme).toMatch(/^Semaine \d+$/);
      expect(ferme).not.toContain("·");

      await selecteur.click();
      const liste = page.getByRole("listbox");
      await expect(liste).toBeVisible();
      const options = liste.getByRole("option");
      await expect(options).toHaveCount(16);
      // La liste ouverte montre le numéro 1..N et la date reçue du central.
      await expect(options.first()).toContainText("Semaine 1");
      await expect(options.first()).toContainText("5 – 11 oct.");
      await options.first().click();
      await expect(selecteur).toContainText(/^Semaine 1$/);
    });
  }
});

test.describe("C7 / C8 — visibilité conditionnelle", () => {
  test("C7 : étudiant concerné voit « Choix de filière » ; enseignant ne le voit pas", async ({ page }) => {
    await login(page, STUDENT_ID, STUDENT_PASSWORD);
    await page.waitForURL(/\/tableau-de-bord/);
    await ouvrirMenu(page);
    await expect(page.getByRole("link", { name: /Choix de (filière|parcours)/ }).first()).toBeVisible();
    const res = await page.goto("/choix-filiere");
    expect(res?.status()).toBe(200);
    await expect(page.getByTestId("en-tete-pilote")).toContainText(/Choix de (filière|parcours)/);

    await page.context().clearCookies();
    await login(page, TEACHER_ID, TEACHER_PASSWORD);
    await page.waitForURL(/\/enseignant$/);
    await expect(page.getByRole("link", { name: /Choix de (filière|parcours)/ })).toHaveCount(0);
  });

  test("C8 : enseignant avec surveillance dans la période active voit « Surveillances »", async ({ page }) => {
    await login(page, TEACHER_ID, TEACHER_PASSWORD);
    await page.waitForURL(/\/enseignant$/);
    await ouvrirMenu(page);
    await expect(page.getByRole("link", { name: /Surveillances/ }).first()).toBeVisible();
    const res = await page.goto("/enseignant/surveillances");
    expect(res?.status()).toBe(200);
  });
});

test.describe("F3 / F8 — écran « Mot de passe oublié ? »", () => {
  test("cinq champs, réponse identique pour un compte inconnu, aucun mot de passe affiché", async ({ page }) => {
    await page.goto("/mot-de-passe-oublie");
    await page.waitForLoadState("networkidle");
    for (const champ of ["#nom", "#prenom", "#identifiant", "#emailAcademique", "#emailPersonnel"]) {
      await expect(page.locator(champ)).toBeVisible();
    }
    await page.locator("#nom").fill("Personne");
    await page.locator("#prenom").fill("Inconnue");
    await page.locator("#identifiant").fill("INCONNU-999");
    await page.locator("#emailAcademique").fill("inconnu@uam.test");
    await page.locator("#emailPersonnel").fill("inconnu.perso@mail.test");
    await page.locator('button[type="submit"]').first().click();
    const message = page.getByText(/Si les informations correspondent à un compte/, { exact: false });
    await expect(message).toBeVisible();
    await expect(page.getByText(/nouveau mot de passe/i)).toHaveCount(0);
  });

  test("sans session, la page de changement renvoie à la connexion", async ({ page }) => {
    await page.goto("/mot-de-passe/changer");
    await page.waitForURL(/\/connexion$/);
  });
});

test.describe("F1 / F2 — compte créé par le central, changement obligatoire à la première connexion", () => {
  test("base → écran : provisoire, changement forcé, accès complet après changement", async ({ page, request }) => {
    test.skip(!CENTRAL_KEY, "Clé centrale absente (E2E_CENTRAL_KEY)");
    const suffixe = Date.now().toString(36);
    const idCentral = `e2e-lot-central-${suffixe}`;
    const matricule = `MAT-E2E-${suffixe}`;
    const provisoire = `Provisoire-${suffixe}`;
    const nouveau = `Nouveau-Mdp-${suffixe}`;

    const sync = await request.post("/api/v1/central/sync", {
      headers: { authorization: `Bearer ${CENTRAL_KEY}`, "content-type": "application/json" },
      data: {
        idEvenement: `e2e-compte-${suffixe}`,
        entite: "compte",
        idCentral,
        version: 1,
        date: "2026-12-29",
        operation: "creer",
        donnees: {
          studentNumber: matricule,
          firstName: "Test",
          lastName: "LotCentral",
          email: `${idCentral}@uam.test`,
          personalEmail: `${idCentral}.perso@mail.test`,
          program: "FAST — Master 2",
          level: "Master 2",
          group: "Groupe M2",
          startYear: "2026/2027",
          enrollmentStatus: "INSCRIT",
          motDePasseProvisoire: provisoire,
          motDePasseExpireLe: "2027-06-30T10:00:00Z",
        },
      },
    });
    expect(sync.status()).toBe(200);

    await login(page, matricule, provisoire);
    await page.waitForURL(/\/mot-de-passe\/changer$/);
    // Aucune autre page tant que le mot de passe provisoire n'est pas changé.
    await page.goto("/tableau-de-bord");
    await page.waitForURL(/\/mot-de-passe\/changer$/);

    await page.locator("#nouveau").fill(nouveau);
    await page.locator("#confirmation").fill(nouveau + "x");
    await page.locator('button[type="submit"]').first().click();
    await expect(page.getByRole("alert")).toContainText("ne correspondent pas");

    await page.locator("#nouveau").fill(nouveau);
    await page.locator("#confirmation").fill(nouveau);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL(/\/tableau-de-bord$/);

    // Étudiant Master 2 non concerné par une campagne : « Choix de filière » masqué.
    await ouvrirMenu(page);
    await expect(page.getByRole("link", { name: /Choix de (filière|parcours)/ })).toHaveCount(0);
    await page.goto("/choix-filiere");
    await expect(page.getByText(/404|This page could not be found/).first()).toBeVisible();
  });
});
