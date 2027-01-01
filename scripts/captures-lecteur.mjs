// Captures du lecteur de documents intégré (maquettes Ordinateur / Téléphone).
// Usage : node scripts/captures-lecteur.mjs
// Prérequis : serveur local sur http://127.0.0.1:3000, jeu d'essai « demo-lecteur-* ».
import { chromium } from "@playwright/test";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

dotenv.config();

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const DOSSIER = path.resolve("docs/captures/lecteur");
const PROF = process.env.DEMO_TEACHER_PASSWORD ?? "";
const ETU = process.env.DEMO_PASSWORD ?? "";
if (!PROF) {
  console.error("DEMO_TEACHER_PASSWORD absent de .env");
  process.exit(1);
}

const LARGEURS = [
  { nom: "telephone-375", width: 375, height: 812 },
  { nom: "telephone-430", width: 430, height: 932 },
  { nom: "tablette-768", width: 768, height: 1024 },
  { nom: "ordinateur-1456", width: 1456, height: 900 },
];

const DOCUMENTS = [
  { cle: "pdf", href: "/enseignant/messages/lecteur/demo-lecteur-pdf" },
  { cle: "image", href: "/enseignant/messages/lecteur/demo-lecteur-png" },
  { cle: "word", href: "/enseignant/messages/lecteur/demo-lecteur-docx" },
];

async function connexion(page, identifiant, motDePasse, cible) {
  await page.goto(`${BASE}/connexion`, { waitUntil: "domcontentloaded" });
  await page.locator("#identifiant").fill(identifiant);
  await page.locator("#motDePasse").fill(motDePasse);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(cible, { timeout: 30000 });
}

async function attendreRendu(page, cle) {
  if (cle === "pdf") {
    await page.waitForSelector('[data-pdf-page="1"] canvas', { timeout: 20000 });
    await page.waitForFunction(() => {
      const c = document.querySelector('[data-pdf-page="1"] canvas');
      return Boolean(c && c.width > 10 && c.height > 10);
    }, undefined, { timeout: 20000 });
    // Laisse le rendu de la deuxième page se terminer dans la fenêtre visible.
    await page.waitForTimeout(1200);
  } else if (cle === "image") {
    await page.waitForFunction(() => {
      const i = document.querySelector('img[alt="Photo jointe.png"]');
      return Boolean(i && i.complete && i.naturalWidth > 0);
    }, undefined, { timeout: 20000 });
    await page.waitForTimeout(400);
  } else {
    // Word sans conversion disponible : carte claire (type, taille, Télécharger).
    await page.waitForSelector("text=Le fichier d'origine reste téléchargeable", { timeout: 20000 });
    await page.waitForTimeout(400);
  }
}

async function debordement(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const largeur = window.innerWidth;
    // Seuil de 1 px pour les arrondis de rendu.
    const pire = Math.max(doc.scrollWidth, body.scrollWidth);
    return { largeur, pire, deborde: pire > largeur + 1 };
  });
}

const rapport = [];

const navigateur = await chromium.launch();
try {
  fs.mkdirSync(DOSSIER, { recursive: true });
  for (const largeur of LARGEURS) {
    const contexte = await navigateur.newContext({
      viewport: { width: largeur.width, height: largeur.height },
      deviceScaleFactor: 1,
      locale: "fr-FR",
    });
    const page = await contexte.newPage();
    await connexion(page, "ENS-MATRICE", PROF, /\/enseignant/);
    for (const doc of DOCUMENTS) {
      await page.goto(`${BASE}${doc.href}`, { waitUntil: "domcontentloaded" });
      await attendreRendu(page, doc.cle);
      const d = await debordement(page);
      const fichier = path.join(DOSSIER, `${doc.cle}-${largeur.nom}.png`);
      await page.screenshot({ path: fichier });
      rapport.push({
        document: doc.cle,
        taille: largeur.nom,
        largeur: d.largeur,
        scrollWidth: d.pire,
        debordement: d.deborde,
        fichier: path.relative(process.cwd(), fichier).split(path.sep).join("/"),
        octets: fs.statSync(fichier).size,
      });
      console.log(`${doc.cle} ${largeur.nom} : scrollWidth=${d.pire}/${d.largeur} ${d.deborde ? "DEBORDE" : "ok"}`);
    }
    await contexte.close();
  }

  // Vérifications rapides des deux autres espaces (doctorant, étudiant) à 375 px.
  if (ETU) {
    for (const espace of [
      { nom: "doctorant", identifiant: "DOC-MATRICE", href: "/doctorant/messages/lecteur/demo-lecteur-pdf", cible: /\/doctorant/, cle: "pdf" },
      { nom: "etudiant", identifiant: "2201485", href: "/documents/lecteur/cmyczjx3w002megpoq51kym7q", cible: /\/tableau-de-bord|\/documents/, cle: "pdf" },
    ]) {
      const contexte = await navigateur.newContext({ viewport: { width: 375, height: 812 }, locale: "fr-FR" });
      const page = await contexte.newPage();
      try {
        await connexion(page, espace.identifiant, ETU, espace.cible);
        await page.goto(`${BASE}${espace.href}`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector('[data-pdf-page="1"] canvas', { timeout: 20000 });
        await page.waitForTimeout(1200);
        const d = await debordement(page);
        const fichier = path.join(DOSSIER, `${espace.nom}-375.png`);
        await page.screenshot({ path: fichier });
        rapport.push({
          document: espace.nom,
          taille: "telephone-375",
          largeur: d.largeur,
          scrollWidth: d.pire,
          debordement: d.deborde,
          fichier: path.relative(process.cwd(), fichier).split(path.sep).join("/"),
          octets: fs.statSync(fichier).size,
        });
        console.log(`${espace.nom} 375 : scrollWidth=${d.pire}/${d.largeur} ${d.deborde ? "DEBORDE" : "ok"}`);
      } catch (e) {
        console.log(`${espace.nom} 375 : ignoré (${e.message.split("\n")[0]})`);
      }
      await contexte.close();
    }
  }
} finally {
  await navigateur.close();
}

const sortie = path.join(DOSSIER, "rapport.json");
fs.writeFileSync(sortie, JSON.stringify(rapport, null, 2));
const debordent = rapport.filter((r) => r.debordement);
console.log(`Captures : ${rapport.length} — débordements : ${debordent.length}`);
if (debordent.length > 0) process.exit(2);
