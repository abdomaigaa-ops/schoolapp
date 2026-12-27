import { parseProfil, type ProfilEtablissement } from "./vocabulaire";

/**
 * Partie client-safe de la configuration de marque : types, valeurs par
 * défaut et validation. Aucun accès base ni réseau ici, le module est
 * importé par des composants client (`BrandProvider`, `BrandLogo`).
 * La lecture serveur (central, base, cache) reste dans `brand.ts`.
 *
 * RÈGLE PERMANENTE : les couleurs ne viennent JAMAIS de cette configuration.
 * Elles restent fixes dans `globals.css` (`--brand`, `--brand-dark`…) et dans
 * le manifest / le viewport (`#1b4b82`). Seules les données écrites et le
 * logo sont consommés : noms, mention légale, contacts, textes. Aucune photo
 * de bannière n'est consommée non plus : la trame décorative existante reste.
 * Si la configuration fournit des couleurs (`color`, `primaryColor`, `theme`
 * dans les données ou dans `extra`), elles sont ignorées.
 */

export type BrandLogo =
  | { kind: "url"; url: string; alt: string }
  | { kind: "svg"; svg: string; alt: string };

export type Brand = {
  /** Profil d'établissement : libellés ECOLE ingenieur ou UNIVERSITE LMD. */
  profilEtablissement: ProfilEtablissement;
  appName: string;
  schoolName: string;
  /** Nom complet de l'établissement (pied du panneau de marque, connexion). */
  schoolFullName: string;
  /** Slogan de la marque (panneau de marque de la connexion). */
  tagline: string;
  /** Logo fourni par le logiciel de gestion ; null = emblème de repli. */
  logo: BrandLogo | null;
  legalLine: string;
  contactScolarite: { email: string; phone: string };
  /** Libellés de pied de page des trois espaces, fournis par le système central. */
  espaces: { etudiant: string; enseignant: string; doctorant: string };
  /**
   * Données écrites supplémentaires fournies par le logiciel de gestion
   * (textes, seuils, dates…). Aucune couleur n'y est jamais lue : voir la
   * règle permanente en tête de fichier.
   */
  extra: Record<string, unknown>;
};

export const DEFAULT_BRAND: Brand = {
  profilEtablissement: "ECOLE_INGENIEUR",
  appName: "U-Connect",
  schoolName: "Université Abdou Moumouni",
  schoolFullName: "Université Abdou Moumouni",
  tagline: "Accès unifié pour les étudiants, enseignants et la scolarité",
  logo: null,
  legalLine: "CNDP n° A-GS-21/2023",
  contactScolarite: { email: "scolarite@ecole.example", phone: "" },
  espaces: {
    etudiant: "U-Connect · Espace étudiant",
    enseignant: "U-Connect · Espace professionnel enseignant",
    doctorant: "U-Connect · Espace doctorant",
  },
  extra: {},
};

/**
 * Sigle institutionnel montré dans l'emblème de repli et dans les endroits
 * où la place est très étroite. Le nom complet reste « Université Abdou
 * Moumouni » ; le sigle remplace seulement les anciens premiers mots.
 */
export const SCHOOL_SIGLA = "UAM";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME = 60;
const MAX_LEGAL = 120;
const MAX_URL = 2048;

function cleanString(value: unknown, max: number, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, max);
  return trimmed.length > 0 ? trimmed : fallback;
}

/**
 * Assainit un SVG fourni : retire scripts, gestionnaires d'événements,
 * références javascript: et balises étrangères. Le résultat est injecté
 * dans un conteneur de taille fixe, jamais exécuté comme page.
 */
export function sanitizeSvg(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/\s(href|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, "")
    .replace(/<iframe[\s\S]*?>/gi, "");
}

function validateLogo(raw: unknown): BrandLogo | null {
  if (!raw || typeof raw !== "object") return null;
  const logo = raw as Record<string, unknown>;
  const alt = cleanString(logo.alt, 120, DEFAULT_BRAND.schoolName);

  if (typeof logo.svg === "string" && logo.svg.includes("<svg")) {
    return { kind: "svg", svg: sanitizeSvg(logo.svg), alt };
  }
  if (typeof logo.url === "string") {
    const url = logo.url.trim();
    const isLocal = url.startsWith("/") && !url.startsWith("//");
    const isHttps = /^https:\/\//i.test(url);
    if (!isLocal && !isHttps) return null;
    if (url.length > MAX_URL) return null;
    // Types d'image acceptés : PNG, WebP, SVG (extension ou data URI).
    if (!/\.(png|webp|svg)(\?.*)?$/i.test(url) && !/^data:image\/(png|webp|svg\+xml)[;,]/i.test(url)) {
      return null;
    }
    return { kind: "url", url, alt };
  }
  return null;
}

/** Champs de couleur refusés s'ils arrivent dans la configuration. */
const COLOR_KEYS = [
  "color",
  "colors",
  "primaryColor",
  "secondaryColor",
  "theme",
  "themeColor",
] as const;

/** Retire les champs de couleur d'un objet de données (règle permanente). */
function stripColors(obj: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...obj };
  for (const key of COLOR_KEYS) delete copy[key];
  return copy;
}

/** Valide et borne une configuration brute (JSON du logiciel de gestion). */
export function validateBrand(raw: unknown): Brand {
  if (!raw || typeof raw !== "object") return DEFAULT_BRAND;
  const cfg = raw as Record<string, unknown>;
  const contact = (cfg.contactScolarite ?? {}) as Record<string, unknown>;
  const email = cleanString(contact.email, 120, DEFAULT_BRAND.contactScolarite.email);
  const appName = cleanString(cfg.appName, MAX_NAME, DEFAULT_BRAND.appName);
  const extraRaw = (cfg.extra && typeof cfg.extra === "object" ? cfg.extra : {}) as Record<string, unknown>;
  const libellesRaw = (extraRaw.libelles && typeof extraRaw.libelles === "object" ? extraRaw.libelles : {}) as Record<string, unknown>;
  const espacesCfg = (cfg.espaces ?? libellesRaw.espaces ?? {}) as Record<string, unknown>;
  const libelleEspace = (valeur: unknown, defaut: string) => cleanString(valeur, 160, defaut);

  return {
    profilEtablissement: parseProfil(
      cfg.profilEtablissement ?? process.env.PROFIL_ETABLISSEMENT,
    ),
    appName,
    schoolName: cleanString(cfg.schoolName, MAX_NAME, DEFAULT_BRAND.schoolName),
    schoolFullName: cleanString(cfg.schoolFullName, MAX_NAME, DEFAULT_BRAND.schoolFullName),
    tagline: cleanString(cfg.tagline, 160, DEFAULT_BRAND.tagline),
    logo: validateLogo(cfg.logo),
    legalLine: cleanString(cfg.legalLine, MAX_LEGAL, DEFAULT_BRAND.legalLine),
    contactScolarite: {
      email: EMAIL_RE.test(email) ? email : DEFAULT_BRAND.contactScolarite.email,
      phone: cleanString(contact.phone, 40, ""),
    },
    espaces: {
      etudiant: libelleEspace(espacesCfg.etudiant, `${appName} · Espace étudiant`),
      enseignant: libelleEspace(espacesCfg.enseignant, `${appName} · Espace professionnel enseignant`),
      doctorant: libelleEspace(espacesCfg.doctorant, `${appName} · Espace doctorant`),
    },
    // Les couleurs éventuellement fournies sont ignorées, jamais appliquées.
    extra: cfg.extra && typeof cfg.extra === "object" ? stripColors(cfg.extra as Record<string, unknown>) : {},
  };
}
