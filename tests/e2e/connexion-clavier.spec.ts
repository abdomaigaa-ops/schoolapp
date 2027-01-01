import { expect, test, type Page } from "@playwright/test";

/**
 * Page de connexion (et écrans mot de passe) : clavier fermé / clavier ouvert.
 * Le clavier est simulé par le FOCUS d'un champ (comme un navigateur intégré
 * iPhone) et par une vue réduite : 320x380, 375x380, 414x420.
 */

const CENTRAL_KEY = process.env.E2E_CENTRAL_KEY || process.env.CENTRAL_API_KEY || "";

const VUES_CLAVIER: { largeur: number; hauteur: number }[] = [
  { largeur: 320, hauteur: 380 },
  { largeur: 375, hauteur: 380 },
  { largeur: 414, hauteur: 420 },
];

const VUES_FERME: { largeur: number; hauteur: number }[] = [
  { largeur: 320, hauteur: 780 },
  { largeur: 375, hauteur: 812 },
  { largeur: 414, hauteur: 896 },
];

type Boite = { x: number; y: number; width: number; height: number };

async function boite(page: Page, selecteur: string): Promise<Boite> {
  const b = await page.locator(selecteur).first().boundingBox();
  expect(b, `${selecteur} présent`).not.toBeNull();
  return b!;
}

function entierementVisible(b: Boite, largeur: number, hauteur: number) {
  expect(b.y, "haut du bouton dans la vue").toBeGreaterThanOrEqual(-0.5);
  expect(b.x, "gauche du bouton dans la vue").toBeGreaterThanOrEqual(-0.5);
  expect(b.x + b.width, "droite du bouton dans la vue").toBeLessThanOrEqual(largeur + 0.5);
  expect(b.y + b.height, "bouton entièrement visible").toBeLessThanOrEqual(hauteur + 0.5);
}

test.describe("Connexion — clavier fermé", () => {
  for (const { largeur, hauteur } of VUES_FERME) {
    test(`mention HAPDP et © ensemble en bas de l'écran @ ${largeur}x${hauteur}`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto("/connexion");
      await page.waitForLoadState("networkidle");

      await expect(page.locator(".phone")).not.toHaveAttribute("data-clavier", "ouvert");

      const pied = page.locator(".login-foot");
      await expect(pied).toHaveCount(1);
      await expect(pied.getByText(/Loi n° 2022-59 relative à la protection des données/)).toBeVisible();
      await expect(pied.getByText(new RegExp(`© ${new Date().getFullYear()}`))).toBeVisible();

      const infos = await pied.evaluate((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const p = el.querySelector("p")!;
        const pcs = getComputedStyle(p);
        const bandeau = document.querySelector(".login-brand")!.getBoundingClientRect();
        return {
          position: cs.position,
          bas: r.bottom,
          vue: window.innerHeight,
          aligne: pcs.textAlign,
          hauteurBandeau: bandeau.height,
        };
      });
      expect(infos.position).not.toBe("fixed");
      expect(infos.position).not.toBe("sticky");
      expect(infos.aligne).toBe("center");
      // Le pied touche le bas de l'écran (colonne pleine hauteur + margin-top:auto).
      expect(infos.bas).toBeGreaterThanOrEqual(infos.vue - 1.5);
      expect(infos.bas).toBeLessThanOrEqual(infos.vue + 0.5);
      // Bandeau normal (non compact).
      expect(infos.hauteurBandeau).toBeGreaterThan(100);
    });
  }
});

