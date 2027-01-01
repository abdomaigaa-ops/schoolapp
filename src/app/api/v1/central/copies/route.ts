import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  COPIE_LOCALE_MAX_BYTES,
  CopieLocaleErreur,
  estEntiteCopieLocale,
  recevoirCopieLocale,
} from "@/features/documents/server/copie-locale";

export const dynamic = "force-dynamic";

const MIMES_AUTORISES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);
const CHAMPS_AUTORISES = new Set(["entite", "idCentral", "version", "sha256", "fichier"]);

function cleValide(request: Request): boolean {
  const attendue = process.env.CENTRAL_API_KEY ?? process.env.CENTRAL_SYNC_KEY;
  if (!attendue) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  return (bearer || request.headers.get("x-central-key")) === attendue;
}

function texte(form: FormData, cle: string, max: number): string {
  const valeurs = form.getAll(cle);
  if (valeurs.length !== 1 || typeof valeurs[0] !== "string" || !valeurs[0].trim() || valeurs[0].length > max) {
    throw new CopieLocaleErreur(400, "METADONNEE_INVALIDE", `Champ invalide : ${cle}.`);
  }
  return valeurs[0].trim();
}

export async function POST(request: Request) {
  if (!cleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data;\s*boundary=/i.test(contentType)) {
    return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 415 });
  }
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 400 });
    }
    if (Number(contentLength) > COPIE_LOCALE_MAX_BYTES + 64 * 1024) {
      return NextResponse.json({ erreur: "TAILLE_INVALIDE" }, { status: 413 });
    }
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 400 });
  }

  try {
    if ([...form.keys()].some((cle) => !CHAMPS_AUTORISES.has(cle))) {
      throw new CopieLocaleErreur(400, "CHAMP_INCONNU", "Le formulaire contient un champ inconnu.");
    }
    const entiteBrute = texte(form, "entite", 40).toUpperCase();
    if (!estEntiteCopieLocale(entiteBrute)) {
      throw new CopieLocaleErreur(400, "ENTITE_INVALIDE", "Entité de copie locale inconnue.");
    }
    const idCentral = texte(form, "idCentral", 200);
    const versionTexte = texte(form, "version", 10);
    if (!/^[1-9]\d{0,8}$/.test(versionTexte)) {
      throw new CopieLocaleErreur(400, "VERSION_INVALIDE", "Numéro de version invalide.");
    }
    const version = Number(versionTexte);
    if (!Number.isSafeInteger(version)) {
      throw new CopieLocaleErreur(400, "VERSION_INVALIDE", "Numéro de version invalide.");
    }
    const sha256 = texte(form, "sha256", 64);
    if (!/^[a-f0-9]{64}$/.test(sha256)) {
      throw new CopieLocaleErreur(400, "SHA256_INVALIDE", "Empreinte SHA-256 invalide.");
    }
    const fichiers = form.getAll("fichier");
    if (fichiers.length !== 1 || typeof fichiers[0] === "string") {
      throw new CopieLocaleErreur(400, "FICHIER_INVALIDE", "Un seul fichier est requis.");
    }
    const file = fichiers[0];
    if (file.size === 0) {
      throw new CopieLocaleErreur(400, "FICHIER_VIDE", "Le fichier ne peut pas être vide.");
    }
    if (file.size > COPIE_LOCALE_MAX_BYTES) {
      throw new CopieLocaleErreur(413, "TAILLE_INVALIDE", "Le fichier doit faire au plus 10 Mio.");
    }
    if (!MIMES_AUTORISES.has(file.type)) {
      throw new CopieLocaleErreur(415, "TYPE_FICHIER_INVALIDE", "Type de fichier non autorisé.");
    }
    const nomFichier = file.name.replace(/[\/\\\r\n"]/g, "_").trim();
    if (!nomFichier || file.name.length > 180) {
      throw new CopieLocaleErreur(400, "NOM_FICHIER_INVALIDE", "Nom de fichier invalide.");
    }
    const contenu = new Uint8Array(await file.arrayBuffer());
    if (file.type === "application/pdf" && new TextDecoder().decode(contenu.slice(0, 5)) !== "%PDF-") {
      throw new CopieLocaleErreur(415, "CONTENU_FICHIER_INVALIDE", "Le contenu ne correspond pas à un PDF.");
    }
    const empreinte = createHash("sha256").update(contenu).digest("hex");
    if (empreinte !== sha256) {
      throw new CopieLocaleErreur(400, "EMPREINTE_INVALIDE", "L'empreinte SHA-256 ne correspond pas au fichier.");
    }

    const result = await recevoirCopieLocale({
      entite: entiteBrute,
      idCentral,
      version,
      nomFichier,
      typeMime: file.type,
      taille: contenu.byteLength,
      sha256,
      contenu,
    });
    return NextResponse.json(
      { entite: entiteBrute, idCentral, version: result.version, statut: result.duplicate ? "doublon" : "recu" },
      { status: result.duplicate ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof CopieLocaleErreur) {
      return NextResponse.json({ erreur: error.code, message: error.message }, { status: error.status });
    }
    throw error;
  }
}
