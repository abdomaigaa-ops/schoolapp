import { acteurConnecte } from "@/features/encadrement/server/auth-route";
import { fichierAccessible } from "@/features/encadrement/server/mail-service";
import { ErreurApi, reponseErreur } from "@/features/encadrement/server/http";
import { getFichierMessage } from "@/features/fichiers/server/fichier-service";
import { modeCentral } from "@/lib/central/config";
import { relayerOuErreur } from "@/lib/central/relais";

export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  PDF: "application/pdf",
  PNG: "image/png",
  JPG: "image/jpeg",
  JPEG: "image/jpeg",
  WEBP: "image/webp",
  GIF: "image/gif",
  TXT: "text/plain; charset=utf-8",
  CSV: "text/csv; charset=utf-8",
  ZIP: "application/zip",
  DOC: "application/msword",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  XLS: "application/vnd.ms-excel",
  XLSX: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  PPT: "application/vnd.ms-powerpoint",
  PPTX: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ODT: "application/vnd.oasis.opendocument.text",
  ODS: "application/vnd.oasis.opendocument.spreadsheet",
  ODP: "application/vnd.oasis.opendocument.presentation",
};

/** Téléchargement d'une pièce jointe (contrôle d'accès par fil, y compris en mode http). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const acteur = await acteurConnecte();
    const { id } = await params;
    // Le web vérifie lui-même la propriété avant tout relais : un central qui
    // accepterait tout ne peut pas ouvrir la pièce jointe d'un autre.
    const fichier = await getFichierMessage(id);
    if (!fichier) throw new ErreurApi(404, "FICHIER_INTROUVABLE", "Ce fichier n'existe plus.");
    if (!(await fichierAccessible(acteur, id))) {
      throw new ErreurApi(403, "ACCES_REFUSE", "Vous n'avez pas accès à ce fichier.");
    }
    if (modeCentral() === "http") {
      const inline = request.url.includes("inline=1");
      const reponse = await relayerOuErreur(
        `/fichiers/${encodeURIComponent(id)}/contenu`,
        inline ? { inline: "1" } : undefined,
        { type: acteur.role === "enseignant" ? "ENSEIGNANT" : "ETUDIANT", id: acteur.id },
      );
      return reponse ?? Response.json({ erreur: { code: "FICHIER_INTROUVABLE", message: "Ce fichier n'existe plus." } }, { status: 404 });
    }
    const mime = MIME[fichier.type.toUpperCase()] ?? "application/octet-stream";
    const inline =
      request.url.includes("inline=1") &&
      (mime.startsWith("image/") || mime === "application/pdf" || mime.startsWith("text/"));
    const nom = fichier.nom.replace(/["\r\n]/g, "_");
    const body = fichier.content ? new Uint8Array(fichier.content) : new Uint8Array();
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Length": String(body.length),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${nom}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return reponseErreur(error);
  }
}