test.describe("Connexion — clavier ouvert (focus)", () => {
  for (const { largeur, hauteur } of VUES_CLAVIER) {
    test(`bandeau compact, champs + « Se connecter » visibles, mention hors vue @ ${largeur}x${hauteur}`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto("/connexion");
      await page.waitForLoadState("networkidle");
      await page.locator("#identifiant").focus();

      // Détecté par le focus, pas par la taille de la fenêtre.
      await expect(page.locator(".phone")).toHaveAttribute("data-clavier", "ouvert");

      const bandeau = await boite(page, ".login-brand");
      expect(bandeau.height, "bandeau compact ≈ 60 px").toBeLessThanOrEqual(70);
      await expect(page.locator(".login-portail")).toBeHidden();
      await expect(page.locator(".login-sub")).toBeHidden();

      // Identifiant, mot de passe et bouton visibles ensemble, sans défiler.
      entierementVisible(await boite(page, "#identifiant"), largeur, hauteur);
      entierementVisible(await boite(page, "#motDePasse"), largeur, hauteur);
      entierementVisible(await boite(page, 'button[type="submit"]'), largeur, hauteur);

      // La mention et le © ne remontent pas : hors de la vue, pas de recouvrement.
      const avant = await page.locator(".login-foot").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { haut: r.top, position: getComputedStyle(el).position };
      });
      expect(avant.position).not.toBe("fixed");
      expect(avant.position).not.toBe("sticky");
      expect(avant.haut, "mention sous la vue, clavier ouvert").toBeGreaterThanOrEqual(hauteur - 1);

      // On la retrouve en faisant défiler, sous le bouton (aucun recouvrement).
      await page.locator(".login-foot").scrollIntoViewIfNeeded();
      await expect(page.locator(".login-foot")).toBeInViewport();
      const ordre = await page.evaluate(() => {
        const pied = document.querySelector(".login-foot")!.getBoundingClientRect();
        const bouton = document.querySelector('button[type="submit"]')!.getBoundingClientRect();
        return { piedHaut: pied.top, boutonBas: bouton.bottom };
      });
      expect(ordre.piedHaut).toBeGreaterThanOrEqual(ordre.boutonBas - 1);

      // Clavier fermé : tout revient comme avant (bandeau normal, sous-titre, pied dans le flux).
      await page.locator("#identifiant").blur();
      await expect(page.locator(".phone")).not.toHaveAttribute("data-clavier", "ouvert");
      await expect(page.locator(".login-sub")).toBeVisible();
      const apres = await page.evaluate(() => {
        const bandeau = document.querySelector(".login-brand")!.getBoundingClientRect();
        const pied = document.querySelector(".login-foot")!;
        return { bandeau: bandeau.height, position: getComputedStyle(pied).position };
      });
      expect(apres.bandeau, "bandeau normal retrouvé").toBeGreaterThan(100);
      expect(apres.position).not.toBe("fixed");
      expect(apres.position).not.toBe("sticky");
    });
  }
});

test.describe("Mot de passe oublié — clavier ouvert (focus)", () => {
  for (const { largeur, hauteur } of VUES_CLAVIER) {
    test(`bandeau compact, formulaire et bouton visibles @ ${largeur}x${hauteur}`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto("/mot-de-passe-oublie");
      await page.waitForLoadState("networkidle");
      await page.locator("#nom").focus();
      await expect(page.locator(".phone")).toHaveAttribute("data-clavier", "ouvert");

      const bandeau = await boite(page, ".phone .brand-head");
      expect(bandeau.height, "bandeau compact").toBeLessThanOrEqual(70);
      await expect(page.locator(".auth-simple-intro")).toBeHidden();
      entierementVisible(await boite(page, 'button[type="submit"]'), largeur, hauteur);

      await page.locator("#nom").blur();
      await expect(page.locator(".phone")).not.toHaveAttribute("data-clavier", "ouvert");
      await expect(page.locator(".auth-simple-intro")).toBeVisible();
    });
  }
});

test.describe("Changement du mot de passe — clavier ouvert (focus)", () => {
  test("bandeau compact, champs et bouton visibles, puis retour à la fermeture", async ({ page, request }) => {
    test.skip(!CENTRAL_KEY, "Clé centrale absente (E2E_CENTRAL_KEY)");
    const suffixe = Date.now().toString(36);
    const idCentral = `e2e-clavier-${suffixe}`;
    const matricule = `MAT-CLAVIER-${suffixe}`;
    const provisoire = `Provisoire-${suffixe}`;
    const sync = await request.post("/api/v1/central/sync", {
      headers: { authorization: `Bearer ${CENTRAL_KEY}`, "content-type": "application/json" },
      data: {
        idEvenement: `e2e-clavier-${suffixe}`,
        entite: "compte",
        idCentral,
        version: 1,
        date: "2026-12-29",
        operation: "creer",
        donnees: {
          studentNumber: matricule,
          firstName: "Test",
          lastName: "Clavier",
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

    await page.setViewportSize({ width: 375, height: 380 });
    await page.goto("/connexion");
    await page.waitForLoadState("networkidle");
    await page.locator("#identifiant").fill(matricule);
    await page.locator("#motDePasse").fill(provisoire);
    await page.locator('button[type="submit"]').first().click({ noWaitAfter: true });
    await page.waitForFunction(() => location.pathname === "/mot-de-passe/changer", null, { timeout: 20000 });

    for (const { largeur, hauteur } of VUES_CLAVIER) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.locator("#nouveau").focus();
      await expect(page.locator(".phone")).toHaveAttribute("data-clavier", "ouvert");

      const bandeau = await boite(page, ".phone .brand-head");
      expect(bandeau.height, "bandeau compact").toBeLessThanOrEqual(70);
      await expect(page.locator(".auth-simple-intro")).toBeHidden();
      entierementVisible(await boite(page, 'button[type="submit"]'), largeur, hauteur);

      await page.locator("#nouveau").blur();
      await expect(page.locator(".phone")).not.toHaveAttribute("data-clavier", "ouvert");
      await expect(page.locator(".auth-simple-intro")).toBeVisible();
    }
  });
});
