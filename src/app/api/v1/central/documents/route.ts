import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  DOCUMENT_OFFICIEL_MAX_BYTES,
  DocumentOfficielErreur,
  recevoirDocumentOfficiel,
} from "@/features/documents/server/document-officiel";

export const dynamic = "force-dynamic";

const MAX_MULTIPART_OVERHEAD = 64 * 1024;
const MAX_REQUEST_BYTES = DOCUMENT_OFFICIEL_MAX_BYTES + MAX_MULTIPART_OVERHEAD;
const CHAMPS_AUTORISES = new Set([
  "id",
  "studentId",
  "type",
  "titre",
  "version",
  "sha256",
  "fichier",
]);

function cleValide(request: Request): boolean {
  const attendue = process.env.CENTRAL_API_KEY ?? process.env.CENTRAL_SYNC_KEY;
  if (!attendue) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  return (bearer || request.headers.get("x-central-key")) === attendue;
}

async function lireMultipartLimite(
  request: Request,
): Promise<{ ok: true; request: Request } | { ok: false; status: 400 | 413 | 415 }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data;\s*boundary=/i.test(contentType)) {
    return { ok: false, status: 415 };
  }
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) return { ok: false, status: 400 };
    if (Number(contentLength) > MAX_REQUEST_BYTES) return { ok: false, status: 413 };
  }
  if (!request.body) return { ok: false, status: 400 };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  return {
    ok: true,
    request: new Request(request.url, { method: "POST", headers, body: bytes }),
  };
}

function valeurTexte(form: FormData, key: string, max: number): string {
  const valeurs = form.getAll(key);
  const value = valeurs[0];
  if (valeurs.length !== 1 || typeof value !== "string" || !value.trim() || value.length > max) {
    throw new DocumentOfficielErreur(400, "METADONNEE_INVALIDE", `Champ invalide : ${key}.`);
  }
  return value.trim();
}

export async function POST(request: Request) {
  if (!cleValide(request)) {
    return NextResponse.json({ erreur: "CLE_INVALIDE" }, { status: 401 });
  }
  const parsed = await lireMultipartLimite(request);
  if (!parsed.ok) {
    const message = parsed.status === 413
      ? "Le fichier dépasse la taille maximale autorisée."
      : parsed.status === 415
        ? "Un envoi multipart/form-data est requis."
        : "Corps multipart invalide.";
    return NextResponse.json({ erreur: "CORPS_INVALIDE", message }, { status: parsed.status });
  }

  let form: FormData;
  try {
    form = await parsed.request.formData();
  } catch {
    return NextResponse.json({ erreur: "CORPS_INVALIDE" }, { status: 400 });
  }
  try {
    if ([...form.keys()].some((key) => !CHAMPS_AUTORISES.has(key))) {
      throw new DocumentOfficielErreur(400, "CHAMP_INCONNU", "Le formulaire contient un champ inconnu.");
    }
    const id = valeurTexte(form, "id", 200);
    const studentId = valeurTexte(form, "studentId", 200);
    const type = valeurTexte(form, "type", 80);
    const titre = valeurTexte(form, "titre", 200);
    const numeroText = valeurTexte(form, "version", 10);
    if (!/^[A-Z][A-Z0-9_]{0,79}$/.test(type)) {
      throw new DocumentOfficielErreur(400, "TYPE_DOCUMENT_INVALIDE", "Type de document invalide.");
    }
    if (!/^[1-9]\d{0,8}$/.test(numeroText)) {
      throw new DocumentOfficielErreur(400, "VERSION_INVALIDE", "Numéro de version invalide.");
    }
    const numero = Number(numeroText);
    if (!Number.isSafeInteger(numero)) {
      throw new DocumentOfficielErreur(400, "VERSION_INVALIDE", "Numéro de version invalide.");
    }
    const checksum = valeurTexte(form, "sha256", 64);
    if (!/^[a-f0-9]{64}$/.test(checksum)) {
      throw new DocumentOfficielErreur(400, "SHA256_INVALIDE", "Empreinte SHA-256 invalide.");
    }
    const fichier = form.getAll("fichier");
    if (fichier.length !== 1 || typeof fichier[0] === "string") {
      throw new DocumentOfficielErreur(400, "FICHIER_INVALIDE", "Un seul fichier PDF est requis.");
    }
    const file = fichier[0];
    if (file.size === 0) {
      throw new DocumentOfficielErreur(400, "FICHIER_VIDE", "Le fichier ne peut pas être vide.");
    }
    if (file.size > DOCUMENT_OFFICIEL_MAX_BYTES) {
      throw new DocumentOfficielErreur(413, "TAILLE_INVALIDE", "Le fichier doit faire au plus 10 Mio.");
    }
    if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
      throw new DocumentOfficielErreur(415, "TYPE_FICHIER_INVALIDE", "Seuls les fichiers PDF sont acceptés.");
    }
    const contenu = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(contenu.slice(0, 5)) !== "%PDF-") {
      throw new DocumentOfficielErreur(415, "CONTENU_FICHIER_INVALIDE", "Le contenu ne correspond pas à un PDF.");
    }
    const sha256 = createHash("sha256").update(contenu).digest("hex");
    if (sha256 !== checksum) {
      throw new DocumentOfficielErreur(400, "EMPREINTE_INVALIDE", "L'empreinte SHA-256 ne correspond pas au fichier.");
    }
    const nomFichier = file.name.replace(/[\/\\\r\n"]/g, "_").trim();
    if (file.name.length > 180 || !nomFichier || !nomFichier.toLowerCase().endsWith(".pdf")) {
      throw new DocumentOfficielErreur(400, "NOM_FICHIER_INVALIDE", "Nom de fichier invalide.");
    }

    const result = await recevoirDocumentOfficiel({
      id,
      studentId,
      type,
      titre,
      numero,
      nomFichier,
      taille: contenu.byteLength,
      sha256,
      contenu,
    });
    return NextResponse.json(
      { id, version: result.numero, statut: result.duplicate ? "doublon" : "recu" },
      { status: result.duplicate ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof DocumentOfficielErreur) {
      return NextResponse.json(
        { erreur: error.code, message: error.message },
        { status: error.status },
      );
    }
    throw error;
  }
}
